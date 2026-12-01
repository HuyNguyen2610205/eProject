namespace Donation.Api.DTOs.Responses;

public class PublicDonationTrackResponse
{
    public string TransactionCode { get; set; } = string.Empty;
    public string CauseName { get; set; } = string.Empty;
    public string CauseSlug { get; set; } = string.Empty;
    public decimal Amount { get; set; }
    public string Status { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
    public DateTime? CompletedAt { get; set; }
}
