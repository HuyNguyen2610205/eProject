using System.ComponentModel.DataAnnotations;

namespace Identity.Api.DTOs.Requests;

public class CreatePhilanthropistRequestDto
{
    [MaxLength(200)]
    public string? OrganizationName { get; set; }

    [MaxLength(100)]
    public string? TaxIdOrIdentityNumber { get; set; }

    [Required(ErrorMessage = "Vui lòng cung cấp thông tin giới thiệu hoạt động thiện nguyện")]
    [MaxLength(2000, ErrorMessage = "Thông tin giới thiệu không được vượt quá 2000 ký tự")]
    public string Bio { get; set; } = string.Empty;

    [MaxLength(500)]
    public string? WebsiteOrSocialUrl { get; set; }
}

public class ReviewPhilanthropistRequestDto
{
    [MaxLength(1000)]
    public string? AdminNotes { get; set; }
}
