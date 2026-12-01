using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.RegularExpressions;
using GiveAid.IntegrationTests.Fixtures;
using Identity.Api.Data.Entities;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.DependencyInjection;

namespace GiveAid.IntegrationTests;

[Collection("GiveAidIntegration")]
public partial class ApiGatewayYarpSecurityTests(GiveAidPlatformFixture fixture)
{
    [GeneratedRegex(@"verify-email\?userId=([^&""'\s]+)&(?:amp;)?token=([^&""'\s<]+)")]
    private static partial Regex VerifyUrlRegex();

    [Fact]
    public async Task AuthFlow_EnforcesEmailConfirmed_HttpOnlyCookieRefresh_Csrf_AndReuseRevocation()
    {
        await fixture.ClearMailpitAsync();
        var client = fixture.CreateGatewayClient();
        var email = $"auth-{Guid.NewGuid():N}@example.com";
        const string password = "StrongPass#2026";

        // 1. Register -> tài khoản chưa xác thực
        var reg = await client.PostAsJsonAsync("/api/auth/register", new
        {
            fullName = "Gateway Auth User",
            email,
            password,
            confirmPassword = password
        });
        reg.EnsureSuccessStatusCode();

        // 2. Login trước xác thực phải bị chặn (400 BadRequest với EMAIL_NOT_CONFIRMED, không cấp JWT)
        var unverifiedLogin = await client.PostAsJsonAsync("/api/auth/login", new { email, password });
        Assert.Equal(HttpStatusCode.BadRequest, unverifiedLogin.StatusCode);
        var unverifiedBody = await unverifiedLogin.Content.ReadAsStringAsync();
        Assert.Contains("EMAIL_NOT_CONFIRMED", unverifiedBody);
        Assert.DoesNotContain("accessToken", unverifiedBody);

        // 3. Lấy verification link từ Mailpit thật và xác thực qua API POST /api/auth/verify-email
        var envelope = await fixture.WaitForMailpitMessagesAsync(
            m => m.To.Any(t => string.Equals(t.Address, email, StringComparison.OrdinalIgnoreCase)),
            TimeSpan.FromSeconds(25));
        var msgSummary = envelope.Messages.First(
            m => m.To.Any(t => string.Equals(t.Address, email, StringComparison.OrdinalIgnoreCase)));
        var detail = await fixture.GetMailpitMessageDetailAsync(msgSummary.ID);
        var urlMatch = VerifyUrlRegex().Match(detail!.HTML);
        Assert.True(urlMatch.Success, $"Could not extract verify-email link from Mailpit HTML:\n{detail.HTML}");

        var userId = Uri.UnescapeDataString(urlMatch.Groups[1].Value);
        var verifyToken = Uri.UnescapeDataString(urlMatch.Groups[2].Value);

        var verifyRes = await client.PostAsJsonAsync("/api/auth/verify-email", new { userId, token = verifyToken });
        verifyRes.EnsureSuccessStatusCode();

        // 4. Login sau verify -> trả JWT AccessToken + CSRF Token và set HttpOnly Refresh Cookie
        var loginRes = await client.PostAsJsonAsync("/api/auth/login", new { email, password });
        loginRes.EnsureSuccessStatusCode();

        var setCookies = loginRes.Headers.TryGetValues("Set-Cookie", out var scValues)
            ? scValues.ToList()
            : [];
        Assert.Contains(setCookies, c => c.Contains("giveaid_refresh_token=", StringComparison.Ordinal) &&
                                         c.Contains("HttpOnly", StringComparison.OrdinalIgnoreCase));

        var loginJson = await loginRes.Content.ReadFromJsonAsync<JsonElement>();
        var dataEl = loginJson.GetProperty("data");
        Assert.False(dataEl.TryGetProperty("refreshToken", out _), "RefreshToken must never appear in JSON payload.");

        var accessToken1 = dataEl.GetProperty("accessToken").GetString()!;
        var csrfToken1 = dataEl.GetProperty("csrfToken").GetString()!;
        Assert.False(string.IsNullOrWhiteSpace(accessToken1));
        Assert.False(string.IsNullOrWhiteSpace(csrfToken1));

        var refreshCookie1 = ExtractCookieHeader(setCookies, "giveaid_refresh_token");
        var csrfCookie1 = ExtractCookieHeader(setCookies, "giveaid_csrf");

        // 5. Refresh không có X-CSRF-Token hoặc Origin giả mạo -> bị từ chối 403 Forbidden
        using var noCsrfReq = new HttpRequestMessage(HttpMethod.Post, "/api/auth/refresh-token")
        {
            Content = JsonContent.Create(new { })
        };
        var noCsrfRes = await client.SendAsync(noCsrfReq);
        Assert.Equal(HttpStatusCode.Forbidden, noCsrfRes.StatusCode);

        using var badOriginReq = new HttpRequestMessage(HttpMethod.Post, "/api/auth/refresh-token")
        {
            Content = JsonContent.Create(new { })
        };
        badOriginReq.Headers.Add("X-CSRF-Token", csrfToken1);
        badOriginReq.Headers.Add("Origin", "https://evil-attacker.example");
        var badOriginRes = await client.SendAsync(badOriginReq);
        Assert.Equal(HttpStatusCode.Forbidden, badOriginRes.StatusCode);

        // 6. Refresh hợp lệ qua cookie + CSRF token -> cấp accessToken mới + cookie refresh mới
        using var validRefreshReq = new HttpRequestMessage(HttpMethod.Post, "/api/auth/refresh-token")
        {
            Content = JsonContent.Create(new { })
        };
        validRefreshReq.Headers.Add("X-CSRF-Token", csrfToken1);
        validRefreshReq.Headers.Add("Origin", GiveAidPlatformFixture.FrontendBaseUrl);
        var refreshRes = await client.SendAsync(validRefreshReq);
        refreshRes.EnsureSuccessStatusCode();

        var rotatedSetCookies = refreshRes.Headers.TryGetValues("Set-Cookie", out var rotValues)
            ? rotValues.ToList()
            : [];
        var refreshCookie2 = ExtractCookieHeader(rotatedSetCookies, "giveaid_refresh_token");
        var csrfToken2 = JsonDocument.Parse(await refreshRes.Content.ReadAsStringAsync())
            .RootElement.GetProperty("data").GetProperty("csrfToken").GetString()!;
        Assert.NotEqual(refreshCookie1, refreshCookie2);

        // 7. Token Reuse Detection: sử dụng một client mới mang refreshCookie1 cũ -> bị từ chối & thu hồi refreshCookie2!
        using var reuseClient = fixture.CreateGatewayClient(handleCookies: false);
        using var reuseReq = new HttpRequestMessage(HttpMethod.Post, "/api/auth/refresh-token")
        {
            Content = JsonContent.Create(new { })
        };
        reuseReq.Headers.Add("Cookie", $"{refreshCookie1}; {csrfCookie1}");
        reuseReq.Headers.Add("X-CSRF-Token", csrfToken1);
        reuseReq.Headers.Add("Origin", GiveAidPlatformFixture.FrontendBaseUrl);
        var reuseRes = await reuseClient.SendAsync(reuseReq);
        Assert.Equal(HttpStatusCode.Unauthorized, reuseRes.StatusCode);

        // Lúc này refreshCookie2 trên client ban đầu cũng đã bị thu hồi
        using var afterReuseReq = new HttpRequestMessage(HttpMethod.Post, "/api/auth/refresh-token")
        {
            Content = JsonContent.Create(new { })
        };
        afterReuseReq.Headers.Add("X-CSRF-Token", csrfToken2);
        afterReuseReq.Headers.Add("Origin", GiveAidPlatformFixture.FrontendBaseUrl);
        var afterReuseRes = await client.SendAsync(afterReuseReq);
        Assert.Equal(HttpStatusCode.Unauthorized, afterReuseRes.StatusCode);
    }

