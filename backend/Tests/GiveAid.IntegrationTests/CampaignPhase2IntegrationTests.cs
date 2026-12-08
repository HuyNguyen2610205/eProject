using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using Donation.Api.Data;
using GiveAid.IntegrationTests.Fixtures;
using Identity.Api.Data.Entities;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace GiveAid.IntegrationTests;

[Collection("GiveAidIntegration")]
public class CampaignPhase2IntegrationTests(GiveAidPlatformFixture fixture)
{
    private async Task<string> CreateUserAndLoginAsync(HttpClient gatewayClient, string role)
    {
        var email = $"bw2-{role.ToLowerInvariant()}-{Guid.NewGuid():N}@example.com";
        const string password = "StrongPass#2026";

        await using (var scope = fixture.IdentityFactory.Services.CreateAsyncScope())
        {
            var userManager = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
            var user = new ApplicationUser
            {
                Id = Guid.NewGuid(),
                UserName = email,
                Email = email,
                FullName = $"Test {role}",
                EmailConfirmed = true,
                IsActive = true
            };
            Assert.True((await userManager.CreateAsync(user, password)).Succeeded);
            Assert.True((await userManager.AddToRoleAsync(user, role)).Succeeded);
        }

        var loginRes = await gatewayClient.PostAsJsonAsync("/api/auth/login", new { email, password });
        loginRes.EnsureSuccessStatusCode();
        return JsonDocument.Parse(await loginRes.Content.ReadAsStringAsync())
            .RootElement.GetProperty("data").GetProperty("accessToken").GetString()!;
    }

