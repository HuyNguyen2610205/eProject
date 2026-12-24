using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;

namespace GiveAid.IntegrationTests.Batch08;

public sealed partial class DonationGatewayTests
{
    [Fact]
    public async Task B08_012_OtherCreatorCannotSubmitDraft()
    {
        var creator = await Account("Philanthropist");
        var row = await Seed("DRAFT", "Draft", creator.Id);
        var other = await Login(await Account("Philanthropist"));
        await Status(HttpStatusCode.BadRequest, other.PatchAsync($"{Campaigns}/{row.Id}/submit", null));
        await Unchanged(row);
    }

    [Fact]
    public async Task B08_013_CreatorSubmissionRecordsActorExactlyOnce()
    {
        var creator = await Account("Philanthropist");
        var row = await Seed("DRAFT", "Draft", creator.Id);
        var client = await Login(creator);
        var path = $"{Campaigns}/{row.Id}/submit";
        await Data(client.PatchAsync(path, null));
        await Status(HttpStatusCode.BadRequest, client.PatchAsync(path, null));
        var events = await Data((await Admin()).GetAsync(Audit(row.Id)));
        var entry = Assert.Single(events.EnumerateArray());
        Assert.Equal("submit", entry.GetProperty("action").GetString());
        Assert.Equal(creator.Id, entry.GetProperty("actorUserId").GetGuid());
        Assert.True(await Store.Causes.AnyAsync(c => c.Id == row.Id && c.ApprovalStatus == "PendingApproval"));
    }

    [Fact]
    public async Task B08_014_ConcurrentApproveAndRejectCommitOneDecision()
    {
        var row = await Seed("DRAFT", "PendingApproval", (await Account("Philanthropist")).Id);
        var a = await Admin();
        var b = await Admin();
        async Task<HttpStatusCode> Review(HttpClient client, string action)
        {
            using var result = await client.PutAsync($"{Campaigns}/{row.Id}/{action}", null);
            return result.StatusCode;
        }
        var results = await Task.WhenAll(Review(a, "approve"), Review(b, "reject"));
        Assert.Equal(new[] { HttpStatusCode.OK, HttpStatusCode.BadRequest }, results.Order());
        var entry = await Store.CampaignStatusHistory.SingleAsync(h => h.CampaignId == row.Id);
        var saved = await Store.Causes.AsNoTracking().SingleAsync(c => c.Id == row.Id);
        var approved = results[0] == HttpStatusCode.OK;
        Assert.Equal(approved ? "approve" : "reject", entry.Action);
        Assert.Equal(approved ? "Approved" : "Rejected", saved.ApprovalStatus);
        Assert.Equal(approved, saved.IsActive);
    }

    [Fact]
    public async Task B08_015_UnrecognizedActionDoesNotWriteHistory()
    {
        var row = await Seed();
        await Status(HttpStatusCode.BadRequest, Change(await Admin(), row.Id, "remove", "ACTIVE"));
        await Unchanged(row);
    }

    [Fact]
    public async Task B08_016_PauseMissingCampaignReturnsNotFound() =>
        await Status(HttpStatusCode.NotFound, Change(await Admin(), int.MaxValue, "pause", "ACTIVE"));

    [Fact]
    public async Task B08_017_StaleCompletionCannotOverrideNewPause()
    {
        var row = await Seed();
        var admin = await Admin();
        await Data(Change(admin, row.Id, "pause", "ACTIVE"));
        await Status(HttpStatusCode.Conflict, Change(admin, row.Id, "complete", "ACTIVE"));
        Assert.True(await Store.Causes.AnyAsync(c => c.Id == row.Id && c.LifecycleStatus == "PAUSED"));
        Assert.Equal("pause", (await Store.CampaignStatusHistory.SingleAsync(h => h.CampaignId == row.Id)).Action);
    }

    [Fact]
    public async Task B08_018_CreatorCannotChangeStatusAfterPublication()
    {
        var user = await Account("Philanthropist");
        var row = await Seed(creator: user.Id);
        await Status(HttpStatusCode.Forbidden, Change(await Login(user), row.Id, "complete", "ACTIVE"));
        await Unchanged(row);
    }

