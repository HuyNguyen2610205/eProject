using System.ComponentModel.DataAnnotations;

namespace Content.Api.DTOs;

public static class ProgrammeStatuses
{
    public static readonly string[] Allowed = ["Upcoming", "Ongoing", "Completed", "Cancelled", "Archived"];

    public static bool TryNormalize(string? status, out string normalized)
    {
        var trimmed = status?.Trim() ?? string.Empty;
        // Older databases and clients used Active for an ongoing programme.
        if (trimmed.Equals("Active", StringComparison.OrdinalIgnoreCase))
            trimmed = "Ongoing";
        var match = Allowed.FirstOrDefault(s => string.Equals(s, trimmed, StringComparison.OrdinalIgnoreCase));
        if (match != null)
        {
            normalized = match;
            return true;
        }

        normalized = string.Empty;
        return false;
    }
}

internal static class ProgrammeDates
{
    public static ValidationResult? Validate(DateOnly start, DateOnly end)
    {
        // An omitted non-nullable DateOnly binds to 0001-01-01, which passes Required.
        if (start == default)
            return new ValidationResult("Ngày bắt đầu không được để trống.", [nameof(CreateProgrammeRequest.StartDate)]);
        if (end == default)
            return new ValidationResult("Ngày kết thúc không được để trống.", [nameof(CreateProgrammeRequest.EndDate)]);
        if (end < start)
            return new ValidationResult("Ngày kết thúc phải lớn hơn hoặc bằng ngày bắt đầu.", [nameof(CreateProgrammeRequest.EndDate)]);
        return ValidationResult.Success;
    }
}

public class CreateProgrammeRequest : IValidatableObject
{
    [Required(ErrorMessage = "Vui lòng chọn tổ chức NGO chủ trì")]
    public int NgoId { get; set; }

    [Required(ErrorMessage = "Tiêu đề chương trình không được để trống")]
    [MaxLength(250, ErrorMessage = "Tiêu đề không vượt quá 250 ký tự")]
    public string Title { get; set; } = string.Empty;

    public string? Description { get; set; }

    [MaxLength(100)]
    public string? Category { get; set; }

    [MaxLength(250)]
    public string? Location { get; set; }

    [Required(ErrorMessage = "Ngày bắt đầu không được để trống")]
    public DateOnly StartDate { get; set; }

    [Required(ErrorMessage = "Ngày kết thúc không được để trống")]
    public DateOnly EndDate { get; set; }

    [MaxLength(500)]
    public string? ImageUrl { get; set; }

    [MaxLength(50)]
    public string Status { get; set; } = "Upcoming"; // Upcoming, Ongoing, Completed, Cancelled, Archived

    public bool IsFeatured { get; set; } = false;

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (ProgrammeDates.Validate(StartDate, EndDate) is { } dateError)
            yield return dateError;

        if (!ProgrammeStatuses.TryNormalize(Status, out _))
        {
            yield return new ValidationResult("Trạng thái chương trình chỉ chấp nhận: Upcoming, Ongoing, Completed, Cancelled, Archived.", new[] { nameof(Status) });
        }
    }
}

public class UpdateProgrammeRequest : IValidatableObject
{
    [Required(ErrorMessage = "Vui lòng chọn tổ chức NGO chủ trì")]
    public int NgoId { get; set; }

    [Required(ErrorMessage = "Tiêu đề chương trình không được để trống")]
    [MaxLength(250, ErrorMessage = "Tiêu đề không vượt quá 250 ký tự")]
    public string Title { get; set; } = string.Empty;

    public string? Description { get; set; }

    [MaxLength(100)]
    public string? Category { get; set; }

    [MaxLength(250)]
    public string? Location { get; set; }

    [Required(ErrorMessage = "Ngày bắt đầu không được để trống")]
    public DateOnly StartDate { get; set; }

    [Required(ErrorMessage = "Ngày kết thúc không được để trống")]
    public DateOnly EndDate { get; set; }

    [MaxLength(500)]
    public string? ImageUrl { get; set; }

    [MaxLength(50)]
    public string Status { get; set; } = "Upcoming";

    public bool IsFeatured { get; set; } = false;

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (ProgrammeDates.Validate(StartDate, EndDate) is { } dateError)
            yield return dateError;

        if (!ProgrammeStatuses.TryNormalize(Status, out _))
        {
            yield return new ValidationResult("Trạng thái chương trình chỉ chấp nhận: Upcoming, Ongoing, Completed, Cancelled, Archived.", new[] { nameof(Status) });
        }
    }
}

public class ProgrammeResponse
{
    public int Id { get; set; }
    public int NgoId { get; set; }
    public string NgoName { get; set; } = string.Empty;
    public string? NgoLogoUrl { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string? Category { get; set; }
    public string? Location { get; set; }
    public DateOnly StartDate { get; set; }
    public DateOnly EndDate { get; set; }
    public string? ImageUrl { get; set; }
    public string Status { get; set; } = string.Empty;
    public bool IsFeatured { get; set; }
    public int RegistrationsCount { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }
}

public class RegisterProgrammeRequest
{
    [Required(ErrorMessage = "Họ và tên không được để trống")]
    [MaxLength(150, ErrorMessage = "Họ và tên không vượt quá 150 ký tự")]
    public string FullName { get; set; } = string.Empty;

    [EmailAddress(ErrorMessage = "Email không hợp lệ")]
    [MaxLength(256)]
    public string? Email { get; set; }

    [Phone(ErrorMessage = "Số điện thoại không hợp lệ")]
    [MaxLength(50)]
    public string? Phone { get; set; }

    [MaxLength(1000, ErrorMessage = "Lý do tham gia không vượt quá 1000 ký tự")]
    public string? Motivation { get; set; }
}

public class ReviewProgrammeRegistrationRequest
{
    [MaxLength(500, ErrorMessage = "Lý do từ chối không vượt quá 500 ký tự")]
    public string? RejectionReason { get; set; }
}

public class ProgrammeRegistrationResponse
{
    public int Id { get; set; }
    public int ProgrammeId { get; set; }
    public string ProgrammeTitle { get; set; } = string.Empty;
    public Guid? UserId { get; set; }
    public string FullName { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string? Phone { get; set; }
    public string? Motivation { get; set; }
    public string Status { get; set; } = string.Empty;
    public DateTime RegisteredAt { get; set; }
    public Guid? ReviewedBy { get; set; }
    public DateTime? ReviewedAt { get; set; }
    public string? RejectionReason { get; set; }
}
