using System.ComponentModel.DataAnnotations;
using System.Security.Authentication;
using GiveAid.Shared.Security;
using MassTransit;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace GiveAid.Shared;

public class RabbitMqOptions
{
    public const string SectionName = "RabbitMq";

    public string Host { get; set; } = "localhost";
    public ushort Port { get; set; } = 5672;
    public string VirtualHost { get; set; } = "/";
    public string Username { get; set; } = string.Empty;
    public string Password { get; set; } = string.Empty;
    public bool UseSsl { get; set; }
}

/// <summary>
/// Nguồn cấu hình retry duy nhất cho cả MassTransit broker policy và NotificationDb deduplication store (F-03).
/// </summary>
public sealed class NotificationDeliveryRetryOptions
{
    public const string SectionName = "NotificationDeliveryRetry";

    /// <summary>
    /// Tổng số lần thử giao thông báo tối đa cho một lượt xử lý (đã tính lần xử lý đầu tiên).
    /// Mặc định = 4 (1 lần xử lý ban đầu + 3 lần retry trong MassTransit UseMessageRetry).
    /// </summary>
    [Range(1, 20)]
    public int MaxDeliveryAttempts { get; set; } = 4;

    [Range(1, 60)]
    public int MinIntervalSeconds { get; set; } = 2;

    [Range(1, 300)]
    public int MaxIntervalSeconds { get; set; } = 15;

    [Range(1, 60)]
    public int IntervalDeltaSeconds { get; set; } = 3;

    public int MassTransitRetryCount => Math.Max(0, MaxDeliveryAttempts - 1);

    public TimeSpan ResolveMaxBrokerRetryDuration()
    {
        var retries = MassTransitRetryCount;
        return retries == 0
            ? TimeSpan.Zero
            : TimeSpan.FromSeconds(Math.Max(MaxIntervalSeconds, MinIntervalSeconds) * (long)retries);
    }

    public static NotificationDeliveryRetryOptions BindAndValidate(IConfiguration configuration)
    {
        var options = configuration.GetSection(SectionName).Get<NotificationDeliveryRetryOptions>()
                      ?? new NotificationDeliveryRetryOptions();
        Validator.ValidateObject(options, new ValidationContext(options), validateAllProperties: true);
        if (options.MaxIntervalSeconds < options.MinIntervalSeconds)
        {
            throw new InvalidOperationException(
                "NotificationDeliveryRetry:MaxIntervalSeconds phải lớn hơn hoặc bằng MinIntervalSeconds.");
        }

        return options;
    }
}

