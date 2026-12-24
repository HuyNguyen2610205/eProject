using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using GiveAid.IntegrationTests.Batch04;
using GiveAid.IntegrationTests.Fixtures;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Donation.Api.Data;
using Donation.Api.Data.Entities;
using GiftRow = Donation.Api.Data.Entities.Donation;

namespace GiveAid.IntegrationTests.Batch12;

[Collection("GiveAidIntegration")]
public sealed class DonorTests(GiveAidPlatformFixture platform) : GatewayCase(platform)
{
    private const string Donors = "/api/donations/admin/donors";
    private readonly string _key = "b12-" + Guid.NewGuid().ToString("N");
    private readonly AsyncServiceScope _scope = platform.DonationFactory.Services.CreateAsyncScope();
    private DonationDbContext Store => _scope.ServiceProvider.GetRequiredService<DonationDbContext>();

    public override async Task DisposeAsync()
    {
        try
        {
            await Store.Donations.Where(d => d.IdempotencyScope == _key).ExecuteDeleteAsync();
            await Store.Causes.Where(c => c.Slug == _key).ExecuteDeleteAsync();
        }
        finally
        {
            await _scope.DisposeAsync();
            await base.DisposeAsync();
        }
    }

    private async Task<GiftRow> Gift(decimal amount, string tag = "", string status = "Successful",
        string frequency = "OneTime", bool anonymous = false, int age = 0, string? email = null, Guid? user = null)
    {
        var cause = Store.Causes.Local.SingleOrDefault() ?? new Cause
        {
            Name = _key, Slug = _key, ApprovalStatus = "Approved", LifecycleStatus = "ACTIVE", IsActive = true, IsVisible = true
        };
        var row = new GiftRow
        {
            Cause = cause, IdempotencyScope = _key, TransactionCode = "B12" + Guid.NewGuid().ToString("N"),
            DonorName = "Donor " + _key, DonorEmail = email ?? tag + _key + "@example.test", UserId = user,
            Amount = amount, TotalCharged = amount, Frequency = frequency, IsAnonymous = anonymous,
            Status = status, CreatedAt = DateTime.UtcNow.AddDays(-age)
        };
        Store.Donations.Add(row);
        await Store.SaveChangesAsync();
        return row;
    }

    private async Task<JsonElement[]> Search(string options = "", string? term = null)
    {
        var page = await Data((await Admin()).GetAsync($"{Donors}?search={Uri.EscapeDataString(term ?? _key)}&{options}"));
        return page.GetProperty("items").EnumerateArray().ToArray();
    }

    private static string History(Guid id) => $"{Donors}/{id}/gifts";

