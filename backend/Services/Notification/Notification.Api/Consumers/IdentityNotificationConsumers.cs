using GiveAid.Shared.Events;
using MassTransit;
using Notification.Api.DTOs.Requests;
using Notification.Api.Services.Interfaces;

namespace Notification.Api.Consumers;

public class UserRegisteredVerificationConsumer(
    IEmailSender emailSender,
    ILogger<UserRegisteredVerificationConsumer> logger) : IConsumer<UserRegisteredVerificationEvent>
{
    public async Task Consume(ConsumeContext<UserRegisteredVerificationEvent> context)
    {
        var msg = context.Message;
        logger.LogInformation("RabbitMQ Consumer: Đang xử lý email xác thực cho {Email}", msg.Email);

        var ok = await emailSender.SendVerificationEmailAsync(new SendVerificationEmailRequest
        {
            Email = msg.Email,
            FullName = msg.FullName,
            Token = msg.Token,
            ConfirmationLink = msg.ConfirmationLink
        }, context.CancellationToken);

        if (!ok)
        {
            logger.LogWarning("RabbitMQ Consumer: Gửi email xác thực tới {Email} chưa thành công (kiểm tra cấu hình SMTP).", msg.Email);
        }
    }
}

public class PasswordResetRequestedConsumer(
    IEmailSender emailSender,
    ILogger<PasswordResetRequestedConsumer> logger) : IConsumer<PasswordResetRequestedEvent>
{
    public async Task Consume(ConsumeContext<PasswordResetRequestedEvent> context)
    {
        var msg = context.Message;
        logger.LogInformation("RabbitMQ Consumer: Đang xử lý email đặt lại mật khẩu cho {Email}", msg.Email);

        var ok = await emailSender.SendPasswordResetEmailAsync(new SendPasswordResetEmailRequest
        {
            Email = msg.Email,
            FullName = msg.FullName,
            Token = msg.Token,
            ResetLink = msg.ResetLink
        }, context.CancellationToken);

        if (!ok)
        {
            logger.LogWarning("RabbitMQ Consumer: Gửi email đặt lại mật khẩu tới {Email} chưa thành công (kiểm tra cấu hình SMTP).", msg.Email);
        }
    }
}
