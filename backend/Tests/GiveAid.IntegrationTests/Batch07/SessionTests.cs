using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using GiveAid.IntegrationTests.Batch04;
using GiveAid.IntegrationTests.Fixtures;
using Identity.Api.Data.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.Net.Http.Headers;

namespace GiveAid.IntegrationTests.Batch07;

[Collection("GiveAidIntegration")]
public sealed class SessionTests(GiveAidPlatformFixture platform) : GatewayCase(platform)
{
    private const string Auth = "/api/auth/";
    private const string Refresh = "giveaid_refresh_token";
    private const string Remember = "giveaid_remember";
    private const string Csrf = "giveaid_csrf";

    private static SetCookieHeaderValue Cookie(HttpResponseMessage response, string key) =>
        Assert.Single(SetCookieHeaderValue.ParseList(response.Headers.GetValues("Set-Cookie").ToList()),
            c => c.Name.Value == key);

    private static void Cleared(HttpResponseMessage response)
    {
        foreach (var name in new[] { Refresh, Csrf, Remember })
        {
            var cookie = Cookie(response, name);
            Assert.Equal("/api/auth", cookie.Path.Value);
            Assert.True(cookie.Expires < DateTimeOffset.UtcNow);
        }
    }

    private static void SetCsrf(HttpClient client, JsonElement data)
    {
        client.DefaultRequestHeaders.Remove("X-CSRF-Token");
        client.DefaultRequestHeaders.Add("X-CSRF-Token", data.GetProperty("csrfToken").GetString());
        if (!client.DefaultRequestHeaders.Contains("Origin"))
            client.DefaultRequestHeaders.Add("Origin", GiveAidPlatformFixture.FrontendBaseUrl);
    }

    private async Task<HttpClient> Fresh()
    {
        var client = Guest();
        SetCsrf(client, await Data(client.GetAsync(Auth + "csrf-token")));
        return client;
    }