    private static async Task CheckLargePage(HttpClient admin, string path, bool ledger)
    {
        using var response = await admin.GetAsync(path);
        if (response.StatusCode == HttpStatusCode.BadRequest) return;
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var data = (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("data");
        Assert.Empty((ledger ? data : data.GetProperty("items")).EnumerateArray());
    }

    [Fact]
    public async Task B12_001_GuestCannotExportDonorDirectory()
    {
        await Status(HttpStatusCode.Unauthorized, Guest().GetAsync(Donors + "?tier=Gold"));
    }

    [Fact]
    public async Task B12_002_CampaignSponsorCannotBrowseDonorIdentities()
    {
        var user = await Account("Philanthropist");
        await Status(HttpStatusCode.Forbidden, (await Login(user)).GetAsync(Donors + "?days=30"));
    }

    [Fact]
    public async Task B12_003_MemberCannotUseAdminHistoryEvenForOwnPayment()
    {
        var member = await Account();
        var gift = await Gift(20, user: member.Id);
        await Status(HttpStatusCode.Forbidden, (await Login(member)).GetAsync(History(gift.Id)));
    }

    [Fact]
    public async Task B12_004_InvalidTimeWindowRejectedInsteadOfReturningAllTime()
    {
        await Status(HttpStatusCode.BadRequest, (await Admin()).GetAsync(Donors + "?days=31"));
    }

    [Fact]
    public async Task B12_005_UnknownTierIsNotSilentlyIgnored()
    {
        await Status(HttpStatusCode.BadRequest, (await Admin()).GetAsync(Donors + "?tier=Platinum"));
    }

    [Fact]
    public async Task B12_006_GoldThresholdIncludesLegacyCompletionButNotPending()
    {
        await Gift(4999, age: 5);
        await Gift(1, status: "Completed");
        await Gift(4999, "other");
        await Gift(50, "other", "Pending");
        var item = Assert.Single(await Search("tier=Gold"));
        Assert.Equal(5000m, item.GetProperty("totalDonated").GetDecimal());
        Assert.Equal(2, item.GetProperty("giftCount").GetInt32());
    }

    [Fact]
    public async Task B12_007_SilverFilterUsesLifetimeTotalWithinRecentActivity()
    {
        await Gift(990, age: 120);
        await Gift(10);
        await Gift(1000, "inactive", age: 91);
        await Gift(5000, "gold");
        var item = Assert.Single(await Search("tier=Silver&days=90"));
        Assert.Equal(1000m, item.GetProperty("totalDonated").GetDecimal());
    }

    [Fact]
    public async Task B12_008_BronzeRoundsHalfCentAverageAwayFromZero()
    {
        await Gift(125m);
        await Gift(125.01m);
        await Gift(249.99m, "other");
        var item = Assert.Single(await Search("tier=Bronze"));
        Assert.Equal(125.01m, item.GetProperty("averageGift").GetDecimal());
    }

    [Fact]
    public async Task B12_009_SupporterMonthlyPledgesIgnoreFailedOneTimeGift()
    {
        await Gift(249.99m, frequency: "MonthlyPledge");
        await Gift(100, status: "Failed");
        await Gift(250m, "bronze");
        var item = Assert.Single(await Search("tier=Supporter"));
        Assert.Equal("MonthlyPledge", item.GetProperty("frequency").GetString());
        Assert.Equal(249.99m, item.GetProperty("totalDonated").GetDecimal());
    }

    [Fact]
    public async Task B12_010_AnonymousLatestGiftHidesNameFromSearchAndResults()
    {
        await Gift(10, age: 1);
        await Gift(20, anonymous: true);
        Assert.Empty(await Search(term: "Donor " + _key));
        var item = Assert.Single(await Search());
        Assert.True(item.GetProperty("isAnonymous").GetBoolean());
        Assert.Equal("", item.GetProperty("name").GetString());
    }

    [Fact]
    public async Task B12_011_TrimmedEmailSharesHistoryAcrossCaseChanges()
    {
        var first = await Gift(15, age: 1);
        var last = await Gift(25, email: " " + first.DonorEmail.ToUpperInvariant() + " ");
        var page = await Data((await Admin()).GetAsync(History(first.Id)));
        var ids = page.GetProperty("items").EnumerateArray().Select(x => x.GetProperty("id").GetGuid()).ToArray();
        Assert.Equal(new[] { last.Id, first.Id }, ids);
    }

    [Fact]
    public async Task B12_012_MissingEmailNeverCombinesUnrelatedDonors()
    {
        var a = await Gift(10, email: "");
        await Gift(20, email: " ");
        var page = await Data((await Admin()).GetAsync(History(a.Id)));
        Assert.Equal(1, page.GetProperty("totalCount").GetInt32());
        Assert.Equal(a.Id, Assert.Single(page.GetProperty("items").EnumerateArray()).GetProperty("id").GetGuid());
    }

    [Fact]
    public async Task B12_013_EqualTotalsBreakTiesByEmailAcrossPages()
    {
        var b = await Gift(40, "b");
        var a = await Gift(40, "a");
        Assert.Equal(a.Id, Assert.Single(await Search("page=1&pageSize=1")).GetProperty("id").GetGuid());
        Assert.Equal(b.Id, Assert.Single(await Search("page=2&pageSize=1")).GetProperty("id").GetGuid());
    }

    [Fact]
    public async Task B12_014_AdminLedgerRejectsUnrepresentableOffsetOrReturnsEmpty()
    {
        var gift = await Gift(15);
        await CheckLargePage(await Admin(), $"/api/donations/admin/all?causeId={gift.CauseId}&page=30000000&pageSize=100", true);
    }

    [Fact]
    public async Task B12_015_IndividualDonorHistoryHandlesLargeOffset()
    {
        var gift = await Gift(15);
        await CheckLargePage(await Admin(), History(gift.Id) + "?page=30000000&pageSize=100", false);
    }
}
