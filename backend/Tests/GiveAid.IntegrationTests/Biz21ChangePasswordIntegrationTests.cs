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
public class Biz21ChangePasswordIntegrationTests(GiveAidPlatformFixture fixture)
{
    private static string ExtractCookieHeader(IEnumerable<string> setCookies, string cookieName)
    {
        var raw = setCookies.First(c => c.StartsWith($"{cookieName}=", StringComparison.Ordinal));
        return raw.Split(';', 2)[0];
    }

    [Fact]
    public async Task ChangePassword_RevokesAllDeviceRefreshTokens_ClearsCookies_AndRequiresReLogin()
    {
        var client = fixture.CreateGatewayClient();
        var email = $"biz21-{Guid.NewGuid():N}@example.com";
        const string oldPassword = "OldStrongPass#2026";
        const string newPassword = "NewStrongPass#2026!";

        await using (var scope = fixture.IdentityFactory.Services.CreateAsyncScope())
        {
            var userManager = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
            var user = new ApplicationUser
            {
                Id = Guid.NewGuid(),
                UserName = email,
                Email = email,
                FullName = "Biz21 Tester",
                EmailConfirmed = true,
                IsActive = true
            };
            Assert.True((await userManager.CreateAsync(user, oldPassword)).Succeeded);
            Assert.True((await userManager.AddToRoleAsync(user, "User")).Succeeded);
        }

        // Login on Device 1 and Device 2
        var login1Res = await client.PostAsJsonAsync("/api/auth/login", new { email, password = oldPassword });
        login1Res.EnsureSuccessStatusCode();
        var setCookies1 = login1Res.Headers.GetValues("Set-Cookie").ToList();
        var refreshCookie1 = ExtractCookieHeader(setCookies1, "giveaid_refresh_token");
        var csrfCookie1 = ExtractCookieHeader(setCookies1, "giveaid_csrf");
        var data1 = (await login1Res.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("data");
        var accessToken1 = data1.GetProperty("accessToken").GetString()!;
        var csrfToken1 = data1.GetProperty("csrfToken").GetString()!;

        var login2Res = await client.PostAsJsonAsync("/api/auth/login", new { email, password = oldPassword });
        login2Res.EnsureSuccessStatusCode();
        var setCookies2 = login2Res.Headers.GetValues("Set-Cookie").ToList();
        var refreshCookie2 = ExtractCookieHeader(setCookies2, "giveaid_refresh_token");
        var csrfCookie2 = ExtractCookieHeader(setCookies2, "giveaid_csrf");
        var data2 = (await login2Res.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("data");
        var csrfToken2 = data2.GetProperty("csrfToken").GetString()!;

        // Device 1 changes password
        using var changeReq = new HttpRequestMessage(HttpMethod.Post, "/api/auth/change-password")
        {
            Content = JsonContent.Create(new
            {
                currentPassword = oldPassword,
                newPassword,
                confirmNewPassword = newPassword
            })
        };
        changeReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", accessToken1);
        var changeRes = await client.SendAsync(changeReq);
        Assert.Equal(HttpStatusCode.OK, changeRes.StatusCode);

        // Response clears HttpOnly refresh cookie
        Assert.True(changeRes.Headers.TryGetValues("Set-Cookie", out var clearedCookies));
        Assert.Contains(clearedCookies!, c =>
            c.Contains("giveaid_refresh_token=", StringComparison.Ordinal) &&
            c.Contains("expires=Thu, 01 Jan 1970", StringComparison.OrdinalIgnoreCase));

        // Device 1 & Device 2 refresh tokens are both revoked and cannot be reused
        foreach (var (refreshCookie, csrfCookie, csrfToken) in new[]
        {
            (refreshCookie1, csrfCookie1, csrfToken1),
            (refreshCookie2, csrfCookie2, csrfToken2)
        })
        {
            using var refreshReq = new HttpRequestMessage(HttpMethod.Post, "/api/auth/refresh-token")
            {
                Content = JsonContent.Create(new { })
            };
            refreshReq.Headers.Add("Cookie", $"{refreshCookie}; {csrfCookie}");
            refreshReq.Headers.Add("X-CSRF-Token", csrfToken);
            refreshReq.Headers.Add("Origin", "http://localhost:5173");
            var refreshRes = await client.SendAsync(refreshReq);
            Assert.NotEqual(HttpStatusCode.OK, refreshRes.StatusCode);
        }

        // Old password fails; new password succeeds
        var oldLoginRes = await client.PostAsJsonAsync("/api/auth/login", new { email, password = oldPassword });
        Assert.Equal(HttpStatusCode.BadRequest, oldLoginRes.StatusCode);

        var newLoginRes = await client.PostAsJsonAsync("/api/auth/login", new { email, password = newPassword });
        Assert.Equal(HttpStatusCode.OK, newLoginRes.StatusCode);
    }
}
