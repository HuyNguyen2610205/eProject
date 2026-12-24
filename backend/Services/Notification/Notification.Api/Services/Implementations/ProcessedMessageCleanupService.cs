using Microsoft.Extensions.Options;
using Notification.Api.Services.Interfaces;

namespace Notification.Api.Services.Implementations;

public sealed class ProcessedMessageCleanupService(
    IServiceScopeFactory scopeFactory,
    IOptions<NotificationRetentionOptions> retentionOptions,
    ILogger<ProcessedMessageCleanupService> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        var intervalMinutes = Math.Max(retentionOptions.Value.CleanupIntervalMinutes, 5);
        using var timer = new PeriodicTimer(TimeSpan.FromMinutes(intervalMinutes));

        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                await RunCleanupOnceAsync(stoppingToken);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                logger.LogWarning(ex, "ProcessedMessageCleanupService gặp lỗi khi dọn dữ liệu hết hạn.");
            }

            try
            {
                if (!await timer.WaitForNextTickAsync(stoppingToken))
                {
                    break;
                }
            }
            catch (OperationCanceledException)
            {
                break;
            }
        }
    }

    internal async Task<int> RunCleanupOnceAsync(CancellationToken cancellationToken)
    {
        await using var scope = scopeFactory.CreateAsyncScope();
        var store = scope.ServiceProvider.GetRequiredService<INotificationDeduplicationStore>();
        var purged = await store.PurgeExpiredAsync(DateTime.UtcNow, cancellationToken);
        if (purged > 0)
        {
            logger.LogInformation("ProcessedMessageCleanupService đã dọn {Count} bản ghi ProcessedMessages hết hạn.", purged);
        }

        return purged;
    }
}
