namespace Donation.Api.Background;

/// <summary>
/// Dữ liệu job gửi email cảm ơn sau quyên góp thành công.
/// </summary>
public record ThankYouEmailJob(
    string ToEmail,
    string DonorName,
    string TransactionCode,
    decimal Amount,
    string CauseName);
