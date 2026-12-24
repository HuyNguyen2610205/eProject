using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace Donation.Api.Data.Entities;

[Table("Causes")]
public class Cause
{
    [Key]
    public int Id { get; set; }

    [Required]
    [MaxLength(150)]
    public string Name { get; set; } = string.Empty;

    [Required]
    [MaxLength(150)]
    public string Slug { get; set; } = string.Empty;

    [MaxLength(1000)]
    public string? Description { get; set; }

    [MaxLength(80)]
    public string? Category { get; set; }

    [MaxLength(160)]
    public string? ShortDescription { get; set; }

    [MaxLength(200)]
    public string? MetaTitle { get; set; }

    public bool? NotifyEmail { get; set; }

    public bool? NotifyFacebook { get; set; }


    [MaxLength(500)]
    public string? IconUrl { get; set; }

    [MaxLength(500)]
    public string? ImageUrl { get; set; }

    public bool IsActive { get; set; } = true;

    public bool IsArchived { get; set; } = false;
    public string? LifecycleStatus { get; set; }
    public bool? IsVisible { get; set; }

    [Column(TypeName = "decimal(18,2)")]
    public decimal FundingGoal { get; set; } = 50000m;

    public DateTime? StartDate { get; set; }

    public DateTime? EndDate { get; set; }

    [MaxLength(50)]
    public string ApprovalStatus { get; set; } = "Approved";

    public Guid? CreatorUserId { get; set; }

    public int DisplayOrder { get; set; } = 0;

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public DateTime? UpdatedAt { get; set; }

    public virtual ICollection<Donation> Donations { get; set; } = new List<Donation>();
}
