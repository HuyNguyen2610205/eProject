namespace Donation.Api.Data.Entities;

public static class CampaignLifecycle
{
    public const string Draft = "DRAFT";
    public const string Active = "ACTIVE";
    public const string Paused = "PAUSED";
    public const string Completed = "COMPLETED";
    public const string Archived = "ARCHIVED";

    public static string Current(Cause cause) => cause.LifecycleStatus ?? (
        cause.IsArchived ? Archived :
        cause.ApprovalStatus != "Approved" ? Draft :
        cause.IsActive ? Active : Paused);

    public static bool Visible(Cause cause) => cause.IsVisible ??
        (cause.IsActive && !cause.IsArchived && cause.ApprovalStatus == "Approved");

    public static void Set(Cause cause, string status)
    {
        cause.IsVisible = status == Active || status == Completed || (status == Paused && Visible(cause));
        cause.LifecycleStatus = status;
        cause.IsActive = status == Active;
        cause.IsArchived = status == Archived;
    }
}

public sealed class CampaignStatusHistory
{
    public long Id { get; set; }
    public int CampaignId { get; set; }
    public required string CampaignName { get; set; }
    public string? PreviousStatus { get; set; }
    public string? NewStatus { get; set; }
    public required string Action { get; set; }
    public Guid? ActorUserId { get; set; }
    public DateTime ChangedAt { get; set; }
}
