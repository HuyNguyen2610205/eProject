using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using GiveAid.Shared;
using Identity.Api.Data;
using Identity.Api.Data.Entities;
using Identity.Api.Services.Implementations;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace GiveAid.Tests;

public class TokenServiceTests
{
    private static TokenService CreateService(AppIdentityDbContext db)
    {
        var opts = Options.Create(new JwtOptions
        {
            Secret = "SuperSecretTestKeyForJwtValidation2026!LongEnough32Bytes",
            Issuer = "IdentityService",
            Audience = "eProjectClient",
            AccessTokenExpirationMinutes = 30,
            RefreshTokenExpirationDays = 7
        });
        return new TokenService(opts, db);
    }

    private static AppIdentityDbContext CreateDb() => new(
        new DbContextOptionsBuilder<AppIdentityDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options);

    [Fact]
    public async Task GenerateAccessTokenAsync_IncludesUserRolesAndPermissions()
    {
        await using var db = CreateDb();
        var service = CreateService(db);
        var user = new ApplicationUser
        {
            Id = Guid.NewGuid(),
            Email = "admin@eproject.com",
            UserName = "admin@eproject.com",
            FullName = "System Admin"
        };

        var (token, expiresAt, jti) = await service.GenerateAccessTokenAsync(
            user,
            new List<string> { "Admin", "User" },
            new[] { "donations.read", "users.manage" });

        Assert.False(string.IsNullOrWhiteSpace(token));
        Assert.False(string.IsNullOrWhiteSpace(jti));
        Assert.True(expiresAt > DateTime.UtcNow);

        var jwt = new JwtSecurityTokenHandler().ReadJwtToken(token);
        Assert.Equal(user.Id.ToString(), jwt.Claims.First(c => c.Type == JwtRegisteredClaimNames.Sub).Value);
        Assert.Equal("admin@eproject.com", jwt.Claims.First(c => c.Type == JwtRegisteredClaimNames.Email).Value);
        Assert.Contains(jwt.Claims, c => c.Type is ClaimTypes.Role or "role" && c.Value == "Admin");
        Assert.Contains(jwt.Claims, c => c.Type == "permission" && c.Value == "users.manage");
    }

    [Fact]
    public void GenerateRefreshToken_CreatesUniqueCryptographicToken()
    {
        using var db = CreateDb();
        var service = CreateService(db);
        var userId = Guid.NewGuid();

        var first = service.GenerateRefreshToken(userId, "jti-1", "127.0.0.1");
        var second = service.GenerateRefreshToken(userId, "jti-2", "127.0.0.1");

        Assert.NotEqual(first.Token, second.Token);
        Assert.Equal(userId, first.UserId);
        Assert.True(first.IsActive);
        Assert.True(first.ExpiryDate > DateTime.UtcNow.AddDays(6));
    }
}
