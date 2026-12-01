namespace Donation.Api.Services.Interfaces;

public interface INotificationClient
{
    Task<bool> SendDonationThankYouEmailAsync(
        string toEmail,
        string donorName,
        string transactionCode,
        decimal amount,
        string causeName,
        string? trackingToken = null,
        Guid? donationId = null,
        CancellationToken cancellationToken = default);
}
