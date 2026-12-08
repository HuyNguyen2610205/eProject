using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using GiveAid.IntegrationTests.Fixtures;
using Identity.Api.Data.Entities;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.DependencyInjection;

namespace GiveAid.IntegrationTests;

[Collection("GiveAidIntegration")]
public class AdminMemberDirectoryTests(GiveAidPlatformFixture fixture)
{
    [Fact]
    public async Task SearchFindsAnOlderMemberAndReflectsPersistedAdminChanges()
    {
        var key = Guid.NewGuid().ToString("N");
        var adminEmail = $"admin-{key}@example.com";
        const string password = "StrongPass#2026";
        await using var scope = fixture.IdentityFactory.Services.CreateAsyncScope();
        var users = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
        var admin = new ApplicationUser { UserName = adminEmail, Email = adminEmail, FullName = "Test Admin", EmailConfirmed = true, IsActive = true };
        Assert.True((await users.CreateAsync(admin, password)).Succeeded);
        Assert.True((await users.AddToRoleAsync(admin, "Admin")).Succeeded);

        var createdAt = DateTime.UtcNow.AddYears(-1);
        var accounts = Enumerable.Range(0, 52).Select(index =>
        {
            var email = $"member-{index:D2}-{key}@example.com";
            return new ApplicationUser
            {
                UserName = email, Email = email, CreatedAt = createdAt.AddMinutes(index),
                IsActive = true, EmailConfirmed = true, FullName = $"Thành viên {index:D2}"
            };
        }).ToList();
        foreach (var account in accounts)
        {
            Assert.True((await users.CreateAsync(account)).Succeeded);
        }
        var member = accounts[0];

        using var client = fixture.CreateGatewayClient();
        var login = await client.PostAsJsonAsync("/api/auth/login", new { email = adminEmail, password });
        login.EnsureSuccessStatusCode();
        using var token = JsonDocument.Parse(await login.Content.ReadAsStringAsync());
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer",
            token.RootElement.GetProperty("data").GetProperty("accessToken").GetString());

        async Task<JsonElement> GetData(string url) => (await client.GetFromJsonAsync<JsonElement>(url)).GetProperty("data");
        async Task EnsureSuccess(HttpResponseMessage response) => Assert.True(response.IsSuccessStatusCode,
            $"{response.StatusCode}: {await response.Content.ReadAsStringAsync()}");
        var firstPage = await GetData($"/api/users?search={key}%40example.com&pageSize=50");
        Assert.DoesNotContain(firstPage.GetProperty("items").EnumerateArray(), row => row.GetProperty("id").GetGuid() == member.Id);
        Assert.True(firstPage.GetProperty("totalCount").GetInt32() > 50);
        var secondPage = await GetData($"/api/users?search={key}%40example.com&pageSize=50&page=2");
        Assert.Contains(secondPage.GetProperty("items").EnumerateArray(), row => row.GetProperty("id").GetGuid() == member.Id);

        var memberSearch = $"/api/users?search={Uri.EscapeDataString(member.Email!)}";
        Assert.Equal(member.Id, Assert.Single((await GetData(memberSearch)).GetProperty("items").EnumerateArray()).GetProperty("id").GetGuid());
        await EnsureSuccess(await client.PutAsync($"/api/users/{member.Id}/lock", null));
        var lockedMember = Assert.Single((await GetData(memberSearch + "&isLocked=true")).GetProperty("items").EnumerateArray());
        Assert.True(lockedMember.GetProperty("isLockedOut").GetBoolean());
        Assert.False(lockedMember.GetProperty("isActive").GetBoolean());

        await EnsureSuccess(await client.PutAsync($"/api/users/{member.Id}/unlock", null));
        await EnsureSuccess(await client.PostAsJsonAsync($"/api/roles/assign-to-user/{member.Id}", new { roles = new[] { "Philanthropist" } }));
        var updatedMember = Assert.Single((await GetData(memberSearch + "&isLocked=false")).GetProperty("items").EnumerateArray());
        Assert.True(updatedMember.GetProperty("isActive").GetBoolean());
        Assert.Equal("Philanthropist", Assert.Single(updatedMember.GetProperty("roles").EnumerateArray()).GetString());
    }
}