    private static async Task<HttpResponseMessage> SignIn(HttpClient client, ApplicationUser user, bool remember)
    {
        var response = await client.PostAsJsonAsync(Auth + "login", new { user.Email, password = Password, rememberMe = remember });
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var data = (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("data");
        SetCsrf(client, data);
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", data.GetProperty("accessToken").GetString());
        return response;
    }

    private async Task<HttpClient> Session(ApplicationUser user, bool remember = false)
    {
        var client = Guest();
        using var login = await SignIn(client, user, remember);
        return client;
    }

    private Task<int> Active(Guid id) => Db.RefreshTokens.CountAsync(t =>
        t.UserId == id && !t.IsRevoked && !t.IsUsed && t.ExpiryDate > DateTime.UtcNow);

    [Fact]
    public async Task B07_033_CsrfBootstrapCreatesOnlyScopedSessionCookie()
    {
        using var response = await Guest().GetAsync(Auth + "csrf-token");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Single(response.Headers.GetValues("Set-Cookie"));
        var cookie = Cookie(response, Csrf);
        Assert.Equal("/api/auth", cookie.Path.Value);
        Assert.True(cookie.HttpOnly);
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.True(cookie.Value.Value == body.GetProperty("data").GetProperty("csrfToken").GetString());
    }

    [Fact]
    public async Task B07_034_RememberMePersistsBothCookiesUntilSameExpiry()
    {
        using var response = await SignIn(Guest(), await Account(), true);
        var marker = Cookie(response, Remember);
        var refresh = Cookie(response, Refresh);
        Assert.Equal("1", marker.Value.Value);
        Assert.True(marker.HttpOnly && refresh.HttpOnly);
        Assert.True(refresh.Expires > DateTimeOffset.UtcNow);
        Assert.Equal(refresh.Expires, marker.Expires);
    }

    [Fact]
    public async Task B07_035_SwitchToSessionLoginRemovesRememberFlag()
    {
        var client = await Session(await Account(), true);
        using var next = await SignIn(client, await Account(), false);
        Assert.Null(Cookie(next, Refresh).Expires);
        Assert.True(Cookie(next, Remember).Expires < DateTimeOffset.UtcNow);
    }

    [Fact]
    public async Task B07_036_RememberedRefreshRemainsPersistentWithoutAccessToken()
    {
        var user = await Account();
        var client = await Session(user, true);
        client.DefaultRequestHeaders.Authorization = null;
        using var result = await client.PostAsJsonAsync(Auth + "refresh-token", new { });
        Assert.Equal(HttpStatusCode.OK, result.StatusCode);
        Assert.True(Cookie(result, Refresh).Expires > DateTimeOffset.UtcNow);
        Assert.Equal("1", Cookie(result, Remember).Value.Value);
        Assert.Equal(1, await Active(user.Id));
    }

    [Fact]
    public async Task B07_037_RefreshWithOnlyCsrfDoesNotIssueSession() =>
        await Status(HttpStatusCode.Unauthorized, (await Fresh()).PostAsJsonAsync(Auth + "refresh-token", new { }));

    [Fact]
    public async Task B07_038_ExpiredSessionClearsAllCookies()
    {
        var user = await Account();
        var client = await Session(user, true);
        await Db.RefreshTokens.Where(t => t.UserId == user.Id).ExecuteUpdateAsync(s => s.SetProperty(t => t.ExpiryDate, DateTime.UtcNow.AddMinutes(-2)));
        using var response = await client.PostAsJsonAsync(Auth + "refresh-token", new { });
        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        Cleared(response);
        Assert.Equal(0, await Active(user.Id));
    }

    [Fact]
    public async Task B07_039_DeactivatedMemberCannotRenewSession()
    {
        var user = await Account();
        var client = await Session(user);
        await Db.Users.Where(u => u.Id == user.Id).ExecuteUpdateAsync(s => s.SetProperty(u => u.IsActive, false));
        using var response = await client.PostAsJsonAsync(Auth + "refresh-token", new { });
        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        Cleared(response);
    }

    [Fact]
    public async Task B07_040_LogoutWithoutSessionIsIdempotent()
    {
        using var result = await (await Fresh()).PostAsJsonAsync(Auth + "logout", new { });
        Assert.Equal(HttpStatusCode.OK, result.StatusCode);
        Cleared(result);
    }

    [Fact]
    public async Task B07_041_LogoutPreservesOtherDevice()
    {
        var user = await Account();
        var first = await Session(user);
        var second = await Session(user);
        await Data(first.PostAsJsonAsync(Auth + "logout", new { }));
        Assert.Equal(1, await Active(user.Id));
        await Data(second.PostAsJsonAsync(Auth + "refresh-token", new { }));
    }

    [Fact]
    public async Task B07_042_LogoutAllRevokesOnlyCurrentAccount()
    {
        var user = await Account();
        var other = await Account();
        var first = await Session(user);
        await Session(user, true);
        await Session(other);
        Assert.Equal(2, await Active(user.Id));
        using var result = await first.PostAsync(Auth + "logout-all", null);
        Assert.Equal(HttpStatusCode.OK, result.StatusCode);
        Cleared(result);
        Assert.Equal(0, await Active(user.Id));
        Assert.Equal(1, await Active(other.Id));
    }

    [Fact]
    public async Task B07_043_LogoutAllRequiresAuthenticatedSession() =>
        await Status(HttpStatusCode.Unauthorized, (await Fresh()).PostAsync(Auth + "logout-all", null));

    [Fact]
    public async Task B07_044_ExplicitRevokeWithoutRefreshReturnsBadRequest()
    {
        using var response = await (await Fresh()).PostAsJsonAsync(Auth + "revoke-token", new { });
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Cleared(response);
    }

    [Fact]
    public async Task B07_045_RevokePersistsRevocationTimestamp()
    {
        var user = await Account();
        var client = await Session(user, true);
        using var response = await client.PostAsJsonAsync(Auth + "revoke-token", new { });
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Cleared(response);
        Assert.True(await Db.RefreshTokens.AnyAsync(t => t.UserId == user.Id && t.IsRevoked && t.RevokedAt != null));
    }

    [Fact]
    public async Task B07_046_SecondDeviceRevokeAfterGlobalLogoutReturnsClientError()
    {
        var user = await Account();
        var first = await Session(user);
        var second = await Session(user);
        await Data(first.PostAsync(Auth + "logout-all", null));
        using var result = await second.PostAsJsonAsync(Auth + "revoke-token", new { });
        Assert.Equal(HttpStatusCode.BadRequest, result.StatusCode);
        Cleared(result);
    }

    [Fact]
    public async Task B07_047_AlreadyConfirmedEmailReturnsSpecificError()
    {
        var user = await Account();
        using var result = await Guest().PostAsJsonAsync(Auth + "verify-email", new { userId = user.Id, token = "test-only" });
        Assert.Equal(HttpStatusCode.BadRequest, result.StatusCode);
        var body = await result.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Contains(body.GetProperty("errors").EnumerateArray(), e => e.GetString() == "EMAIL_ALREADY_CONFIRMED");
    }

    [Fact]
    public async Task B07_048_InactiveAccountCannotStartSession()
    {
        var user = await Account();
        user.IsActive = false;
        await Db.SaveChangesAsync();
        using var response = await Guest().PostAsJsonAsync(Auth + "login", new { user.Email, password = Password });
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.False(response.Headers.Contains("Set-Cookie"));
        Assert.Equal(0, await Active(user.Id));
    }

    [Fact]
    public async Task B07_049_RejectedPasswordChangeKeepsExistingSession()
    {
        var user = await Account();
        var client = await Session(user);
        var body = new { currentPassword = "Old-fixture9!", newPassword = "Next-fixture9!", confirmNewPassword = "Next-fixture9!" };
        await Status(HttpStatusCode.BadRequest, client.PostAsJsonAsync(Auth + "change-password", body));
        Assert.Equal(1, await Active(user.Id));
        await Data(client.GetAsync(Auth + "profile"));
    }

    [Fact]
    public async Task B07_050_ResendReturnsSamePublicMessageForConfirmedAndUnknownEmail()
    {
        var user = await Account();
        async Task<string?> Message(string email)
        {
            using var result = await Guest().PostAsJsonAsync(Auth + "resend-verification-email", new { email });
            Assert.Equal(HttpStatusCode.OK, result.StatusCode);
            var json = await result.Content.ReadFromJsonAsync<JsonElement>();
            Assert.True(json.GetProperty("success").GetBoolean());
            return json.GetProperty("message").GetString();
        }
        Assert.Equal(await Message(user.Email!), await Message($"{Guid.NewGuid():N}@example.test"));
        Assert.True(await Db.Users.AnyAsync(u => u.Id == user.Id && u.EmailConfirmed));
        Assert.Equal(0, await Active(user.Id));
    }
}
