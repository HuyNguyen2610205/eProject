namespace Donation.Api.DTOs.Responses;

public sealed class DonationHistoryResponse : ApiResponse<List<DonationResponse>>
{
    public required DonationHistorySummary Summary { get; init; }
}

public sealed class DonationHistorySummary
{
    public int TotalCount { get; init; }
    public int ReceiptCount { get; init; }
    public decimal TotalAmount { get; init; }
    public int CampaignCount { get; init; }
}

public class DonationResponse
{
    public Guid Id { get; set; }
    public string TransactionCode { get; set; } = string.Empty;
    public int CauseId { get; set; }
    public int CampaignId => CauseId;
    public string CauseName { get; set; } = string.Empty;
    public string CampaignTitle => CauseName;
    public string CauseSlug { get; set; } = string.Empty;
    public string CampaignSlug => CauseSlug;
    public Guid? UserId { get; set; }
    public string DonorName { get; set; } = string.Empty;
    public string DonorEmail { get; set; } = string.Empty;
    public string? DonorPhone { get; set; }
    public decimal Amount { get; set; }
    public decimal DonationAmount => Amount;
    public decimal ProcessingFee { get; set; }
    public decimal TotalCharged { get; set; }
    public bool IsAnonymous { get; set; }
    public string Frequency { get; set; } = "OneTime";
    public string PaymentMethod { get; set; } = string.Empty;
    public string? CardLastFour { get; set; }
    public string Status { get; set; } = string.Empty;
    public string? Notes { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? CompletedAt { get; set; }
    public DateTime? FailedAt { get; set; }
}

/// <summary>
/// Response trả về khi tạo quyên góp thành công (không bao gồm raw TrackingToken;
/// liên kết tra cứu chỉ được gửi qua email Outbox đã mã hóa).
/// </summary>
public class DonationReceiptResponse : DonationResponse
{
}

public class TrackingTokenRotateResponse
{
    public string TransactionCode { get; set; } = string.Empty;
    public bool RequestAccepted { get; set; }
    public bool TrackingLinkRequested { get; set; }
}

public record DonationDayTotal(DateOnly Day, decimal Amount);

public class DonationSummaryResponse
{
    public decimal TotalAmountRaised { get; set; }
    public int TotalDonationsCount { get; set; }
    public int SuccessfulDonationsCount { get; set; }
    public int PendingDonationsCount { get; set; }
    public int FailedDonationsCount { get; set; }
    public List<CauseStatisticItemResponse> CausesStats { get; set; } = new();
}

public class CauseStatisticItemResponse
{
    public int CauseId { get; set; }
    public int CampaignId => CauseId;
    public string CauseName { get; set; } = string.Empty;
    public string CampaignTitle => CauseName;
    public string CauseSlug { get; set; } = string.Empty;
    public string CampaignSlug => CauseSlug;
    public int TotalDonations { get; set; }
    public int SuccessfulDonations { get; set; }
    public decimal TotalAmountRaised { get; set; }
}
