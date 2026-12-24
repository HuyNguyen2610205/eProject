namespace Donation.Api.DTOs.Responses;

public sealed class CampaignListResponse : ApiResponse<List<CauseResponse>>
{
    public int DistinctDonors { get; set; }
}

public class CauseResponse
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Title => Name;
    public string Slug { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string? Category { get; set; }
    public string? ShortDescription { get; set; }
    public string? MetaTitle { get; set; }
    public bool? NotifyEmail { get; set; }
    public bool? NotifyFacebook { get; set; }
    public string? IconUrl { get; set; }
    public string? ImageUrl { get; set; }
    public bool IsActive { get; set; }
    public bool IsArchived { get; set; }
    public string Status { get; set; } = "DRAFT";
    public bool IsVisible { get; set; }
    public decimal FundingGoal { get; set; }
    public DateTime? StartDate { get; set; }
    public DateTime? EndDate { get; set; }
    public string ApprovalStatus { get; set; } = "Approved";
    public Guid? CreatorUserId { get; set; }
    public int DisplayOrder { get; set; }
    public decimal TotalRaised { get; set; }
    public int TotalDonationsCount { get; set; }
    public int DistinctDonors { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }
}