    [Fact]
    public async Task YarpGateway_BlocksHeaderSpoofing_EnforcesRbac_AndAppliesRateLimiting()
    {
        // Tạo sẵn 1 Admin user và 1 Regular user trong IdentityDb thật
        await using var scope = fixture.IdentityFactory.Services.CreateAsyncScope();
        var userManager = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();

        var adminEmail = $"admin-it-{Guid.NewGuid():N}@example.com";
        var regularEmail = $"user-it-{Guid.NewGuid():N}@example.com";
        const string pwd = "StrongPass#2026";

        var admin = new ApplicationUser
        {
            Id = Guid.NewGuid(),
            UserName = adminEmail,
            Email = adminEmail,
            FullName = "IT Admin",
            EmailConfirmed = true,
            IsActive = true
        };
        Assert.True((await userManager.CreateAsync(admin, pwd)).Succeeded);
        Assert.True((await userManager.AddToRoleAsync(admin, "Admin")).Succeeded);

        var regular = new ApplicationUser
        {
            Id = Guid.NewGuid(),
            UserName = regularEmail,
            Email = regularEmail,
            FullName = "IT Regular",
            EmailConfirmed = true,
            IsActive = true
        };
        Assert.True((await userManager.CreateAsync(regular, pwd)).Succeeded);
        Assert.True((await userManager.AddToRoleAsync(regular, "User")).Succeeded);

        var gatewayClient = fixture.CreateGatewayClient();

        // 1. Giả mạo header nội bộ X-User-* khi chưa đăng nhập -> YARP chặn 401 ngay tại Gateway
        using var spoofReq = new HttpRequestMessage(HttpMethod.Get, "/api/users");
        spoofReq.Headers.Add("X-User-Id", admin.Id.ToString());
        spoofReq.Headers.Add("X-User-Roles", "Admin");
        spoofReq.Headers.Add("X-User-Email", adminEmail);
        var spoofRes = await gatewayClient.SendAsync(spoofReq);
        Assert.Equal(HttpStatusCode.Unauthorized, spoofRes.StatusCode);

        // 2. Đăng nhập User thường -> gọi route AdminOnly bị 403 Forbidden (ngay cả khi kèm X-User-Roles: Admin giả mạo)
        var userLogin = await gatewayClient.PostAsJsonAsync("/api/auth/login", new { email = regularEmail, password = pwd });
        userLogin.EnsureSuccessStatusCode();
        var userJwt = JsonDocument.Parse(await userLogin.Content.ReadAsStringAsync())
            .RootElement.GetProperty("data").GetProperty("accessToken").GetString()!;

        using var regularAdminReq = new HttpRequestMessage(HttpMethod.Get, "/api/users");
        regularAdminReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", userJwt);
        regularAdminReq.Headers.Add("X-User-Roles", "Admin");
        var forbiddenRes = await gatewayClient.SendAsync(regularAdminReq);
        Assert.Equal(HttpStatusCode.Forbidden, forbiddenRes.StatusCode);

        // 3. Đăng nhập Admin -> gọi /api/users thành công 200 OK
        var adminLogin = await gatewayClient.PostAsJsonAsync("/api/auth/login", new { email = adminEmail, password = pwd });
        adminLogin.EnsureSuccessStatusCode();
        var adminJwt = JsonDocument.Parse(await adminLogin.Content.ReadAsStringAsync())
            .RootElement.GetProperty("data").GetProperty("accessToken").GetString()!;

        using var adminReq = new HttpRequestMessage(HttpMethod.Get, "/api/users");
        adminReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", adminJwt);
        var adminOk = await gatewayClient.SendAsync(adminReq);
        Assert.Equal(HttpStatusCode.OK, adminOk.StatusCode);

        // 4. Kiểm tra YARP Rate Limiting trên một Gateway instance cô lập (limit = 2 req/min)
        await using var limitedGateway = fixture.CreateIsolatedGatewayFactory(new Dictionary<string, string?>
        {
            ["RateLimiting:TrackingPermitLimit"] = "2",
            ["RateLimiting:TrackingWindowMinutes"] = "1"
        });
        var limitedClient = limitedGateway.CreateClient();
        var r1 = await limitedClient.GetAsync("/api/donations/track/GD-UNKNOWN-000001");
        var r2 = await limitedClient.GetAsync("/api/donations/track/GD-UNKNOWN-000001");
        var r3 = await limitedClient.GetAsync("/api/donations/track/GD-UNKNOWN-000001");
        Assert.NotEqual(HttpStatusCode.TooManyRequests, r1.StatusCode);
        Assert.NotEqual(HttpStatusCode.TooManyRequests, r2.StatusCode);
        Assert.Equal(HttpStatusCode.TooManyRequests, r3.StatusCode);
        Assert.True(r3.Headers.RetryAfter?.Delta is { TotalSeconds: >= 1 },
            "Gateway 429 response must include Retry-After header.");
    }

    private static string ExtractCookieHeader(IEnumerable<string> setCookieValues, string cookieName)
    {
        var header = setCookieValues.First(v => v.StartsWith($"{cookieName}=", StringComparison.Ordinal));
        return header.Split(';', 2)[0];
    }
}
