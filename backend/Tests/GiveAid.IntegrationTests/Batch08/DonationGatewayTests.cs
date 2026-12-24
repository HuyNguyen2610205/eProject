using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Donation.Api.Data;
using Donation.Api.Data.Entities;
using GiveAid.IntegrationTests.Batch04;
using GiveAid.IntegrationTests.Fixtures;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using GiftRow = Donation.Api.Data.Entities.Donation;

namespace GiveAid.IntegrationTests.Batch08;

[Collection("GiveAidIntegration")]
public sealed partial class DonationGatewayTests(GiveAidPlatformFixture platform) : GatewayCase(platform)
{
    private const string Gifts = "/api/donations";
    private const string Campaigns = Gifts + "/campaigns";
    private const string History = Gifts + "/my-history";
    private const string Ledger = Gifts + "/admin/all";
    private readonly string _key = "b08-" + Guid.NewGuid().ToString("N");
    private readonly AsyncServiceScope _scope = platform.DonationFactory.Services.CreateAsyncScope();
    private DonationDbContext Store => _scope.ServiceProvider.GetRequiredService<DonationDbContext>();

    public override async Task DisposeAsync()
    {
        try
        {
            var ids = Store.Causes.Where(c => c.Slug.StartsWith(_key)).Select(c => c.Id);
            await Store.CampaignStatusHistory.Where(h => h.CampaignName.StartsWith(_key)).ExecuteDeleteAsync();
            await Store.Donations.Where(d => ids.Contains(d.CauseId)).ExecuteDeleteAsync();
            await Store.Causes.Where(c => c.Slug.StartsWith(_key)).ExecuteDeleteAsync();
        }
        finally
        {
            await _scope.DisposeAsync();
            await base.DisposeAsync();
        }
    }

    private async Task<Cause> Seed(string status = "ACTIVE", string approval = "Approved", Guid? creator = null)
    {
        var slug = _key + "-" + Guid.NewGuid().ToString("N");
        var cause = new Cause
        {
            Name = slug, Slug = slug, CreatorUserId = creator, ApprovalStatus = approval,
            LifecycleStatus = status, IsArchived = status == "ARCHIVED", IsActive = status == "ACTIVE",
            IsVisible = status is "ACTIVE" or "PAUSED" or "COMPLETED"
        };
        Store.Causes.Add(cause);
        await Store.SaveChangesAsync();
        return cause;
    }

    private async Task<GiftRow> Gift(Cause cause, Guid? user = null, string status = "Successful",
        decimal amount = 25m, int age = 0, bool anonymous = false, string? email = null)
    {
        var time = DateTime.UtcNow.AddMinutes(-age);
        var item = new GiftRow
        {
            TransactionCode = "B08" + Guid.NewGuid().ToString("N").ToUpperInvariant(),
            CauseId = cause.Id, UserId = user, DonorName = "Fixture Donor", DonorEmail = email ?? _key + "@example.test",
            Amount = amount, TotalCharged = amount, Status = status, IsAnonymous = anonymous, CreatedAt = time,
            CompletedAt = status is "Successful" or "Completed" ? time : null, FailedAt = status == "Failed" ? time : null,
            IdempotencyScope = _key
        };
        Store.Donations.Add(item);
        await Store.SaveChangesAsync();
        return item;
    }

    private static async Task<JsonElement> Envelope(HttpClient client, string path)
    {
        using var response = await client.GetAsync(path);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var json = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.True(json.GetProperty("success").GetBoolean());
        return json;
    }

    private static string Audit(int id) => $"{Campaigns}/admin/{id}/status-history";
    private static Task<HttpResponseMessage> Change(HttpClient client, int id, string action, string expectedStatus) =>
        client.PatchAsJsonAsync($"{Campaigns}/{id}/status", new { action, expectedStatus });

    private async Task Unchanged(Cause row)
    {
        var saved = await Store.Causes.AsNoTracking().SingleAsync(c => c.Id == row.Id);
        Assert.Equal(row.LifecycleStatus, saved.LifecycleStatus);
        Assert.Equal(row.ApprovalStatus, saved.ApprovalStatus);
        Assert.Equal(row.IsVisible, saved.IsVisible);
        Assert.False(await Store.CampaignStatusHistory.AnyAsync(h => h.CampaignId == row.Id));
    }

