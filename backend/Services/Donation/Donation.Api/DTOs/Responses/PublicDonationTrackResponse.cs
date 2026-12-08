namespace Donation.Api.DTOs.Responses;

public class PublicDonationTrackResponse
{
    public string TransactionCode { get; set; } = string.Empty;
    public string CauseName { get; set; } = string.Empty;
    public string CauseSlug { get; set; } = string.Empty;
    public string? DonorDisplayName { get; set; }
    public decimal Amount { get; set; }
    public decimal DonationAmount => Amount;
    public decimal ProcessingFee { get; set; }
    public decimal TotalCharged { get; set; }
    public bool IsAnonymous { get; set; }
    public string Frequency { get; set; } = "OneTime";
    public string Status { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
    public DateTime? CompletedAt { get; set; }
    public DateTime? FailedAt { get; set; }
}