public static class MessagingExtensions
{
    /// <summary>
    /// Đăng ký MassTransit + RabbitMQ (v8.3.6) dùng chung cho toàn bộ Microservices.
    /// Yêu cầu cung cấp thông tin xác thực qua cấu hình hoặc biến môi trường (không dùng mặc định guest/guest).
    /// </summary>
    public static IServiceCollection AddGiveAidRabbitMq(
        this IServiceCollection services,
        IConfiguration configuration,
        Action<IBusRegistrationConfigurator>? configureBus = null,
        Action<IRabbitMqBusFactoryConfigurator, IBusRegistrationContext>? configureRabbitMq = null)
    {
        var options = configuration.GetSection(RabbitMqOptions.SectionName).Get<RabbitMqOptions>()
                      ?? new RabbitMqOptions();

        if (string.IsNullOrWhiteSpace(options.Host) || options.Host == "localhost")
        {
            var envHost = configuration["RABBITMQ_HOST"];
            if (!string.IsNullOrWhiteSpace(envHost))
            {
                options.Host = envHost.Trim();
            }
        }

        if (ushort.TryParse(configuration["RABBITMQ_PORT"], out var envPort) && envPort > 0)
        {
            options.Port = envPort;
        }

        if (string.IsNullOrWhiteSpace(options.VirtualHost) || options.VirtualHost == "/")
        {
            var envVhost = configuration["RABBITMQ_VHOST"];
            if (!string.IsNullOrWhiteSpace(envVhost))
            {
                options.VirtualHost = envVhost.Trim();
            }
        }

        if (string.IsNullOrWhiteSpace(options.Username))
        {
            options.Username = configuration["RABBITMQ_USER"] ?? string.Empty;
        }

        if (string.IsNullOrWhiteSpace(options.Password))
        {
            options.Password = configuration["RABBITMQ_PASS"] ?? string.Empty;
        }

        if (bool.TryParse(configuration["RABBITMQ_USE_SSL"], out var envUseSsl))
        {
            options.UseSsl = envUseSsl;
        }

        if (string.IsNullOrWhiteSpace(options.Username) || string.IsNullOrWhiteSpace(options.Password))
        {
            throw new InvalidOperationException(
                "RabbitMq:Username và RabbitMq:Password (hoặc RABBITMQ_USER / RABBITMQ_PASS) chưa được cấu hình. Không cho phép sử dụng tài khoản mặc định.");
        }

        var retryOptions = NotificationDeliveryRetryOptions.BindAndValidate(configuration);
        services.AddOptions<NotificationDeliveryRetryOptions>()
            .Bind(configuration.GetSection(NotificationDeliveryRetryOptions.SectionName))
            .ValidateDataAnnotations()
            .Validate(o => o.MaxIntervalSeconds >= o.MinIntervalSeconds,
                "NotificationDeliveryRetry:MaxIntervalSeconds phải >= MinIntervalSeconds.")
            .ValidateOnStart();

        services.AddGiveAidOutboxEncryption(configuration);

        // The local launcher checks /health as soon as the HTTP listener opens.
        if (configuration.GetValue<bool>("RabbitMq:WaitUntilStarted"))
        {
            services.Configure<MassTransitHostOptions>(host =>
            {
                host.WaitUntilStarted = true;
                host.StartTimeout = TimeSpan.FromSeconds(60);
            });
        }

        services.AddMassTransit(x =>
        {
            configureBus?.Invoke(x);

            x.UsingRabbitMq((context, cfg) =>
            {
                cfg.Host(options.Host, options.Port, options.VirtualHost, h =>
                {
                    h.Username(options.Username);
                    h.Password(options.Password);
                    h.Heartbeat(TimeSpan.FromSeconds(30));
                    h.RequestedConnectionTimeout(TimeSpan.FromSeconds(15));
                    if (options.UseSsl)
                    {
                        h.UseSsl(s =>
                        {
                            s.Protocol = SslProtocols.Tls12 | SslProtocols.Tls13;
                        });
                    }
                });

                // Cấu hình Retry đồng bộ từ NotificationDeliveryRetryOptions:
                // Mặc định 1 lần đầu + 3 retries = MaxDeliveryAttempts (4) trước khi đưa vào *_error queue.
                // Lỗi vĩnh viễn (PermanentNotificationException) bỏ qua retry để đẩy thẳng tới Dead-Letter.
                cfg.UseMessageRetry(r =>
                {
                    r.Ignore<PermanentNotificationException>();
                    if (retryOptions.MassTransitRetryCount == 0)
                    {
                        r.None();
                    }
                    else
                    {
                        r.Exponential(
                            retryOptions.MassTransitRetryCount,
                            TimeSpan.FromSeconds(retryOptions.MinIntervalSeconds),
                            TimeSpan.FromSeconds(retryOptions.MaxIntervalSeconds),
                            TimeSpan.FromSeconds(retryOptions.IntervalDeltaSeconds));
                    }
                });

                configureRabbitMq?.Invoke(cfg, context);
                cfg.ConfigureEndpoints(context);
            });
        });

        return services;
    }
}

public sealed class PermanentNotificationException : InvalidOperationException
{
    public string ErrorCode { get; }

    public PermanentNotificationException(string errorCode, string message, Exception? innerException = null)
        : base(message, innerException)
    {
        ErrorCode = errorCode;
    }
}
