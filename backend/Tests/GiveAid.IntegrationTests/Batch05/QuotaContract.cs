using System.Net;
using System.Net.Http.Json;
using System.Text.Json;

namespace GiveAid.IntegrationTests.Batch05;

public sealed partial class GatewayTests
{
    private void Limit(string group, int count = 1) => _settings[$"RateLimiting:{group}PermitLimit"] = count.ToString();

    private async Task<HttpResponseMessage> Throttled(string path, HttpMethod? method = null, int? windowSeconds = null)
    {
        var count = _backend.Calls.Count;
        var before = DateTimeOffset.UtcNow.ToUnixTimeSeconds();
        var response = await Send(path, method, origin: Origin);
        var after = DateTimeOffset.UtcNow.ToUnixTimeSeconds();
        Assert.Equal(HttpStatusCode.TooManyRequests, response.StatusCode);
        Assert.Equal(count, _backend.Calls.Count);
        if (windowSeconds is int seconds)
        {
            // The bucket starts on a Unix time boundary, not at the first request.
            var delay = response.Headers.RetryAfter!.Delta!.Value.TotalSeconds;
            Assert.InRange(delay, 1, seconds);
            var nextBoundary = (before / seconds + 1) * seconds;
            Assert.InRange(nextBoundary - delay, before, after);
        }
        return response;
    }

    [Fact]
    public async Task B05_033_LoginAndRefreshShareAuthQuota()
    {
        Limit("Auth");
        await Forward("identity", Login, HttpMethod.Post);
        await Throttled("/api/auth/refresh", HttpMethod.Post);
    }

    [Fact]
    public async Task B05_034_EmailActionsUseSameDedicatedWindow()
    {
        Limit("EmailAction");
        _settings["RateLimiting:EmailActionWindowMinutes"] = "2";
        await Forward("identity", Reset, HttpMethod.Post);
        await Throttled(Resend, HttpMethod.Post, 120);
    }

    [Fact]
    public async Task B05_035_EmailWindowExhaustionDoesNotBlockLogin()
    {
        Limit("EmailAction");
        await Forward("identity", Resend, HttpMethod.Post);
        await Throttled(Resend, HttpMethod.Post);
        await Forward("identity", Login, HttpMethod.Post);
    }

    [Fact]
    public async Task B05_036_TrackingQuotaCountsAcrossReferences()
    {
        Limit("Tracking");
        _settings["RateLimiting:TrackingWindowMinutes"] = "3";
        await Forward("donation", Tracking);
        await Throttled("/api/donations/track/another", windowSeconds: 180);
    }

    [Fact]
    public async Task B05_037_GeneralQuotaSharedAcrossContentAndDonations()
    {
        Limit("General");
        await Forward("content", Public);
        await Throttled("/api/donations");
    }

    [Fact]
    public async Task B05_038_PreflightDoesNotConsumeQuerySubmissionQuota()
    {
        Limit("QuerySubmit");
        _settings["RateLimiting:QuerySubmitWindowMinutes"] = "2";
        await Preflight(Origin, "POST");
        await Forward("content", Submit, HttpMethod.Post);
        await Throttled(Submit, HttpMethod.Post, 120);
    }

    [Fact]
    public async Task B05_039_QueryLimitDoesNotBlockReadingPersonalInbox()
    {
        Limit("QuerySubmit");
        await Forward("content", Submit, HttpMethod.Post);
        await Throttled(Submit, HttpMethod.Post);
        await Forward("content", Personal, token: Session());
    }

    [Fact]
    public async Task B05_040_BrowserCanReadRetryAfterAndMachineReadableError()
    {
        Limit("Auth");
        _settings["RateLimiting:AuthWindowMinutes"] = "2";
        await Forward("identity", Login, HttpMethod.Post);
        var response = await Throttled(Login, HttpMethod.Post, 120);
        Assert.Contains("Retry-After", response.Headers.GetValues("Access-Control-Expose-Headers"));
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.False(body.GetProperty("success").GetBoolean());
        Assert.Equal("RATE_LIMITED", body.GetProperty("errors")[0].GetString());
    }

    [Fact]
    public async Task B05_041_ForbiddenRequestDoesNotConsumeGeneralQuota()
    {
        Limit("General");
        await Denied(HttpStatusCode.Forbidden, Submit + "/42/reopen", HttpMethod.Put, Session());
        await Forward("content", Public);
    }

    [Fact]
    public async Task B05_042_DefaultEmailQuotaAllowsExactlyThreeWithinFiveMinutes()
    {
        // Clear Development overrides so the gateway uses its nullable setting defaults.
        _settings["RateLimiting:EmailActionPermitLimit"] = "";
        _settings["RateLimiting:EmailActionWindowMinutes"] = "";
        for (var i = 0; i < 3; i++) await Forward("identity", Reset, HttpMethod.Post);
        await Throttled(Reset, HttpMethod.Post, 300);
    }
}
