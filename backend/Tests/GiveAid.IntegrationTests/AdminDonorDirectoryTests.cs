using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using Donation.Api.Data;
using Donation.Api.Data.Entities;
using Donation.Api.DTOs.Requests;
using Donation.Api.DTOs.Responses;
using Donation.Api.Services.Implementations;
using GiveAid.IntegrationTests.Fixtures;
using GiveAid.Shared;
using Identity.Api.Data.Entities;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace GiveAid.IntegrationTests;

[Collection("GiveAidIntegration")]
public class AdminDonorDirectoryTests(GiveAidPlatformFixture fixture)
{
    [Fact]
    public async Task DirectoryAndHistoryUseAllSuccessfulGiftsAndRequireAdmin()
    {
        var key = Guid.NewGuid().ToString("N");
        var now = new DateTime(2026, 12, 8, 12, 0, 0, DateTimeKind.Utc);
        var donor = $"donor-{key}@example.com";
        var adminEmail = $"admin-{key}@example.com";
        var outsiderEmail = $"user-{key}@example.com";
        const string password = "StrongPass#2026";
        await using var identity = fixture.IdentityFactory.Services.CreateAsyncScope();
        var users = identity.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
        foreach (var (email, role) in new[] { (adminEmail, "Admin"), (outsiderEmail, "User") })
        {
            var account = new ApplicationUser { UserName = email, Email = email, FullName = role, EmailConfirmed = true, IsActive = true };
            Assert.True((await users.CreateAsync(account, password)).Succeeded);
            Assert.True((await users.AddToRoleAsync(account, role)).Succeeded);
        }

        await using var scope = fixture.DonationFactory.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<DonationDbContext>();
        var causeId = await db.Causes.Select(cause => cause.Id).FirstAsync();
        Donation.Api.Data.Entities.Donation Gift(string email, DateTime date, decimal amount, string status = "Successful", string frequency = "OneTime") => new()
        {
            DonorEmail = email, DonorName = "Nhà hảo tâm", TransactionCode = Guid.NewGuid().ToString("N"),
            CauseId = causeId, CreatedAt = date, Amount = amount, TotalCharged = amount, Status = status, Frequency = frequency
        };

        var monthlyGift = Gift(donor, now.AddDays(-30), 100.50m, frequency: "MonthlyPledge");
        db.Donations.Add(monthlyGift);
        db.Donations.AddRange(Enumerable.Range(1, 16).Select(day => Gift(donor.ToUpperInvariant(), now.AddDays(-30 - day), 15m)));
        db.Donations.AddRange(
            Gift(donor, now, 300m, "Failed"),
            Gift($"edge90-{key}@example.com", now.AddDays(-90), 23m),
            Gift($"outside90-{key}@example.com", now.AddDays(-90).AddSeconds(-1), 22m),
            Gift($"outside30-{key}@example.com", now.AddDays(-30).AddSeconds(-1), 21m));
        await db.SaveChangesAsync();

        using var admin = fixture.CreateGatewayClient();
        using var regularUser = fixture.CreateGatewayClient();
        async Task Authenticate(HttpClient client, string email)
        {
            var response = await client.PostAsJsonAsync("/api/auth/login", new { email, password });
            response.EnsureSuccessStatusCode();
            using var payload = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer",
                payload.RootElement.GetProperty("data").GetProperty("accessToken").GetString());
        }
        await Authenticate(admin, adminEmail);
        await Authenticate(regularUser, outsiderEmail);

        var url = $"/api/donations/admin/donors?search={key}&pageSize=2";
        var historyUrl = $"/api/donations/admin/donors/{monthlyGift.Id}/gifts";
        Assert.Equal(HttpStatusCode.Forbidden, (await regularUser.GetAsync(url)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await regularUser.GetAsync(historyUrl)).StatusCode);

