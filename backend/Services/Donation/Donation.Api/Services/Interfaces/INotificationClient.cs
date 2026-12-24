namespace Donation.Api.Services.Interfaces;

public interface INotificationClient
{
    Task<bool> SendDonationThankYouEmailAsync(
        string toEmail,
        string donorName,
        string transactionCode,
        decimal amount,
        decimal processingFee,
        decimal totalCharged,
        string causeName,
        string? trackingToken = null,
        Guid? donationId = null,
        CancellationToken cancellationToken = default);

    Task<bool> SendTrackingLinkRotatedEmailAsync(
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
        => SendDonationThankYouEmailAsync(
            toEmail,
            donorName,
            transactionCode,
            amount,
            processingFee,
            totalCharged,
            causeName,
            trackingToken,
            donationId,
            cancellationToken);
}