    [Fact]
    public async Task B08_001_GuestCannotListHiddenCampaigns() =>
        await Status(HttpStatusCode.Unauthorized, Guest().GetAsync(Campaigns + "?includeInactive=true"));

    [Fact]
    public async Task B08_002_PhilanthropistCannotListOtherCreatorsDrafts() =>
        await Status(HttpStatusCode.Forbidden, (await Login(await Account("Philanthropist"))).GetAsync(Campaigns + "?includeInactive=true"));

    [Fact]
    public async Task B08_003_MyCampaignsSeparatesTwoCreators()
    {
        var creator = await Account("Philanthropist");
        var mine = await Seed("DRAFT", "PendingApproval", creator.Id);
        await Seed("DRAFT", "PendingApproval", (await Account("Philanthropist")).Id);
        var list = await Data((await Login(creator)).GetAsync(Campaigns + "/my"));
        Assert.Equal(mine.Id, Assert.Single(list.EnumerateArray()).GetProperty("id").GetInt32());
    }

    [Fact]
    public async Task B08_004_MemberCannotCreateFundraiser()
    {
        var client = await Login(await Account());
        await Status(HttpStatusCode.Forbidden, client.PostAsJsonAsync(Campaigns, new { name = _key, slug = _key }));
        Assert.False(await Store.Causes.AnyAsync(c => c.Slug == _key));
    }

    [Fact]
    public async Task B08_005_AdminUnknownSlugReturnsNotFound() =>
        await Status(HttpStatusCode.NotFound, (await Admin()).GetAsync($"{Campaigns}/admin/{_key}"));

    [Fact]
    public async Task B08_006_ArchivedSlugOnlyAvailableInAdminDetail()
    {
        var row = await Seed("ARCHIVED");
        await Status(HttpStatusCode.NotFound, Guest().GetAsync($"{Campaigns}/{row.Slug}"));
        var result = await Data((await Admin()).GetAsync($"{Campaigns}/admin/{row.Slug}"));
        Assert.Equal("ARCHIVED", result.GetProperty("status").GetString());
    }

    [Fact]
    public async Task B08_007_DuplicateSlugCannotReplaceExistingCampaign()
    {
        var row = await Seed();
        await Status(HttpStatusCode.BadRequest, (await Admin()).PostAsJsonAsync(Campaigns, new { name = _key, slug = row.Slug }));
        Assert.Equal(row.Id, (await Store.Causes.SingleAsync(c => c.Slug == row.Slug)).Id);
    }

    [Fact]
    public async Task B08_008_EditingCompletedCampaignCannotChangeGoal()
    {
        var row = await Seed("COMPLETED");
        var body = new { row.Name, row.Slug, fundingGoal = 12345 };
        await Status(HttpStatusCode.BadRequest, (await Admin()).PutAsJsonAsync($"{Campaigns}/{row.Id}", body));
        Assert.True(await Store.Causes.AnyAsync(c => c.Id == row.Id && c.FundingGoal == row.FundingGoal));
    }

    [Fact]
    public async Task B08_009_CreatorCannotApproveOwnSubmission()
    {
        var creator = await Account("Philanthropist");
        var row = await Seed("DRAFT", "PendingApproval", creator.Id);
        await Status(HttpStatusCode.Forbidden, (await Login(creator)).PutAsync($"{Campaigns}/{row.Id}/approve", null));
        await Unchanged(row);
    }

    [Fact]
    public async Task B08_010_MissingApprovalTargetReturns404() =>
        await Status(HttpStatusCode.NotFound, (await Admin()).PutAsync($"{Campaigns}/{int.MaxValue}/approve", null));

    [Fact]
    public async Task B08_011_MissingRejectionTargetReturns404() =>
        await Status(HttpStatusCode.NotFound, (await Admin()).PutAsync($"{Campaigns}/{int.MaxValue}/reject", null));
}
