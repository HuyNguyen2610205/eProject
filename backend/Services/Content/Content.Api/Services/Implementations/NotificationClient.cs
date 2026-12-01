using GiveAid.Shared.Events;
using GiveAid.Shared.Security;
using MassTransit;

namespace Content.Api.Services.Implementations;

public class NotificationClient(
    IPublishEndpoint publishEndpoint,
    IOutboxPayloadProtector payloadProtector,
    ILogger<NotificationClient> logger) : Interfaces.INotificationClient
{
    public async Task<bool> SendQueryReplyEmailAsync(
        string toEmail,
        string fullName,
        string querySubject,
        string replyMessage,
        CancellationToken cancellationToken = default)
    {
        const int payloadVersion = 1;
        var messageId = NewId.NextGuid();
        var eventType = nameof(QueryRepliedEvent);

        await publishEndpoint.Publish(new QueryRepliedEvent(
            payloadProtector.Protect(toEmail, messageId, eventType, payloadVersion),
            payloadProtector.Protect(fullName, messageId, eventType, payloadVersion),
            payloadProtector.Protect(querySubject, messageId, eventType, payloadVersion),
            payloadProtector.Protect(replyMessage, messageId, eventType, payloadVersion),
            DateTime.UtcNow,
            payloadVersion), ctx => { ctx.MessageId = messageId; }, cancellationToken);

        logger.LogInformation("Đã đưa sự kiện QueryRepliedEvent vào Outbox/RabbitMQ.");
        return true;
    }

    public async Task<bool> SendFriendInvitationEmailAsync(
        string toEmail,
        string senderName,
        string? message,
        CancellationToken cancellationToken = default)
    {
        const int payloadVersion = 1;
        var messageId = NewId.NextGuid();
        var eventType = nameof(FriendInvitationRequestedEvent);

        await publishEndpoint.Publish(new FriendInvitationRequestedEvent(
            payloadProtector.Protect(toEmail, messageId, eventType, payloadVersion),
            payloadProtector.Protect(senderName, messageId, eventType, payloadVersion),
            payloadProtector.ProtectOptional(message, messageId, eventType, payloadVersion),
            DateTime.UtcNow,
            payloadVersion), ctx => { ctx.MessageId = messageId; }, cancellationToken);

        logger.LogInformation("Đã đưa sự kiện FriendInvitationRequestedEvent vào Outbox/RabbitMQ.");
        return true;
    }
}
