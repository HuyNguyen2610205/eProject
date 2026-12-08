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
public class QueryPhase4IntegrationTests(GiveAidPlatformFixture fixture)
{
    private async Task<(string Token, string Email)> CreateUserAndLoginAsync(HttpClient client, string role)
    {
        var email = $"q4-{role.ToLowerInvariant()}-{Guid.NewGuid():N}@example.com";
        const string password = "StrongPass#2026";

        await using (var scope = fixture.IdentityFactory.Services.CreateAsyncScope())
        {
            var userManager = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
            var user = new ApplicationUser
            {
                Id = Guid.NewGuid(),
                UserName = email,
                Email = email,
                FullName = $"Query {role}",
                EmailConfirmed = true,
                IsActive = true
            };
            Assert.True((await userManager.CreateAsync(user, password)).Succeeded);
            Assert.True((await userManager.AddToRoleAsync(user, role)).Succeeded);
        }

        var loginRes = await client.PostAsJsonAsync("/api/auth/login", new { email, password });
        loginRes.EnsureSuccessStatusCode();
        var token = JsonDocument.Parse(await loginRes.Content.ReadAsStringAsync())
            .RootElement.GetProperty("data").GetProperty("accessToken").GetString()!;
        return (token, email);
    }

    [Fact]
    public async Task QueryLifecycle_AuthOwnerAdmin_ResolvedAtSync_And_Email_EndToEnd()
    {
        await fixture.ClearMailpitAsync();

        var client = fixture.CreateGatewayClient();
        var (adminJwt, _) = await CreateUserAndLoginAsync(client, "Admin");
        var (ownerJwt, ownerEmail) = await CreateUserAndLoginAsync(client, "User");
        var (otherJwt, _) = await CreateUserAndLoginAsync(client, "User");

        // 1. Owner submits query (via Gateway)
        using var submitReq = new HttpRequestMessage(HttpMethod.Post, "/api/content/queries")
        {
            Content = JsonContent.Create(new
            {
                fullName = "Owner User",
                email = ownerEmail,
                subject = "Donation tax receipt",
                message = "Please send my receipt."
            })
        };
        submitReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", ownerJwt);
        var submitRes = await client.SendAsync(submitReq);
        submitRes.EnsureSuccessStatusCode();
        var submitted = JsonDocument.Parse(await submitRes.Content.ReadAsStringAsync()).RootElement.GetProperty("data");
        var queryId = submitted.GetProperty("id").GetInt32();
        Assert.Equal("Open", submitted.GetProperty("status").GetString());
        Assert.Equal(JsonValueKind.Null, submitted.GetProperty("resolvedAt").ValueKind);

        // 2. Authorization checks: Anonymous (401), Non-owner (403), Owner (200)
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync($"/api/content/queries/{queryId}")).StatusCode);

        using var otherGetReq = new HttpRequestMessage(HttpMethod.Get, $"/api/content/queries/{queryId}");
        otherGetReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", otherJwt);
        Assert.Equal(HttpStatusCode.Forbidden, (await client.SendAsync(otherGetReq)).StatusCode);

        using var ownerGetReq = new HttpRequestMessage(HttpMethod.Get, $"/api/content/queries/{queryId}");
        ownerGetReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", ownerJwt);
        Assert.Equal(HttpStatusCode.OK, (await client.SendAsync(ownerGetReq)).StatusCode);

        // Non-admin blocked from admin endpoints
        using var nonAdminListReq = new HttpRequestMessage(HttpMethod.Get, "/api/content/queries/admin/all");
        nonAdminListReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", ownerJwt);
        Assert.Equal(HttpStatusCode.Forbidden, (await client.SendAsync(nonAdminListReq)).StatusCode);

        // 3. Admin replies and marks Resolved -> ResolvedAt set + email delivered to Mailpit
        using var resolveReq = new HttpRequestMessage(HttpMethod.Post, $"/api/content/queries/{queryId}/reply")
        {
            Content = JsonContent.Create(new
            {
                replyMessage = "We have emailed your official tax receipt.",
                markAsResolved = true
            })
        };
        resolveReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", adminJwt);
        var resolveRes = await client.SendAsync(resolveReq);
        resolveRes.EnsureSuccessStatusCode();
        var resolvedData = JsonDocument.Parse(await resolveRes.Content.ReadAsStringAsync()).RootElement.GetProperty("data");
        Assert.Equal("Resolved", resolvedData.GetProperty("status").GetString());
        Assert.NotEqual(JsonValueKind.Null, resolvedData.GetProperty("resolvedAt").ValueKind);

        var mail = await fixture.WaitForMailpitMessagesAsync(
            m => m.To.Any(t => string.Equals(t.Address, ownerEmail, StringComparison.OrdinalIgnoreCase)),
            TimeSpan.FromSeconds(30));
        Assert.Contains(mail.Messages, m => m.To.Any(t => string.Equals(t.Address, ownerEmail, StringComparison.OrdinalIgnoreCase)));

        // 4. Admin reopens query -> Status = InProgress, ResolvedAt = null, StatusHistories recorded
        using var reopenReq = new HttpRequestMessage(HttpMethod.Put, $"/api/content/queries/{queryId}/reopen")
        {
            Content = JsonContent.Create(new { reason = "Need additional verification" })
        };
        reopenReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", adminJwt);
        var reopenRes = await client.SendAsync(reopenReq);
        reopenRes.EnsureSuccessStatusCode();
        var reopenedData = JsonDocument.Parse(await reopenRes.Content.ReadAsStringAsync()).RootElement.GetProperty("data");
        Assert.Equal("InProgress", reopenedData.GetProperty("status").GetString());
        Assert.Equal(JsonValueKind.Null, reopenedData.GetProperty("resolvedAt").ValueKind);
        Assert.Contains(reopenedData.GetProperty("statusHistories").EnumerateArray(),
            h => h.GetProperty("fromStatus").GetString() == "Resolved"
                 && h.GetProperty("toStatus").GetString() == "InProgress");

        // 5. Owner views my-queries -> sees InProgress & null resolvedAt
        using var myQueriesReq = new HttpRequestMessage(HttpMethod.Get, "/api/content/queries/my-queries");
        myQueriesReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", ownerJwt);
        var myQueriesRes = await client.SendAsync(myQueriesReq);
        myQueriesRes.EnsureSuccessStatusCode();
        var myQuery = JsonDocument.Parse(await myQueriesRes.Content.ReadAsStringAsync())
            .RootElement.GetProperty("data").EnumerateArray()
            .First(q => q.GetProperty("id").GetInt32() == queryId);
        Assert.Equal("InProgress", myQuery.GetProperty("status").GetString());
        Assert.Equal(JsonValueKind.Null, myQuery.GetProperty("resolvedAt").ValueKind);
    }

    [Fact]
    public async Task PublicQuerySubmit_EnforcesRateLimit()
    {
        await using var limitedGateway = fixture.CreateIsolatedGatewayFactory(new Dictionary<string, string?>
        {
            ["RateLimiting:QuerySubmitPermitLimit"] = "2",
            ["RateLimiting:QuerySubmitWindowMinutes"] = "1"
        });
        var client = limitedGateway.CreateClient();

        var payload = new
        {
            fullName = "Rate Tester",
            email = "ratetest@example.com",
            subject = "Rate limit check",
            message = "Testing public query rate limit."
        };

        var r1 = await client.PostAsJsonAsync("/api/content/queries", payload);
        var r2 = await client.PostAsJsonAsync("/api/content/queries", payload);
        var r3 = await client.PostAsJsonAsync("/api/content/queries", payload);

        Assert.NotEqual(HttpStatusCode.TooManyRequests, r1.StatusCode);
        Assert.NotEqual(HttpStatusCode.TooManyRequests, r2.StatusCode);
        Assert.Equal(HttpStatusCode.TooManyRequests, r3.StatusCode);
    }
}
