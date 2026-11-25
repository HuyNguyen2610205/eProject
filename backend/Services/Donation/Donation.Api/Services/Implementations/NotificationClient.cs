using GiveAid.Shared.Events;
using MassTransit;

namespace Donation.Api.Services.Implementations;

public class NotificationClient(
    IPublishEndpoint publishEndpoint,
    ILogger<NotificationClient> logger) : Interfaces.INotificationClient
{
    public async Task<bool> SendDonationThankYouEmailAsync(
        string toEmail,
        string donorName,
        string transactionCode,
        decimal amount,
        string causeName,
        CancellationToken cancellationToken = default)
    {
        await publishEndpoint.Publish(new DonationCompletedEvent(
            Guid.Empty,
            transactionCode,
            donorName,
            toEmail,
            amount,
            causeName,
            DateTime.UtcNow), cancellationToken);

        logger.LogInformation("Đã đưa sự kiện DonationCompletedEvent vào Outbox/RabbitMQ cho {Email} (Mã GD: {Code})",
            toEmail, transactionCode);
        return true;
    }
}
