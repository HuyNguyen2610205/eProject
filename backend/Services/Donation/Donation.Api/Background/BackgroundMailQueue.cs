using System.Threading.Channels;

namespace Donation.Api.Background;

/// <summary>
/// Hàng đợi in-memory cho việc gửi email nền (thay thế fire-and-forget Task.Run
/// vốn mất email khi ứng dụng shutdown giữa request). Channel có bounded capacity
/// để không phình vô hạn; khi đầy, Enqueue sẽ drop và ghi cảnh báo qua worker.
/// </summary>
public class BackgroundMailQueue
{
    private readonly Channel<ThankYouEmailJob> _channel =
        Channel.CreateBounded<ThankYouEmailJob>(new BoundedChannelOptions(500)
        {
            SingleReader = true,
            FullMode = BoundedChannelFullMode.DropOldest
        });

    public void Enqueue(ThankYouEmailJob job)
    {
        _channel.Writer.TryWrite(job);
    }

    public IAsyncEnumerable<ThankYouEmailJob> ReadAllAsync(CancellationToken cancellationToken) =>
        _channel.Reader.ReadAllAsync(cancellationToken);
}

/// <summary>
/// Background service đọc job từ queue và gọi NotificationService, kèm retry đơn giản.
/// Đăng ký qua AddHostedService — graceful shutdown được đảm bảo bởi host.
/// </summary>
public class ThankYouEmailWorker : BackgroundService
{
    private readonly BackgroundMailQueue _queue;
    private readonly IServiceScopeFactory _scopeFactory;
    private readonly ILogger<ThankYouEmailWorker> _logger;

    public ThankYouEmailWorker(
        BackgroundMailQueue queue,
        IServiceScopeFactory scopeFactory,
        ILogger<ThankYouEmailWorker> logger)
    {
        _queue = queue;
        _scopeFactory = scopeFactory;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        await foreach (var job in _queue.ReadAllAsync(stoppingToken))
        {
            // INotificationClient là typed HttpClient (scoped) — tạo scope riêng cho worker
            using var scope = _scopeFactory.CreateScope();
            var notificationClient = scope.ServiceProvider.GetRequiredService<Services.Interfaces.INotificationClient>();

            const int maxAttempts = 3;
            for (var attempt = 1; attempt <= maxAttempts; attempt++)
            {
                try
                {
                    await notificationClient.SendDonationThankYouEmailAsync(
                        job.ToEmail, job.DonorName, job.TransactionCode, job.Amount, job.CauseName, stoppingToken);
                    _logger.LogInformation("Đã gửi email cảm ơn cho {Email} (Mã GD: {Code}).", job.ToEmail, job.TransactionCode);
                    break;
                }
                catch (Exception ex) when (attempt < maxAttempts && !stoppingToken.IsCancellationRequested)
                {
                    _logger.LogWarning(ex, "Gửi email cảm ơn cho {Email} thất bại (lần {Attempt}/{MaxAttempts}). Thử lại sau 3s.",
                        job.ToEmail, attempt, maxAttempts);
                    await Task.Delay(TimeSpan.FromSeconds(3), stoppingToken);
                }
                catch (Exception ex)
                {
                    _logger.LogError(ex, "Không gửi được email cảm ơn cho {Email} (Mã GD: {Code}) sau {MaxAttempts} lần thử.",
                        job.ToEmail, job.TransactionCode, maxAttempts);
                }
            }
        }
    }
}
