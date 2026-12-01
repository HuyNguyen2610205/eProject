using GiveAid.Shared.Events;
using GiveAid.Shared.Security;
using MassTransit;
using Microsoft.Extensions.Caching.Memory;
using Notification.Api.DTOs.Requests;
using Notification.Api.Services.Interfaces;

namespace Notification.Api.Consumers;

public class UserRegisteredVerificationConsumer(
    IEmailSender emailSender,
    IOutboxPayloadProtector payloadProtector,
    ILogger<UserRegisteredVerificationConsumer> logger,
    INotificationDeduplicationStore? deduplicationStore = null,
    IMemoryCache? memoryCache = null) : IConsumer<UserRegisteredVerificationEvent>
{
    public async Task Consume(ConsumeContext<UserRegisteredVerificationEvent> context)
    {
        var msg = context.Message;
        await ConsumerIdempotencyHelper.ExecuteIdempotentlyAsync(
            context,
            deduplicationStore,
            memoryCache,
            logger,
            nameof(UserRegisteredVerificationConsumer),
            () =>
            {
                var messageId = context.MessageId ?? Guid.Empty;
                var eventType = nameof(UserRegisteredVerificationEvent);
                var email = payloadProtector.Unprotect(msg.ProtectedEmail, messageId, eventType, msg.PayloadVersion);
                var fullName = payloadProtector.UnprotectOptional(msg.ProtectedFullName, messageId, eventType, msg.PayloadVersion);
                var token = payloadProtector.Unprotect(msg.ProtectedToken, messageId, eventType, msg.PayloadVersion);
                var confirmationLink = payloadProtector.UnprotectOptional(msg.ProtectedConfirmationLink, messageId, eventType, msg.PayloadVersion);

                logger.LogInformation(
                    "RabbitMQ Consumer: Đang xử lý email xác thực UserId={UserId}, CorrelationId={CorrelationId}.",
                    msg.UserId,
                    context.CorrelationId);

                return emailSender.SendVerificationEmailAsync(new SendVerificationEmailRequest
                {
                    UserId = msg.UserId,
                    Email = email,
                    FullName = fullName,
                    Token = token,
                    ConfirmationLink = confirmationLink
                }, context.CancellationToken);
            });
    }
}

public class PasswordResetRequestedConsumer(
    IEmailSender emailSender,
    IOutboxPayloadProtector payloadProtector,
    ILogger<PasswordResetRequestedConsumer> logger,
    INotificationDeduplicationStore? deduplicationStore = null,
    IMemoryCache? memoryCache = null) : IConsumer<PasswordResetRequestedEvent>
{
    public async Task Consume(ConsumeContext<PasswordResetRequestedEvent> context)
    {
        var msg = context.Message;
        await ConsumerIdempotencyHelper.ExecuteIdempotentlyAsync(
            context,
            deduplicationStore,
            memoryCache,
            logger,
            nameof(PasswordResetRequestedConsumer),
            () =>
            {
                var messageId = context.MessageId ?? Guid.Empty;
                var eventType = nameof(PasswordResetRequestedEvent);
                var email = payloadProtector.Unprotect(msg.ProtectedEmail, messageId, eventType, msg.PayloadVersion);
                var fullName = payloadProtector.UnprotectOptional(msg.ProtectedFullName, messageId, eventType, msg.PayloadVersion);
                var token = payloadProtector.Unprotect(msg.ProtectedToken, messageId, eventType, msg.PayloadVersion);
                var resetLink = payloadProtector.UnprotectOptional(msg.ProtectedResetLink, messageId, eventType, msg.PayloadVersion);

                logger.LogInformation(
                    "RabbitMQ Consumer: Đang xử lý email đặt lại mật khẩu MessageId={MessageId}, CorrelationId={CorrelationId}.",
                    context.MessageId,
                    context.CorrelationId);

                return emailSender.SendPasswordResetEmailAsync(new SendPasswordResetEmailRequest
                {
                    Email = email,
                    FullName = fullName,
                    Token = token,
                    ResetLink = resetLink
                }, context.CancellationToken);
            });
    }
}
