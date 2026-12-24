using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using GiveAid.IntegrationTests.Fixtures;
using Identity.Api.Data.Entities;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.DependencyInjection;
namespace GiveAid.IntegrationTests;
[Collection("GiveAidIntegration")]
public class RoleRegressionTests(GiveAidPlatformFixture fixture)
{
    [Fact]
    public async Task ProfileKeepsAvatarAndReceiptRequiresAdmin()
    {
        await using var scope = fixture.IdentityFactory.Services.CreateAsyncScope();
        var users = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
        var email = $"profile-{Guid.NewGuid():N}@example.com";
        const string password = "StrongPass#2026";
        var user = new ApplicationUser { Email=email, UserName=email, FullName="Original", EmailConfirmed=true,
            IsActive=true, AvatarUrl="https://example.com/avatar.png" };
        Assert.True((await users.CreateAsync(user,password)).Succeeded);
        Assert.True((await users.AddToRoleAsync(user,"User")).Succeeded);
        using var client = fixture.CreateGatewayClient();
        using var login = await client.PostAsJsonAsync("/api/auth/login",new { email,password });
        var token = (await login.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("data").GetProperty("accessToken").GetString();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer",token);
        using var saved = await client.PutAsJsonAsync("/api/auth/profile",new { fullName="Changed" });
        saved.EnsureSuccessStatusCode();
        var body = await saved.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal("https://example.com/avatar.png",body.GetProperty("data").GetProperty("avatarUrl").GetString());
        using var invalid = await client.PutAsJsonAsync("/api/auth/profile",new { fullName="Changed",phoneNumber="1-------" });
        Assert.Equal(HttpStatusCode.BadRequest,invalid.StatusCode);
        using var denied = await client.GetAsync("/api/donations/admin/receipts/"+Guid.NewGuid());
        Assert.Equal(HttpStatusCode.Forbidden,denied.StatusCode);
        await using var fresh = fixture.IdentityFactory.Services.CreateAsyncScope();
        var freshUsers = fresh.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
        var updatedUser = await freshUsers.FindByEmailAsync(email);
        Assert.True((await freshUsers.AddToRoleAsync(updatedUser!,"Admin")).Succeeded);
        using var adminLogin = await client.PostAsJsonAsync("/api/auth/login",new { email,password });
        var adminToken = (await adminLogin.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("data").GetProperty("accessToken").GetString();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer",adminToken);
        await using var giftScope = fixture.DonationFactory.Services.CreateAsyncScope();
        var db = giftScope.ServiceProvider.GetRequiredService<Donation.Api.Data.DonationDbContext>();
        var cause = new Donation.Api.Data.Entities.Cause { Name="Ledger boundary", Slug=Guid.NewGuid().ToString("N") };
        db.Causes.Add(cause);
        await db.SaveChangesAsync();
        var gifts = Enumerable.Range(0,15).Select(i=>new Donation.Api.Data.Entities.Donation {
            CauseId=cause.Id, TransactionCode=Guid.NewGuid().ToString("N"), DonorEmail=email, DonorName="Ledger donor", Amount=3, Status="Failed"
        }).ToList();
        gifts[0].Status = "Successful";
        gifts[1].Status = "Completed";
        gifts[2].Status = "Pending";
        db.Donations.AddRange(gifts);
        await db.SaveChangesAsync();
        var ledger = await client.GetFromJsonAsync<JsonElement>("/api/donations/admin/all?pageSize=15&causeId="+cause.Id);
        Assert.False(ledger.GetProperty("hasNextPage").GetBoolean());
        Assert.Equal(15,ledger.GetProperty("data").GetArrayLength());
        var summary = await client.GetFromJsonAsync<JsonElement>("/api/donations/admin/stats");
        var totals = summary.GetProperty("data").GetProperty("causesStats").EnumerateArray()
            .Single(row => row.GetProperty("causeId").GetInt32() == cause.Id);
        Assert.Equal(2, totals.GetProperty("successfulDonations").GetInt32());
        Assert.Equal(6m, totals.GetProperty("totalAmountRaised").GetDecimal());
        foreach (var status in new[] { "Successful", "Completed" })
        {
            var filtered = await client.GetFromJsonAsync<JsonElement>(
                $"/api/donations/admin/all?status={status}&causeId={cause.Id}");
            var rows = filtered.GetProperty("data").EnumerateArray();
            Assert.Equal(new[] { "Completed", "Successful" }, rows.Select(r => r.GetProperty("status").GetString()).Order());
        }
        foreach (var gift in gifts.Take(2))
        {
            var receipt = await client.GetFromJsonAsync<JsonElement>("/api/donations/admin/receipts/"+gift.Id);
            Assert.Equal(gift.TransactionCode,receipt.GetProperty("data").GetProperty("transactionCode").GetString());
        }
        foreach (var gift in gifts.Skip(2).Take(2))
        {
            using var unavailable = await client.GetAsync("/api/donations/admin/receipts/"+gift.Id);
            Assert.Equal(HttpStatusCode.NotFound, unavailable.StatusCode);
        }
        using var missing = await client.GetAsync("/api/donations/admin/receipts/"+Guid.NewGuid());
        Assert.Equal(HttpStatusCode.NotFound,missing.StatusCode);
        using var clear = await client.PutAsJsonAsync("/api/auth/profile",new { fullName="Changed",avatarUrl=(string?)null });
        clear.EnsureSuccessStatusCode();
        Assert.Equal(JsonValueKind.Null,(await clear.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("data").GetProperty("avatarUrl").ValueKind);
    }
}
