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

        services.AddGiveAidOutboxEncryption(configuration);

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

                // Cấu hình Retry / Exponential Backoff trong 1 lượt delivery RabbitMQ
                // (1 lần chạy chính + tối đa 3 lần retry ngắn trước khi đưa về *_error queue).
                // Lỗi vĩnh viễn (decrypt/payload hỏng) bỏ qua retry để đẩy thẳng tới Dead-Letter.
                cfg.UseMessageRetry(r =>
                {
                    r.Ignore<PermanentNotificationException>();
                    r.Exponential(
                        3,
                        TimeSpan.FromSeconds(2),
                        TimeSpan.FromSeconds(15),
                        TimeSpan.FromSeconds(3));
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
