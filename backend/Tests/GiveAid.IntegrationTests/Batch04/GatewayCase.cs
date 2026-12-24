using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using GiveAid.IntegrationTests.Fixtures;
using Identity.Api.Data;
using Identity.Api.Data.Entities;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace GiveAid.IntegrationTests.Batch04;

// Each xUnit case owns its accounts. Only the disposable infrastructure is shared.
public abstract class GatewayCase(GiveAidPlatformFixture platform) : IAsyncLifetime
{
    private readonly AsyncServiceScope _scope = platform.IdentityFactory.Services.CreateAsyncScope();
    private readonly List<HttpClient> _clients = [];
    private readonly List<Guid> _accounts = [];
    protected const string Password = "Fixture-Only9!";
    protected readonly string RoleName = "Review" + Guid.NewGuid().ToString("N");
    protected AppIdentityDbContext Db => _scope.ServiceProvider.GetRequiredService<AppIdentityDbContext>();
    private UserManager<ApplicationUser> Users => _scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();

    public Task InitializeAsync() => Task.CompletedTask;

    public virtual async Task DisposeAsync()
    {
        foreach (var client in _clients) client.Dispose();
        try
        {
            if (_accounts.Count > 0)
                await Db.Users.Where(u => _accounts.Contains(u.Id)).ExecuteDeleteAsync();
            await Db.Roles.Where(r => r.Name == RoleName).ExecuteDeleteAsync();
        }
        finally { await _scope.DisposeAsync(); }
    }

    protected HttpClient Guest()
    {
        var client = platform.CreateGatewayClient();
        client.Timeout = TimeSpan.FromSeconds(30);
        _clients.Add(client);
        return client;
    }

    protected async Task<ApplicationUser> Account(string role = "User")
    {
        var email = $"b04-{Guid.NewGuid():N}@example.test";
        var account = new ApplicationUser
        {
            UserName = email, Email = email, EmailConfirmed = true, IsActive = true, FullName = "Fixture Member"
        };
        var result = await Users.CreateAsync(account, Password);
        Assert.True(result.Succeeded, string.Join(", ", result.Errors.Select(e => e.Code)));
        _accounts.Add(account.Id);
        Assert.True((await Users.AddToRoleAsync(account, role)).Succeeded);
        return account;
    }

    protected async Task<HttpClient> Login(ApplicationUser account)
    {
        var client = Guest();
        var data = await Data(client.PostAsJsonAsync("/api/auth/login", new { account.Email, password = Password }));
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer",
            data.GetProperty("accessToken").GetString());
        return client;
    }

    protected async Task<HttpClient> Admin() => await Login(await Account("Admin"));
    protected async Task<bool> InRole(Guid userId, string name) =>
        await Db.UserRoles.AnyAsync(link => link.UserId == userId && Db.Roles.Any(r => r.Id == link.RoleId && r.Name == name));

    protected static async Task<JsonElement> Data(Task<HttpResponseMessage> request)
    {
        using var response = await request;
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var envelope = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.True(envelope.GetProperty("success").GetBoolean());
        return envelope.TryGetProperty("data", out var value) ? value : default;
    }

    protected static async Task Status(HttpStatusCode expected, Task<HttpResponseMessage> request)
    {
        using var response = await request;
        Assert.Equal(expected, response.StatusCode);
    }
}
