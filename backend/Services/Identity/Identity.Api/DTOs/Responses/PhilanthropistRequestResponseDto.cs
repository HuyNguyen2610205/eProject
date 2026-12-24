namespace Identity.Api.DTOs.Responses;

public class PhilanthropistRequestResponseDto
{
    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public string UserEmail { get; set; } = string.Empty;
    public string? UserFullName { get; set; }
    public string? OrganizationName { get; set; }
    public string? TaxIdOrIdentityNumber { get; set; }
    public string Bio { get; set; } = string.Empty;
    public string? WebsiteOrSocialUrl { get; set; }
    public string Status { get; set; } = "Pending";
    public string? AdminNotes { get; set; }
    public Guid? ReviewedBy { get; set; }
    public DateTime? ReviewedAt { get; set; }
    public DateTime CreatedAt { get; set; }
}
