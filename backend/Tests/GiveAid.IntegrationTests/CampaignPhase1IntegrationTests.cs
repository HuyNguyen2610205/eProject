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
public class CampaignPhase1IntegrationTests(GiveAidPlatformFixture fixture)
{
    private async Task<string> CreateUserAndLoginAsync(HttpClient gatewayClient, string role)
    {
        var email = $"bw-{role.ToLowerInvariant()}-{Guid.NewGuid():N}@example.com";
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
    public async Task CampaignVisibility_ApprovalAndDeactivation_EnforcedEndToEndViaGateway()
    {
        var gatewayClient = fixture.CreateGatewayClient();
        var adminJwt = await CreateUserAndLoginAsync(gatewayClient, "Admin");
        var philJwt = await CreateUserAndLoginAsync(gatewayClient, "Philanthropist");
        var userJwt = await CreateUserAndLoginAsync(gatewayClient, "User");

        // 1. Philanthropist đề xuất chiến dịch (kể cả cố gửi isActive=true) -> buộc PendingApproval & IsActive=false
        var pendingSlug = $"pending-camp-{Guid.NewGuid():N}";
        using var createReq = new HttpRequestMessage(HttpMethod.Post, "/api/donations/campaigns")
        {
            Content = JsonContent.Create(new
            {
                name = "Pending Relief Campaign",
                slug = pendingSlug,
                description = "Awaiting admin approval",
                isActive = true,
                displayOrder = 99
            })
        };
        createReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", philJwt);
        var createRes = await gatewayClient.SendAsync(createReq);
        Assert.Equal(HttpStatusCode.Created, createRes.StatusCode);

        var createdData = JsonDocument.Parse(await createRes.Content.ReadAsStringAsync()).RootElement.GetProperty("data");
        var causeId = createdData.GetProperty("id").GetInt32();
        Assert.Equal("PendingApproval", createdData.GetProperty("approvalStatus").GetString());
        Assert.False(createdData.GetProperty("isActive").GetBoolean());

        // 2. Public list không có campaign PendingApproval; public detail trả 404
        var pubListJson = JsonDocument.Parse(await (await gatewayClient.GetAsync("/api/donations/campaigns")).Content.ReadAsStringAsync());
        Assert.DoesNotContain(pubListJson.RootElement.GetProperty("data").EnumerateArray(),
            c => c.GetProperty("id").GetInt32() == causeId);
        Assert.Equal(HttpStatusCode.NotFound, (await gatewayClient.GetAsync($"/api/donations/campaigns/{causeId}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await gatewayClient.GetAsync($"/api/donations/campaigns/{pendingSlug}")).StatusCode);

        // 3. includeInactive=true bị chặn với Anonymous (401) và non-Admin (403)
        Assert.Equal(HttpStatusCode.Unauthorized, (await gatewayClient.GetAsync("/api/donations/campaigns?includeInactive=true")).StatusCode);
        using var nonAdminIncReq = new HttpRequestMessage(HttpMethod.Get, "/api/donations/campaigns?includeInactive=true");
        nonAdminIncReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", userJwt);
        Assert.Equal(HttpStatusCode.Forbidden, (await gatewayClient.SendAsync(nonAdminIncReq)).StatusCode);

        // 4. Donate vào campaign PendingApproval bị từ chối (400 BadRequest)
        using var donatePendingReq = new HttpRequestMessage(HttpMethod.Post, "/api/donations")
        {
            Content = JsonContent.Create(new
            {
                causeId,
                donorName = "Blocked Donor",
                donorEmail = "blocked@example.com",
                amount = 20m,
                cardHolderName = "BLOCKED DONOR",
                cardNumber = "4242424242424242",
                expiryDate = "12/29",
                cvv = "123"
            })
        };
        donatePendingReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", userJwt);
        Assert.Equal(HttpStatusCode.BadRequest, (await gatewayClient.SendAsync(donatePendingReq)).StatusCode);

        // 5. Admin xem được includeInactive và admin/{id}, nhưng ToggleStatus không thể active campaign chưa Approved
        using var adminIncReq = new HttpRequestMessage(HttpMethod.Get, "/api/donations/campaigns?includeInactive=true");
        adminIncReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", adminJwt);
        var adminIncRes = await gatewayClient.SendAsync(adminIncReq);
        Assert.Equal(HttpStatusCode.OK, adminIncRes.StatusCode);
        var adminIncJson = JsonDocument.Parse(await adminIncRes.Content.ReadAsStringAsync());
        Assert.Contains(adminIncJson.RootElement.GetProperty("data").EnumerateArray(),
            c => c.GetProperty("id").GetInt32() == causeId);

        using var togglePendingReq = new HttpRequestMessage(HttpMethod.Patch, $"/api/donations/campaigns/{causeId}/toggle-status");
        togglePendingReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", adminJwt);
        Assert.Equal(HttpStatusCode.BadRequest, (await gatewayClient.SendAsync(togglePendingReq)).StatusCode);

        // 6. Admin Approve -> public thấy và Donate thành công
        using var approveReq = new HttpRequestMessage(HttpMethod.Put, $"/api/donations/campaigns/{causeId}/approve");
        approveReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", adminJwt);
        Assert.Equal(HttpStatusCode.OK, (await gatewayClient.SendAsync(approveReq)).StatusCode);

        Assert.Equal(HttpStatusCode.OK, (await gatewayClient.GetAsync($"/api/donations/campaigns/{pendingSlug}")).StatusCode);

        using var donateOkReq = new HttpRequestMessage(HttpMethod.Post, "/api/donations")
        {
            Content = JsonContent.Create(new
            {
                causeId,
                donorName = "Valid Donor",
                donorEmail = "valid@example.com",
                amount = 25m,
                cardHolderName = "VALID DONOR",
                cardNumber = "4242424242424242",
                expiryDate = "12/29",
                cvv = "123"
            })
        };
        donateOkReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", userJwt);
        Assert.Equal(HttpStatusCode.OK, (await gatewayClient.SendAsync(donateOkReq)).StatusCode);

        // 7. Admin Deactivate -> public detail trả 404 và Donate bị chặn
        using var deactivateReq = new HttpRequestMessage(HttpMethod.Patch, $"/api/donations/campaigns/{causeId}/toggle-status");
        deactivateReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", adminJwt);
        Assert.Equal(HttpStatusCode.OK, (await gatewayClient.SendAsync(deactivateReq)).StatusCode);

        Assert.Equal(HttpStatusCode.NotFound, (await gatewayClient.GetAsync($"/api/donations/campaigns/{causeId}")).StatusCode);

        using var donateAfterDeactivateReq = new HttpRequestMessage(HttpMethod.Post, "/api/donations")
        {
            Content = JsonContent.Create(new
            {
                causeId,
                donorName = "Blocked After Deactivate",
                donorEmail = "blocked2@example.com",
                amount = 25m,
                cardHolderName = "BLOCKED",
                cardNumber = "4242424242424242",
                expiryDate = "12/29",
                cvv = "123"
            })
        };
        donateAfterDeactivateReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", userJwt);
        Assert.Equal(HttpStatusCode.BadRequest, (await gatewayClient.SendAsync(donateAfterDeactivateReq)).StatusCode);
    }
}
