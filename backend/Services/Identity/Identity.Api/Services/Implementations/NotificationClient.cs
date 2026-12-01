using GiveAid.Shared.Events;
using GiveAid.Shared.Security;
using Identity.Api.Data;
using MassTransit;

namespace Identity.Api.Services.Implementations;

public class NotificationClient(
    IPublishEndpoint publishEndpoint,
    AppIdentityDbContext dbContext,
    IOutboxPayloadProtector payloadProtector,
    ILogger<NotificationClient> logger) : Interfaces.INotificationClient
{
    public async Task<bool> SendVerificationEmailAsync(
        Guid userId,
        string email,
        string? fullName,
        string token,
        string? confirmationLink = null,
        bool saveChanges = true,
        CancellationToken cancellationToken = default)
    {
        const int payloadVersion = 1;
        var messageId = NewId.NextGuid();
        var eventType = nameof(UserRegisteredVerificationEvent);

        await publishEndpoint.Publish(new UserRegisteredVerificationEvent(
            userId,
            payloadProtector.Protect(email, messageId, eventType, payloadVersion),
            payloadProtector.ProtectOptional(fullName, messageId, eventType, payloadVersion),
            payloadProtector.Protect(token, messageId, eventType, payloadVersion),
            payloadProtector.ProtectOptional(confirmationLink, messageId, eventType, payloadVersion),
            DateTime.UtcNow,
            payloadVersion), ctx => { ctx.MessageId = messageId; }, cancellationToken);

        if (saveChanges)
        {
            await dbContext.SaveChangesAsync(cancellationToken);
        }

        logger.LogInformation("Đã đưa sự kiện UserRegisteredVerificationEvent vào Outbox/RabbitMQ cho UserId {UserId}.", userId);
        return true;
    }

    public async Task<bool> SendPasswordResetEmailAsync(
        string email,
        string? fullName,
        string token,
        string? resetLink = null,
        bool saveChanges = true,
        CancellationToken cancellationToken = default)
    {
        const int payloadVersion = 1;
        var messageId = NewId.NextGuid();
        var eventType = nameof(PasswordResetRequestedEvent);

        await publishEndpoint.Publish(new PasswordResetRequestedEvent(
            payloadProtector.Protect(email, messageId, eventType, payloadVersion),
            payloadProtector.ProtectOptional(fullName, messageId, eventType, payloadVersion),
            payloadProtector.Protect(token, messageId, eventType, payloadVersion),
            payloadProtector.ProtectOptional(resetLink, messageId, eventType, payloadVersion),
            DateTime.UtcNow,
            payloadVersion), ctx => { ctx.MessageId = messageId; }, cancellationToken);

        if (saveChanges)
        {
            await dbContext.SaveChangesAsync(cancellationToken);
        }

        logger.LogInformation("Đã đưa sự kiện PasswordResetRequestedEvent vào Outbox/RabbitMQ.");
        return true;
    }
}