    [Fact]
    public async Task B08_019_CampaignHistoryIsAdminOnly()
    {
        var row = await Seed();
        await Data(Change(await Admin(), row.Id, "pause", "ACTIVE"));
        await Status(HttpStatusCode.Forbidden, (await Login(await Account())).GetAsync(Audit(row.Id)));
    }

    [Fact]
    public async Task B08_020_RepeatArchiveAndRestoreKeepOrderedAuditAndResults()
    {
        var row = await Seed("COMPLETED");
        await Gift(row);
        var actor = await Account("Admin");
        var client = await Login(actor);
        await Data(Change(client, row.Id, "archive", "COMPLETED"));
        await Data(client.PatchAsync($"{Campaigns}/{row.Id}/archive", null));
        await Data(Change(client, row.Id, "restore", "ARCHIVED"));
        var events = (await Data(client.GetAsync(Audit(row.Id)))).EnumerateArray().ToArray();
        Assert.Equal(new[] { "restore", "archive" }, events.Select(e => e.GetProperty("action").GetString()));
        Assert.All(events, e => Assert.Equal(actor.Id, e.GetProperty("actorUserId").GetGuid()));
        var detail = await Data(Guest().GetAsync($"{Campaigns}/{row.Id}"));
        Assert.Equal("COMPLETED", detail.GetProperty("status").GetString());
        Assert.Equal(25m, detail.GetProperty("totalRaised").GetDecimal());
    }

    [Fact]
    public async Task B08_021_LegacyArchiveWithoutHistoryRestoresHiddenDraft()
    {
        var row = await Seed("ARCHIVED");
        await Data(Change(await Admin(), row.Id, "restore", "ARCHIVED"));
        var saved = await Store.Causes.AsNoTracking().SingleAsync(c => c.Id == row.Id);
        Assert.Equal("DRAFT", saved.LifecycleStatus);
        Assert.False(saved.IsActive);
        Assert.False(saved.IsVisible);
        await Status(HttpStatusCode.NotFound, Guest().GetAsync($"{Campaigns}/{row.Id}"));
    }

    [Fact]
    public async Task B08_022_DraftWithFailedTransactionCannotBeDeleted()
    {
        var row = await Seed("DRAFT", "Draft");
        var gift = await Gift(row, status: "Failed");
        await Status(HttpStatusCode.Conflict, (await Admin()).DeleteAsync($"{Campaigns}/{row.Id}"));
        await Unchanged(row);
        Assert.True(await Store.Donations.AnyAsync(d => d.Id == gift.Id));
    }

    [Fact]
    public async Task B08_023_DraftDeletionKeepsActorAndNameInHistory()
    {
        var row = await Seed("DRAFT", "Draft");
        var actor = await Account("Admin");
        var client = await Login(actor);
        await Data(client.DeleteAsync($"{Campaigns}/{row.Id}"));
        Assert.False(await Store.Causes.AnyAsync(c => c.Id == row.Id));
        var entry = Assert.Single((await Data(client.GetAsync(Audit(row.Id)))).EnumerateArray());
        Assert.Equal(row.Name, entry.GetProperty("campaignName").GetString());
        Assert.Equal(actor.Id, entry.GetProperty("actorUserId").GetGuid());
        Assert.Equal("delete", entry.GetProperty("action").GetString());
    }

    [Fact]
    public async Task B08_024_LegacyToggleHidesThenRestoresActiveCampaign()
    {
        var row = await Seed();
        var admin = await Admin();
        var path = $"{Campaigns}/{row.Id}/toggle-status";
        var guest = Guest();
        await Data(admin.PatchAsync(path, null));
        await Status(HttpStatusCode.NotFound, guest.GetAsync($"{Campaigns}/{row.Id}"));
        await Data(admin.PatchAsync(path, null));
        Assert.Equal("ACTIVE", (await Data(guest.GetAsync($"{Campaigns}/{row.Id}"))).GetProperty("status").GetString());
    }

    [Fact]
    public async Task B08_025_LegacyToggleCannotReopenCompletedCampaign()
    {
        var row = await Seed("COMPLETED");
        await Status(HttpStatusCode.BadRequest, (await Admin()).PatchAsync($"{Campaigns}/{row.Id}/toggle-status", null));
        await Unchanged(row);
    }
}
