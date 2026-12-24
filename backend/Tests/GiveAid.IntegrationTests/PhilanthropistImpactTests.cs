using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using Donation.Api.Controllers;
using GiveAid.IntegrationTests.Fixtures;
using GiveAid.Shared;
using Identity.Api.Data;
using Identity.Api.Data.Entities;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.DependencyInjection;

namespace GiveAid.IntegrationTests;

[Collection("GiveAidIntegration")]
public class PhilanthropistImpactTests(GiveAidPlatformFixture fixture)
{
    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public async Task ImpactSummaryUsesOnlyTheLatestApprovedReview(bool hasApproval)
    {
        var email = $"partner-{Guid.NewGuid():N}@example.com";
        const string password = "StrongPass#2026";
        var approval = new DateTime(2024, 12, 4, 8, 15, 30, DateTimeKind.Utc);
        await using var scope = fixture.IdentityFactory.Services.CreateAsyncScope();
        var users = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
        var user = new ApplicationUser
        {
            Id = Guid.NewGuid(), Email = email, UserName = email, FullName = "Test partner",
            EmailConfirmed = true, IsActive = true
        };
        Assert.True((await users.CreateAsync(user, password)).Succeeded);
        Assert.True((await users.AddToRoleAsync(user, "Philanthropist")).Succeeded);
        var db = scope.ServiceProvider.GetRequiredService<AppIdentityDbContext>();
        void AddReview(string status, DateTime date) => db.PhilanthropistRequests.Add(new()
        {
            UserId = user.Id, Status = status, Bio = "Test partner", ReviewedAt = date
        });
        if (hasApproval)
        {
            AddReview("Approved", approval.AddYears(-1));
            AddReview("Approved", approval);
        }
        AddReview("Rejected", approval.AddDays(1));
        await db.SaveChangesAsync();

        await using var donationScope = fixture.DonationFactory.Services.CreateAsyncScope();
        var donations = donationScope.ServiceProvider.GetRequiredService<Donation.Api.Data.DonationDbContext>();
        var cause = donations.Causes.First();
        foreach (var (status, archived) in new[]
        {
            ("Approved", false), ("PendingApproval", false), ("Rejected", false),
            ("Draft", false), ("Approved", true)
        })
        {
            donations.Causes.Add(new()
            {
                Name = $"Partner campaign {status}", Slug = $"partner-{Guid.NewGuid():N}",
                CreatorUserId = user.Id, ApprovalStatus = status, IsArchived = archived,
                IsActive = false
            });
        }
        foreach (var (amount, status) in new[] { (50m, "Successful"), (25m, "Completed"), (100m, "Failed") })
            donations.Donations.Add(new() { UserId = user.Id, CauseId = cause.Id, Amount = amount,
                Status = status, DonorName = "Test partner", DonorEmail = email, TransactionCode = Guid.NewGuid().ToString("N") });
        await donations.SaveChangesAsync();
        using var client = fixture.CreateGatewayClient();
        using var login = await client.PostAsJsonAsync("/api/auth/login", new { email, password });
        login.EnsureSuccessStatusCode();
        var token = (await login.Content.ReadFromJsonAsync<JsonElement>())
            .GetProperty("data").GetProperty("accessToken").GetString();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
        var result = await client.GetFromJsonAsync<ApiResponse<PhilanthropistImpactSummaryResponse>>(
            "/api/donations/philanthropist/impact-summary");
        var summary = Assert.IsType<PhilanthropistImpactSummaryResponse>(result?.Data);
        Assert.Equal(75m, summary.TotalDonatedAmount);
        Assert.Equal(1, summary.SponsoredCampaignsCount);
        Assert.Equal(2, summary.SuccessfulDonationsCount);
        Assert.Equal(30, summary.EstimatedMealsDelivered);
        Assert.Equal(3, summary.EstimatedChildrenSupported);
        if (hasApproval)
        {
            Assert.Equal(approval, summary.VerifiedAt);
            Assert.Equal(DateTimeKind.Utc, summary.VerifiedAt?.Kind);
            Assert.StartsWith("RT-PLT-2024-", summary.CertificateCode);
        }
        else
        {
            Assert.Null(summary.VerifiedAt);
        }
    }
}
