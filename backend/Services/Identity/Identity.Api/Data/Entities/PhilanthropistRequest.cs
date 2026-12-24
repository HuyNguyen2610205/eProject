using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace Identity.Api.Data.Entities;

[Table("PhilanthropistRequests")]
public class PhilanthropistRequest
{
    [Key]
    public Guid Id { get; set; } = Guid.NewGuid();

    [Required]
    public Guid UserId { get; set; }

    [MaxLength(200)]
    public string? OrganizationName { get; set; }

    [MaxLength(100)]
    public string? TaxIdOrIdentityNumber { get; set; }

    [Required]
    [MaxLength(2000)]
    public string Bio { get; set; } = string.Empty;

    [MaxLength(500)]
    public string? WebsiteOrSocialUrl { get; set; }

    [Required]
    [MaxLength(50)]
    [ConcurrencyCheck]
    public string Status { get; set; } = "Pending"; // "Pending" | "Approved" | "Rejected"

    [MaxLength(1000)]
    public string? AdminNotes { get; set; }

    public Guid? ReviewedBy { get; set; }

    public DateTime? ReviewedAt { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public virtual ApplicationUser? User { get; set; }
}
