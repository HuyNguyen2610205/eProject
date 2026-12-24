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

    public async Task<bool> SendProgrammeRegistrationReviewedEmailAsync(
        string toEmail,
        string fullName,
        string programmeTitle,
        string status,
        string? rejectionReason = null,
        CancellationToken cancellationToken = default)
    {
        const int payloadVersion = 1;
        var messageId = NewId.NextGuid();
        var eventType = nameof(ProgrammeRegistrationReviewedEvent);

        await publishEndpoint.Publish(new ProgrammeRegistrationReviewedEvent(
            payloadProtector.Protect(toEmail, messageId, eventType, payloadVersion),
            payloadProtector.Protect(fullName, messageId, eventType, payloadVersion),
            programmeTitle,
            status,
            string.IsNullOrWhiteSpace(rejectionReason)
                ? null
                : payloadProtector.Protect(rejectionReason, messageId, eventType, payloadVersion),
            DateTime.UtcNow,
            payloadVersion), ctx => { ctx.MessageId = messageId; }, cancellationToken);

        logger.LogInformation("Đã đưa sự kiện ProgrammeRegistrationReviewedEvent ({Status}) vào Outbox/RabbitMQ.", status);
        return true;
    }
}