        var directory = (await admin.GetFromJsonAsync<ApiResponse<PagedResult<DonorSummaryResponse>>>(url))!.Data!;
        Assert.Equal(4, directory.TotalCount);
        Assert.Equal(2, directory.Items.Count);
        var first = directory.Items[0];
        Assert.Equal(monthlyGift.Id, first.Id);
        Assert.Equal(340.50m, first.TotalDonated);
        Assert.Equal(17, first.GiftCount);
        Assert.Equal(20.03m, first.AverageGift);
        Assert.Equal(100.50m, first.LastGiftAmount);
        Assert.Equal("Mixed", first.Frequency);
        Assert.Equal("Bronze", first.Tier);
        Assert.Equal(now.AddDays(-30), first.LastGiftAt);
        var secondDirectoryPage = (await admin.GetFromJsonAsync<ApiResponse<PagedResult<DonorSummaryResponse>>>(url + "&page=2"))!.Data!;
        Assert.Equal(2, secondDirectoryPage.Items.Count);
        Assert.DoesNotContain(secondDirectoryPage.Items, row => row.Id == first.Id);

        var firstHistory = (await admin.GetFromJsonAsync<ApiResponse<PagedResult<DonorGiftResponse>>>(historyUrl))!.Data!;
        var lastHistory = (await admin.GetFromJsonAsync<ApiResponse<PagedResult<DonorGiftResponse>>>(historyUrl + "?page=2"))!.Data!;
        Assert.Equal(15, firstHistory.Items.Count);
        Assert.Equal(2, lastHistory.Items.Count);
        Assert.Equal("MonthlyPledge", firstHistory.Items[0].Frequency);
        Assert.Equal(first.TotalDonated, firstHistory.Items.Concat(lastHistory.Items).Sum(gift => gift.Amount));
        Assert.Equal(first.GiftCount, firstHistory.Items.Concat(lastHistory.Items).Select(gift => gift.Id).Distinct().Count());

        var service = ActivatorUtilities.CreateInstance<DonationService>(scope.ServiceProvider, new FixedClock(now));
        var last30 = await service.GetDonorsAsync(new DonorDirectoryQuery { Days = 30, Search = key }, default);
        Assert.Equal(first.Id, Assert.Single(last30.Items).Id);
        var last90 = await service.GetDonorsAsync(new DonorDirectoryQuery { Days = 90, Search = key }, default);
        Assert.Equal(3, last90.TotalCount);
        Assert.Contains(last90.Items, row => row.Email == $"edge90-{key}@example.com");
        Assert.DoesNotContain(last90.Items, row => row.Email == $"outside90-{key}@example.com");
    }

    [Fact]
    public async Task TrendsSumEverySuccessfulGiftOnItsLocalCalendarDay()
    {
        await using var scope = fixture.DonationFactory.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<DonationDbContext>();
        var causeId = await db.Causes.Select(cause => cause.Id).FirstAsync();
        var utcEvening = new DateTime(2024, 4, 18, 18, 0, 0, DateTimeKind.Utc);
        Donation.Api.Data.Entities.Donation Gift(DateTime created, string status) => new()
        {
            TransactionCode = Guid.NewGuid().ToString("N"), CauseId = causeId,
            DonorName = "Trend test", DonorEmail = "trend@example.com", Amount = 3, Status = status, CreatedAt = created
        };
        db.Donations.AddRange(Enumerable.Range(0, 225).Select(_ => Gift(utcEvening, "Successful")));
        db.Donations.Add(Gift(utcEvening, "Failed"));
        db.Donations.Add(Gift(utcEvening.AddHours(-2), "Completed"));
        await db.SaveChangesAsync();

        var service = scope.ServiceProvider.GetRequiredService<Donation.Api.Services.Interfaces.IDonationService>();
        var totals = await service.GetDailyTotalsAsync("SE Asia Standard Time", utcEvening.Date, default);
        Assert.Equal(675m, totals.Single(row => row.Day == new DateOnly(2024, 4, 19)).Amount);
        Assert.Equal(3m, totals.Single(row => row.Day == new DateOnly(2024, 4, 18)).Amount);
    }

    private sealed class FixedClock(DateTime now) : TimeProvider
    {
        public override DateTimeOffset GetUtcNow() => new(now);
    }
}
