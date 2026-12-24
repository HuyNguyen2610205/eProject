using System.Net;
using System.Net.Http.Json;
using System.Text.Json;

namespace GiveAid.IntegrationTests.Batch05;

public sealed partial class GatewayTests
{
    private Task<HttpResponseMessage> Preflight(string origin, string method) =>
        Send(Submit, HttpMethod.Options, origin: origin, setup: req =>
        {
            req.Headers.Add("Access-Control-Request-Method", method);
            req.Headers.Add("Access-Control-Request-Headers", "authorization,content-type");
        });

    [Fact]
    public async Task B05_001_HealthIsLocalAndTimestampIsCurrent()
    {
        var start = DateTime.UtcNow;
        var response = await Send("/health");
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal("ApiGateway", body.GetProperty("service").GetString());
        Assert.Equal("Healthy", body.GetProperty("status").GetString());
        Assert.InRange(body.GetProperty("timestamp").GetDateTime(), start, DateTime.UtcNow);
        Assert.Empty(_backend.Calls);
    }

    [Fact]
    public Task B05_002_UnmappedApiReturnsLocalNotFound() =>
        Denied(HttpStatusCode.NotFound, "/api/unknown-service/items");

    [Fact]
    public async Task B05_003_TrustedClientCanReadCredentialedResponse()
    {
        var response = await Send(Public, origin: Origin);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal(Origin, Assert.Single(response.Headers.GetValues("Access-Control-Allow-Origin")));
        Assert.Equal("true", Assert.Single(response.Headers.GetValues("Access-Control-Allow-Credentials")));
    }

    [Fact]
    public async Task B05_004_ThirdPartyOriginGetsNoCredentialedCorsGrant()
    {
        var response = await Send(Public, origin: "https://other.example.test");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.False(response.Headers.Contains("Access-Control-Allow-Origin"));
        Assert.False(response.Headers.Contains("Access-Control-Allow-Credentials"));
    }

    [Fact]
    public async Task B05_005_JsonPreflightAllowsRequestedHeadersWithoutProxying()
    {
        var response = await Preflight(Origin, "POST");
        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        Assert.Contains("POST", response.Headers.GetValues("Access-Control-Allow-Methods"));
        var headers = string.Join(",", response.Headers.GetValues("Access-Control-Allow-Headers"));
        Assert.Contains("authorization", headers, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("content-type", headers, StringComparison.OrdinalIgnoreCase);
        Assert.Empty(_backend.Calls);
    }

    [Fact]
    public async Task B05_006_PreflightDoesNotAuthorizeDifferentPort()
    {
        var response = await Preflight(Origin + ":9443", "PUT");
        Assert.False(response.Headers.Contains("Access-Control-Allow-Methods"));
        Assert.False(response.Headers.Contains("Access-Control-Allow-Origin"));
        Assert.Empty(_backend.Calls);
    }

    [Fact]
    public async Task B05_007_SecondConfiguredOriginReceivesVaryOrigin()
    {
        const string mobile = "https://mobile.example.test";
        _settings["Cors:AllowedOrigins:1"] = mobile;
        var response = await Send(Public, origin: mobile);
        Assert.Contains(mobile, response.Headers.GetValues("Access-Control-Allow-Origin"));
        Assert.Contains("Origin", response.Headers.Vary);
    }

    [Fact]
    public async Task B05_008_CorsAppliesToLoginChallenge()
    {
        var response = await Send(Personal, origin: Origin);
        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        Assert.Contains(Origin, response.Headers.GetValues("Access-Control-Allow-Origin"));
        Assert.Equal("application/json", response.Content.Headers.ContentType?.MediaType);
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.False(body.GetProperty("success").GetBoolean());
        Assert.Equal("Unauthorized", body.GetProperty("errors")[0].GetString());
    }

    [Fact]
    public async Task B05_009_ForbiddenIsJsonAndDoesNotRedirect()
    {
        var response = await Send(Admin, token: Session(), origin: Origin);
        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
        Assert.Null(response.Headers.Location);
        Assert.Contains(Origin, response.Headers.GetValues("Access-Control-Allow-Origin"));
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.False(body.GetProperty("success").GetBoolean());
        Assert.Equal("Forbidden", body.GetProperty("errors")[0].GetString());
    }

    [Fact]
    public async Task B05_010_DefaultLocalClientWorksWithoutCustomCorsConfig()
    {
        _settings.Remove("Cors:AllowedOrigins:0");
        const string local = "http://127.0.0.1:5173";
        var response = await Send(Public, origin: local);
        Assert.Contains(local, response.Headers.GetValues("Access-Control-Allow-Origin"));
    }
}
