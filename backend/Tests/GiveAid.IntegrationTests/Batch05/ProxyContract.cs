using System.Net;
using System.Net.Http.Json;
using System.Text.Json;

namespace GiveAid.IntegrationTests.Batch05;

public sealed partial class GatewayTests
{
    [Fact]
    public async Task B05_043_SupportMessagePreservesUnicodeAndJson()
    {
        const string text = "Đổi thông tin hỗ trợ & lịch hẹn";
        var response = await Send(Submit, HttpMethod.Post, setup: r => r.Content = JsonContent.Create(new { text }));
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var call = Assert.Single(_backend.Calls);
        Assert.Equal("content-cluster", call.Cluster);
        Assert.Equal(text, JsonSerializer.Deserialize<JsonElement>(call.Body!).GetProperty("text").GetString());
    }

    [Fact]
    public async Task B05_044_IdentityCookieAttributesSurviveProxy()
    {
        const string cookie = "session=example; Path=/api/auth; HttpOnly; Secure; SameSite=Lax";
        _backend.Respond = () => new(HttpStatusCode.OK) { Headers = { { "Set-Cookie", cookie } } };
        var response = await Send(Login, HttpMethod.Post);
        Assert.Equal(cookie, Assert.Single(response.Headers.GetValues("Set-Cookie")));
    }

    [Fact]
    public async Task B05_045_BusinessConflictPreservesErrorDetails()
    {
        _backend.Respond = () => new(HttpStatusCode.Conflict) { Content = JsonContent.Create(new { message = "Đã duyệt" }) };
        var response = await Send("/api/users/philanthropist-requests/42/approve", HttpMethod.Put, Session("Admin"));
        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal("Đã duyệt", body.GetProperty("message").GetString());
    }

    [Fact]
    public async Task B05_046_DownstreamRetryDelayIsNotReplacedByGatewayQuota()
    {
        _backend.Respond = () => new(HttpStatusCode.TooManyRequests) { Headers = { { "Retry-After", "17" } } };
        var response = await Send(Tracking);
        Assert.Equal(HttpStatusCode.TooManyRequests, response.StatusCode);
        Assert.Equal(TimeSpan.FromSeconds(17), response.Headers.RetryAfter!.Delta);
    }

    [Fact]
    public async Task B05_047_BackendUnavailableDoesNotReplaySubmission()
    {
        _backend.Respond = () => new(HttpStatusCode.ServiceUnavailable);
        var response = await Send(Submit, HttpMethod.Post);
        Assert.Equal(HttpStatusCode.ServiceUnavailable, response.StatusCode);
        Assert.Single(_backend.Calls);
    }

    [Fact]
    public async Task B05_048_TransportFailureReturnsBadGatewayAndNextRequestRecovers()
    {
        _backend.Respond = () => throw new HttpRequestException("Simulated disconnect");
        var failed = await Send(Public);
        Assert.Equal(HttpStatusCode.BadGateway, failed.StatusCode);
        Assert.DoesNotContain("Simulated disconnect", await failed.Content.ReadAsStringAsync());
        _backend.Respond = () => new(HttpStatusCode.OK);
        await Forward("content", Public);
    }

    [Fact]
    public async Task B05_049_NoContentResponseStaysEmpty()
    {
        _backend.Respond = () => new(HttpStatusCode.NoContent);
        var response = await Send("/api/auth/logout", HttpMethod.Post, Session());
        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        Assert.Empty(await response.Content.ReadAsByteArrayAsync());
    }

    [Fact]
    public async Task B05_050_DownloadPreservesBinaryPayloadAndFilename()
    {
        byte[] bytes = [0, 255, 127, 10, 13, 5];
        _backend.Respond = () => new(HttpStatusCode.OK)
        {
            Content = new ByteArrayContent(bytes)
            {
                Headers = { { "Content-Disposition", "attachment; filename=report.pdf" }, { "Content-Type", "application/pdf" } }
            }
        };
        var response = await Send("/api/donations/report", token: Session("Admin"));
        Assert.Equal("application/pdf", response.Content.Headers.ContentType?.MediaType);
        Assert.Equal("report.pdf", response.Content.Headers.ContentDisposition?.FileName);
        Assert.Equal(bytes, await response.Content.ReadAsByteArrayAsync());
    }
}
