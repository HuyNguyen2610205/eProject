using System.ComponentModel.DataAnnotations;
using Donation.Api.Services.Implementations;

namespace Donation.Api.DTOs.Requests;

public class DonateRequest : IValidatableObject
{
    public const int MaxIdempotencyKeyLength = 100;
    public const string IdempotencyKeyLengthError = "IdempotencyKey không vượt quá 100 ký tự";

    private int _causeId;

    [Required(ErrorMessage = "Vui lòng chọn danh mục quyên góp")]
    public int CauseId
    {
        get => _causeId != 0 ? _causeId : (CampaignId ?? 0);
        set => _causeId = value;
    }

    public int? CampaignId { get; set; }

    [Required(ErrorMessage = "Họ và tên người quyên góp không được để trống")]
    [MaxLength(150, ErrorMessage = "Họ và tên không vượt quá 150 ký tự")]
    public string DonorName { get; set; } = string.Empty;

    [Required(ErrorMessage = "Email không được để trống")]
    [EmailAddress(ErrorMessage = "Email không đúng định dạng")]
    [MaxLength(256, ErrorMessage = "Email không vượt quá 256 ký tự")]
    public string DonorEmail { get; set; } = string.Empty;

    [Phone(ErrorMessage = "Số điện thoại không đúng định dạng")]
    [MaxLength(50, ErrorMessage = "Số điện thoại không vượt quá 50 ký tự")]
    public string? DonorPhone { get; set; }

    [Required(ErrorMessage = "Số tiền quyên góp không được để trống")]
    [Range(1.00, 100000.00, ErrorMessage = "Số tiền quyên góp phải từ $1 đến $100.000 USD")]
    public decimal Amount { get; set; }

    // Legacy fingerprint input for retries sent by older clients.
    public bool CoverProcessingFee { get; set; }

    public bool IsAnonymous { get; set; } = false;

    [MaxLength(30, ErrorMessage = "Tần suất đóng góp không hợp lệ")]
    public string Frequency { get; set; } = "OneTime";

    [MaxLength(50, ErrorMessage = "Phương thức thanh toán không hợp lệ")]
    public string? PaymentMethod { get; set; } = "MockCard";

    [MaxLength(500, ErrorMessage = "Lời nhắn không vượt quá 500 ký tự")]
    public string? Notes { get; set; }

    [MaxLength(MaxIdempotencyKeyLength, ErrorMessage = IdempotencyKeyLengthError)]
    public string? IdempotencyKey { get; set; }

    // Mock payment information (không lưu PAN đầy đủ hoặc CVV)
    [Required(ErrorMessage = "Tên chủ thẻ không được để trống")]
    [MaxLength(150, ErrorMessage = "Tên chủ thẻ không vượt quá 150 ký tự")]
    public string CardHolderName { get; set; } = string.Empty;

    [Required(ErrorMessage = "Số thẻ không được để trống")]
    public string CardNumber { get; set; } = string.Empty;

    [Required(ErrorMessage = "Hạn thẻ không được để trống")]
    [RegularExpression(@"^(0[1-9]|1[0-2])\/?([0-9]{2})$", ErrorMessage = "Hạn thẻ phải có định dạng MM/YY")]
    public string ExpiryDate { get; set; } = string.Empty;

    [Required(ErrorMessage = "Mã bảo mật CVV không được để trống")]
    [RegularExpression(@"^[0-9]{3,4}$", ErrorMessage = "Mã CVV phải có 3 hoặc 4 chữ số")]
    public string Cvv { get; set; } = string.Empty;

    /// <summary>
    /// Kịch bản kiểm thử: Đặt là true nếu muốn ép buộc giao dịch giả lập thất bại
    /// </summary>
    public bool SimulateFailure { get; set; } = false;

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (!string.IsNullOrWhiteSpace(CardNumber) && !CardValidationHelper.IsValidLuhn(CardNumber))
        {
            yield return new ValidationResult(
                "Số thẻ giả lập phải gồm 16 chữ số và hợp lệ theo thuật toán Luhn.",
                new[] { nameof(CardNumber) });
        }

        if (!string.IsNullOrWhiteSpace(ExpiryDate) && !CardValidationHelper.IsValidExpiryDate(ExpiryDate))
        {
            yield return new ValidationResult(
                "Thẻ thanh toán đã hết hạn hoặc ngày hết hạn không hợp lệ.",
                new[] { nameof(ExpiryDate) });
        }

        if (!string.IsNullOrWhiteSpace(Cvv) && !CardValidationHelper.IsValidCvv(Cvv))
        {
            yield return new ValidationResult(
                "Mã bảo mật CVV phải gồm 3 hoặc 4 chữ số.",
                new[] { nameof(Cvv) });
        }

        if (!string.IsNullOrWhiteSpace(PaymentMethod) &&
            !string.Equals(PaymentMethod.Trim(), "MockCard", StringComparison.OrdinalIgnoreCase))
        {
            yield return new ValidationResult(
                "Hiện tại hệ thống chỉ hỗ trợ phương thức thanh toán giả lập MockCard.",
                new[] { nameof(PaymentMethod) });
        }

        var freq = (Frequency ?? "OneTime").Trim();
        if (!string.Equals(freq, "OneTime", StringComparison.OrdinalIgnoreCase) &&
            !string.Equals(freq, "MonthlyPledge", StringComparison.OrdinalIgnoreCase))
        {
            yield return new ValidationResult(
                "Tần suất đóng góp chỉ chấp nhận OneTime hoặc MonthlyPledge.",
                new[] { nameof(Frequency) });
        }
    }
}
