using GiveAid.Shared.Events;
using GiveAid.Shared.Security;
using MassTransit;

namespace Donation.Api.Services.Implementations;

public class NotificationClient(
    IPublishEndpoint publishEndpoint,
    IOutboxPayloadProtector payloadProtector,
    ILogger<NotificationClient> logger) : Interfaces.INotificationClient
{
    public async Task<bool> SendDonationThankYouEmailAsync(
        string toEmail,
        string donorName,
        string transactionCode,
        decimal amount,
        decimal processingFee,
        decimal totalCharged,
        string causeName,
        string? trackingToken = null,
        Guid? donationId = null,
        CancellationToken cancellationToken = default)
    {
        const int payloadVersion = 1;
        var messageId = NewId.NextGuid();
        var eventType = nameof(DonationCompletedEvent);

        await publishEndpoint.Publish(new DonationCompletedEvent(
            donationId ?? Guid.Empty,
            transactionCode,
            payloadProtector.Protect(donorName, messageId, eventType, payloadVersion),
            payloadProtector.Protect(toEmail, messageId, eventType, payloadVersion),
            amount,
            causeName,
            DateTime.UtcNow,
            payloadProtector.ProtectOptional(trackingToken, messageId, eventType, payloadVersion),
            payloadVersion,
            processingFee,
            totalCharged), ctx => { ctx.MessageId = messageId; }, cancellationToken);

        logger.LogInformation("Đã đưa sự kiện DonationCompletedEvent vào Outbox/RabbitMQ (Mã GD: {Code}).",
            transactionCode);
        return true;
    }

    public async Task<bool> SendTrackingLinkRotatedEmailAsync(
        string toEmail,
        string donorName,
        string transactionCode,
        decimal amount,
        decimal processingFee,
        decimal totalCharged,
        string causeName,
        string trackingToken,
        Guid? donationId = null,
        CancellationToken cancellationToken = default)
    {
        const int payloadVersion = 1;
        var messageId = NewId.NextGuid();
        var eventType = nameof(DonationTrackingRotatedEvent);

        await publishEndpoint.Publish(new DonationTrackingRotatedEvent(
            donationId ?? Guid.Empty,
            transactionCode,
            payloadProtector.Protect(donorName, messageId, eventType, payloadVersion),
            payloadProtector.Protect(toEmail, messageId, eventType, payloadVersion),
            amount,
            causeName,
            DateTime.UtcNow,
            payloadProtector.Protect(trackingToken, messageId, eventType, payloadVersion),
            payloadVersion,
            processingFee,
            totalCharged), ctx => { ctx.MessageId = messageId; }, cancellationToken);

        logger.LogInformation("Đã đưa sự kiện DonationTrackingRotatedEvent vào Outbox/RabbitMQ (Mã GD: {Code}).",
            transactionCode);
        return true;
    }
}
