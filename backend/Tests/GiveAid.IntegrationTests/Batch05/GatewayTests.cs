extern alias GatewayApp;

using System.IdentityModel.Tokens.Jwt;
using System.Net;
using System.Net.Http.Headers;
using System.Security.Claims;
using System.Text;
using GiveAid.IntegrationTests.Fixtures;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.IdentityModel.Tokens;
using Yarp.ReverseProxy.Forwarder;

namespace GiveAid.IntegrationTests.Batch05;

// One TestServer and one development quota store per case. YARP never opens
// a socket to a service, even if a route points to a configured local port.
public sealed partial class GatewayTests : IAsyncLifetime
{
    private const string Origin = "https://client.example.test";
    private const string Public = "/api/content/programmes";
    private const string Personal = "/api/content/queries/my-queries";
    private const string Admin = "/api/notifications";
    private const string Login = "/api/auth/login";
    private const string Submit = "/api/content/queries";
    private const string Tracking = "/api/donations/track/sample";
    private const string Reset = "/api/auth/forgot-password";
    private const string Resend = "/api/auth/resend-verification-email";
    private const string MemberId = "d968fd47-6b17-4007-81d2-1799d6a1d082";

    private readonly WebApplicationFactory<GatewayApp::Program> _root = new();
    private readonly Backend _backend = new();
    private readonly List<HttpResponseMessage> _responses = [];
    private readonly Dictionary<string, string> _settings = new()
    {
        ["JwtOptions:Secret"] = GiveAidPlatformFixture.JwtSecret,
        ["JwtOptions:Issuer"] = GiveAidPlatformFixture.JwtIssuer,
        ["JwtOptions:Audience"] = GiveAidPlatformFixture.JwtAudience,
        ["Redis:ConnectionString"] = "",
        ["Redis:RequireDistributed"] = "false",
        ["Cors:AllowedOrigins:0"] = Origin
    };
    private HttpClient? _client;

    public Task InitializeAsync() => Task.CompletedTask;
    public async Task DisposeAsync()
    {
        foreach (var response in _responses) response.Dispose();
        await _root.DisposeAsync();
    }

    private HttpClient Start()
    {
        var host = _root.WithWebHostBuilder(builder =>
        {
            builder.UseEnvironment("Development");
            foreach (var (key, value) in _settings) builder.UseSetting(key, value);
            builder.ConfigureServices(services =>
            {
                services.RemoveAll<IForwarderHttpClientFactory>();
                services.AddSingleton<IForwarderHttpClientFactory>(_backend);
            });
        });
        var client = host.CreateClient(new WebApplicationFactoryClientOptions
        {
            BaseAddress = new Uri("https://localhost"), AllowAutoRedirect = false, HandleCookies = false
        });
        client.Timeout = TimeSpan.FromSeconds(10);
        return client;
    }

    private static string Session(string? role = "User", string? id = MemberId, string? email = null,
        string[]? permissions = null, string? extraRole = null, bool expired = false)
    {
        var claims = new List<Claim>();
        if (id != null) claims.Add(new("sub", id));
        if (email != null) claims.Add(new("email", email));
        if (role != null) claims.Add(new("role", role));
        if (extraRole != null) claims.Add(new("role", extraRole));
        foreach (var permission in permissions ?? []) claims.Add(new("permission", permission));
        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(GiveAidPlatformFixture.JwtSecret));
        var token = new JwtSecurityToken(GiveAidPlatformFixture.JwtIssuer, GiveAidPlatformFixture.JwtAudience,
            claims, expires: DateTime.UtcNow.AddMinutes(expired ? -1 : 5),
            signingCredentials: new SigningCredentials(key, SecurityAlgorithms.HmacSha256));
        return new JwtSecurityTokenHandler().WriteToken(token);
    }

    private async Task<HttpResponseMessage> Send(string path, HttpMethod? method = null, string? token = null,
        string? origin = null, Action<HttpRequestMessage>? setup = null)
    {
        if (_client == null)
        {
            _client = Start();
            // All tested windows span whole minutes. Avoid starting a short burst
            // just before a bucket resets, even when the host took time to start.
            if (_settings.Keys.Any(k => k.StartsWith("RateLimiting:", StringComparison.Ordinal)))
            {
                var remainingMs = 60_000 - DateTimeOffset.UtcNow.ToUnixTimeMilliseconds() % 60_000;
                if (remainingMs <= 1_000) await Task.Delay((int)remainingMs + 1);
            }
        }
        using var request = new HttpRequestMessage(method ?? HttpMethod.Get, path);
        if (token != null) request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        if (origin != null) request.Headers.Add("Origin", origin);
        setup?.Invoke(request);
        var response = await _client.SendAsync(request);
        _responses.Add(response);
        return response;
    }

    private async Task Denied(HttpStatusCode expected, string path, HttpMethod? method = null, string? token = null)
    {
        var response = await Send(path, method, token);
        Assert.Equal(expected, response.StatusCode);
        Assert.Empty(_backend.Calls);
    }

    private async Task<Call> Forward(string service, string path, HttpMethod? method = null, string? token = null)
    {
        var count = _backend.Calls.Count;
        var response = await Send(path, method, token);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal(count + 1, _backend.Calls.Count);
        var call = _backend.Calls.Last();
        Assert.Equal(service + "-cluster", call.Cluster);
        Assert.Equal(method ?? HttpMethod.Get, call.Method);
        Assert.Equal(path, call.Path);
        return call;
    }

    private sealed record Call(string Cluster, string Path, HttpMethod Method, Dictionary<string,string> Headers, string? Body);
    private sealed class Backend : IForwarderHttpClientFactory
    {
        public List<Call> Calls { get; } = [];
        public Func<HttpResponseMessage> Respond { get; set; } = () => new(HttpStatusCode.OK);
        public HttpMessageInvoker CreateClient(ForwarderHttpClientContext context) =>
            new(new Handler(this, context.ClusterId));

        private sealed class Handler(Backend backend, string cluster) : HttpMessageHandler
        {
            protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken ct)
            {
                var headers = request.Headers.ToDictionary(h => h.Key, h => string.Join(",", h.Value), StringComparer.OrdinalIgnoreCase);
                var body = request.Content == null ? null : await request.Content.ReadAsStringAsync(ct);
                backend.Calls.Add(new(cluster, request.RequestUri!.PathAndQuery, request.Method, headers, body));
                return backend.Respond();
            }
        }
    }
}