    [Fact]
    public async Task CampaignDraftAndArchive_EndToEnd_ViaGateway()
    {
        var gatewayClient = fixture.CreateGatewayClient();
        var adminJwt = await CreateUserAndLoginAsync(gatewayClient, "Admin");
        var userJwt = await CreateUserAndLoginAsync(gatewayClient, "User");

        var slug = $"phase2-draft-{Guid.NewGuid():N}";
        var startDate = DateTime.UtcNow.AddDays(-1);
        var endDate = DateTime.UtcNow.AddDays(30);

        // 1. Admin creates a Draft campaign
        using var draftReq = new HttpRequestMessage(HttpMethod.Post, "/api/donations/campaigns")
        {
            Content = JsonContent.Create(new
            {
                name = "Phase 2 Draft Campaign",
                slug,
                description = "Draft campaign awaiting publish",
                imageUrl = "https://example.org/clean-water.jpg",
                fundingGoal = 45000m,
                startDate,
                endDate,
                saveAsDraft = true,
                isActive = true,
                displayOrder = 50
            })
        };
        draftReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", adminJwt);
        var draftRes = await gatewayClient.SendAsync(draftReq);
        Assert.Equal(HttpStatusCode.Created, draftRes.StatusCode);

        var draftData = JsonDocument.Parse(await draftRes.Content.ReadAsStringAsync()).RootElement.GetProperty("data");
        var causeId = draftData.GetProperty("id").GetInt32();
        Assert.Equal("Draft", draftData.GetProperty("approvalStatus").GetString());
        Assert.False(draftData.GetProperty("isActive").GetBoolean());

        // Hidden from public list, visible on admin detail
        var pubListJson = JsonDocument.Parse(await (await gatewayClient.GetAsync("/api/donations/campaigns")).Content.ReadAsStringAsync());
        Assert.DoesNotContain(pubListJson.RootElement.GetProperty("data").EnumerateArray(),
            c => c.GetProperty("id").GetInt32() == causeId);
        Assert.Equal(HttpStatusCode.NotFound, (await gatewayClient.GetAsync($"/api/donations/campaigns/{causeId}")).StatusCode);

        using var adminDetailReq = new HttpRequestMessage(HttpMethod.Get, $"/api/donations/campaigns/admin/{causeId}");
        adminDetailReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", adminJwt);
        var adminDetailRes = await gatewayClient.SendAsync(adminDetailReq);
        Assert.Equal(HttpStatusCode.OK, adminDetailRes.StatusCode);

        // 2. Admin publishes via PUT
        using var publishReq = new HttpRequestMessage(HttpMethod.Put, $"/api/donations/campaigns/{causeId}")
        {
            Content = JsonContent.Create(new
            {
                name = "Phase 2 Published Campaign",
                slug,
                description = "Published from draft",
                imageUrl = "https://example.org/clean-water.jpg",
                fundingGoal = 45000m,
                startDate,
                endDate,
                saveAsDraft = false,
                isActive = true,
                displayOrder = 50
            })
        };
        publishReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", adminJwt);
        var publishRes = await gatewayClient.SendAsync(publishReq);
        Assert.Equal(HttpStatusCode.OK, publishRes.StatusCode);

        var pubDetailRes = await gatewayClient.GetAsync($"/api/donations/campaigns/{causeId}");
        Assert.Equal(HttpStatusCode.OK, pubDetailRes.StatusCode);
        var pubDetailData = JsonDocument.Parse(await pubDetailRes.Content.ReadAsStringAsync()).RootElement.GetProperty("data");
        Assert.Equal(45000m, pubDetailData.GetProperty("fundingGoal").GetDecimal());
        Assert.Equal("Approved", pubDetailData.GetProperty("approvalStatus").GetString());

        // 3. User donates $20
        using var donateOkReq = new HttpRequestMessage(HttpMethod.Post, "/api/donations")
        {
            Content = JsonContent.Create(new
            {
                causeId,
                donorName = "Phase 2 Donor",
                donorEmail = "phase2-donor@example.com",
                amount = 20m,
                cardHolderName = "PHASE TWO DONOR",
                cardNumber = "4242424242424242",
                expiryDate = "12/29",
                cvv = "123"
            })
        };
        donateOkReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", userJwt);
        var donateOkRes = await gatewayClient.SendAsync(donateOkReq);
        Assert.Equal(HttpStatusCode.OK, donateOkRes.StatusCode);

        // 4. Non-Admin cannot archive (403); Admin archives (200)
        using var userArchiveReq = new HttpRequestMessage(HttpMethod.Patch, $"/api/donations/campaigns/{causeId}/archive");
        userArchiveReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", userJwt);
        Assert.Equal(HttpStatusCode.Forbidden, (await gatewayClient.SendAsync(userArchiveReq)).StatusCode);

        using var adminArchiveReq = new HttpRequestMessage(HttpMethod.Patch, $"/api/donations/campaigns/{causeId}/archive");
        adminArchiveReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", adminJwt);
        var archiveRes = await gatewayClient.SendAsync(adminArchiveReq);
        Assert.Equal(HttpStatusCode.OK, archiveRes.StatusCode);

        // Disappears from public list & detail
        var pubListAfter = JsonDocument.Parse(await (await gatewayClient.GetAsync("/api/donations/campaigns")).Content.ReadAsStringAsync());
        Assert.DoesNotContain(pubListAfter.RootElement.GetProperty("data").EnumerateArray(),
            c => c.GetProperty("id").GetInt32() == causeId);
        Assert.Equal(HttpStatusCode.NotFound, (await gatewayClient.GetAsync($"/api/donations/campaigns/{causeId}")).StatusCode);

        // Subsequent donation rejected (400)
        using var donateAfterReq = new HttpRequestMessage(HttpMethod.Post, "/api/donations")
        {
            Content = JsonContent.Create(new
            {
                causeId,
                donorName = "Late Donor",
                donorEmail = "late@example.com",
                amount = 15m,
                cardHolderName = "LATE DONOR",
                cardNumber = "4242424242424242",
                expiryDate = "12/29",
                cvv = "123"
            })
        };
        donateAfterReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", userJwt);
        var donateAfterRes = await gatewayClient.SendAsync(donateAfterReq);
        Assert.Equal(HttpStatusCode.BadRequest, donateAfterRes.StatusCode);

        // Existing donation row preserved in DB
        await using var scope = fixture.DonationFactory.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<DonationDbContext>();
        var donationsForCause = await db.Donations.Where(d => d.CauseId == causeId).ToListAsync();
        Assert.Single(donationsForCause);
        Assert.Equal(20m, donationsForCause[0].Amount);
    }
}
