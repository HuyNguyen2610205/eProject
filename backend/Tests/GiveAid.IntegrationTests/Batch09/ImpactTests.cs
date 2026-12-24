using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using GiveAid.IntegrationTests.Batch04;
using GiveAid.IntegrationTests.Fixtures;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Donation.Api.Data;
using Donation.Api.Data.Entities;
using Identity.Api.Data.Entities;

namespace GiveAid.IntegrationTests.Batch09;

[Collection("GiveAidIntegration")]
public sealed class ImpactTests(GiveAidPlatformFixture platform) : GatewayCase(platform)
{
    private const string Url = "/api/donations/philanthropist/impact-summary";
    private readonly AsyncServiceScope _scope = platform.DonationFactory.Services.CreateAsyncScope();
    private DonationDbContext Store => _scope.ServiceProvider.GetRequiredService<DonationDbContext>();
    private readonly string _key = "b09-" + Guid.NewGuid().ToString("N");

    public override async Task DisposeAsync()
    {
        try
        {
            await Store.Donations.Where(d => d.IdempotencyScope == _key).ExecuteDeleteAsync();
            await Store.Causes.Where(c => c.Slug.StartsWith(_key)).ExecuteDeleteAsync();
        }
        finally
        {
            await _scope.DisposeAsync();
            await base.DisposeAsync();
        }
    }

    private async Task<JsonElement> Impact(ApplicationUser user) => await Data((await Login(user)).GetAsync(Url));

    private async Task Add(Guid? donor, decimal amount, string status = "Successful", bool anonymous = false,
        decimal fee = 0, string? email = null, Guid? creator = null, string lifecycle = "ACTIVE")
    {
        var slug = _key + Guid.NewGuid().ToString("N");
        var campaign = new Cause
        {
            Name = slug, Slug = slug, CreatorUserId = creator, ApprovalStatus = "Approved",
            LifecycleStatus = lifecycle, IsVisible = lifecycle != "ARCHIVED",
            IsArchived = lifecycle == "ARCHIVED", IsActive = lifecycle == "ACTIVE"
        };
        Store.Donations.Add(new Donation.Api.Data.Entities.Donation
        {
            Cause = campaign, UserId = donor, DonorName = "Fixture", DonorEmail = email ?? "gift@example.test",
            TransactionCode = "B09" + Guid.NewGuid().ToString("N"), Amount = amount, ProcessingFee = fee,
            TotalCharged = amount + fee, Status = status, IsAnonymous = anonymous, IdempotencyScope = _key,
            CompletedAt = status == "Successful" ? DateTime.UtcNow : null
        });
        await Store.SaveChangesAsync();
    }

    [Fact]
    public async Task B09_041_GuestCannotReadImpact()
    {
        await Status(HttpStatusCode.Unauthorized, Guest().GetAsync(Url));
    }

    [Fact]
    public async Task B09_042_DonatingDoesNotGrantMemberImpactAccess()
    {
        var user = await Account();
        await Add(user.Id, 50);
        await Status(HttpStatusCode.Forbidden, (await Login(user)).GetAsync(Url));
    }

    [Fact]
    public async Task B09_043_AdminReceivesPersonalRatherThanGlobalImpact()
    {
        var admin = await Account("Admin");
        await Add(admin.Id, 10);
        await Add((await Account()).Id, 100);
        var report = await Impact(admin);
        Assert.Equal(10m, report.GetProperty("totalDonatedAmount").GetDecimal());
        Assert.Equal(1, report.GetProperty("successfulDonationsCount").GetInt32());
    }

    [Fact]
    public async Task B09_044_EmptyImpactIdentifiesCertificateHolder()
    {
        var user = await Account("Philanthropist");
        var report = await Impact(user);
        Assert.Equal(0, report.GetProperty("successfulDonationsCount").GetInt32());
        Assert.Equal(user.Email, report.GetProperty("donorEmail").GetString());
        Assert.EndsWith("-" + user.Id.ToString()[..8].ToUpperInvariant(), report.GetProperty("certificateCode").GetString());
    }

    [Fact]
    public async Task B09_045_GuestPaymentMatchingEmailDoesNotGrantCredit()
    {
        var user = await Account("Philanthropist");
        await Add(null, 80, email: user.Email);
        Assert.Equal(0m, (await Impact(user)).GetProperty("totalDonatedAmount").GetDecimal());
    }

    [Fact]
    public async Task B09_046_AnonymousPublicGiftStillCreditsOwner()
    {
        var user = await Account("Philanthropist");
        await Add(user.Id, 15, anonymous: true);
        Assert.Equal(15m, (await Impact(user)).GetProperty("totalDonatedAmount").GetDecimal());
    }

    [Fact]
    public async Task B09_047_PendingPaymentExcludedUntilSettlement()
    {
        var user = await Account("Philanthropist");
        await Add(user.Id, 25, "Pending");
        var client = await Login(user);
        Assert.Equal(0, (await Data(client.GetAsync(Url))).GetProperty("successfulDonationsCount").GetInt32());
        var gift = await Store.Donations.SingleAsync(d => d.IdempotencyScope == _key);
        gift.Status = "Successful";
        gift.CompletedAt = DateTime.UtcNow;
        await Store.SaveChangesAsync();
        Assert.Equal(1, (await Data(client.GetAsync(Url))).GetProperty("successfulDonationsCount").GetInt32());
    }

    [Fact]
    public async Task B09_048_ProcessingFeeDoesNotRoundUpImpact()
    {
        var user = await Account("Philanthropist");
        await Add(user.Id, 24.99m, fee: 1m);
        var report = await Impact(user);
        Assert.Equal(9, report.GetProperty("estimatedMealsDelivered").GetInt32());
        Assert.Equal(0, report.GetProperty("estimatedChildrenSupported").GetInt32());
    }

    [Fact]
    public async Task B09_049_FractionalAmountsAggregateBeforeRounding()
    {
        var user = await Account("Philanthropist");
        await Add(user.Id, 11.25m);
        await Add(user.Id, 13.75m);
        var report = await Impact(user);
        Assert.Equal(10, report.GetProperty("estimatedMealsDelivered").GetInt32());
        Assert.Equal(1, report.GetProperty("estimatedChildrenSupported").GetInt32());
    }

    [Fact]
    public async Task B09_050_HistoricalGivingIndependentOfCurrentSponsorship()
    {
        var user = await Account("Philanthropist");
        await Add(user.Id, 40, creator: user.Id, lifecycle: "ARCHIVED");
        await Add(null, 10, creator: user.Id, lifecycle: "PAUSED");
        await Add(null, 10, creator: user.Id, lifecycle: "COMPLETED");
        var report = await Impact(user);
        Assert.Equal(40m, report.GetProperty("totalDonatedAmount").GetDecimal());
        Assert.Equal(2, report.GetProperty("sponsoredCampaignsCount").GetInt32());
    }
}
