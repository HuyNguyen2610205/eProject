using GiveAid.Shared;
using Identity.Api.Configurations;
using Identity.Api.Data;
using Identity.Api.Data.Entities;
using Identity.Api.DTOs.Requests;
using Identity.Api.Services.Implementations;
using Identity.Api.Services.Interfaces;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using Moq;

namespace GiveAid.Tests;

public class Biz21ChangePasswordTests
{
    private static AuthService CreateAuthService(
        AppIdentityDbContext db,
        Mock<UserManager<ApplicationUser>> userManagerMock)
    {
        var roleStore = new Mock<IRoleStore<ApplicationRole>>();
        var roleManagerMock = new Mock<RoleManager<ApplicationRole>>(
            roleStore.Object, null!, null!, null!, null!);

        var envMock = new Mock<IWebHostEnvironment>();
        envMock.SetupGet(e => e.EnvironmentName).Returns("Development");

        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>())
            .Build();

        return new AuthService(
            userManagerMock.Object,
            UnitTestIdentityHelpers.CreateSignInManagerMock(userManagerMock).Object,
            roleManagerMock.Object,
            Mock.Of<ITokenService>(),
            db,
            Mock.Of<INotificationClient>(),
            envMock.Object,
            new MemoryCache(new MemoryCacheOptions()),
            Options.Create(new AppOptions { FrontendBaseUrl = "http://localhost:5173" }),
            config,
            NullLogger<AuthService>.Instance);
    }

    [Fact]
    public async Task ChangePasswordAsync_Success_RevokesAllActiveRefreshTokens()
    {
        await using var db = UnitTestIdentityHelpers.CreateIdentityDb();
        var userId = Guid.NewGuid();
        var user = new ApplicationUser
        {
            Id = userId,
            Email = "user@example.com",
            UserName = "user@example.com",
            EmailConfirmed = true,
            IsActive = true
        };

        db.RefreshTokens.AddRange(
            new RefreshToken
            {
                Id = Guid.NewGuid(),
                UserId = userId,
                Token = "device-1-token",
                JwtId = "jti-1",
                ExpiryDate = DateTime.UtcNow.AddDays(7),
                IsRevoked = false,
                IsUsed = false
            },
            new RefreshToken
            {
                Id = Guid.NewGuid(),
                UserId = userId,
                Token = "device-2-token",
                JwtId = "jti-2",
                ExpiryDate = DateTime.UtcNow.AddDays(7),
                IsRevoked = false,
                IsUsed = false
            });
        await db.SaveChangesAsync();

        var userManagerMock = UnitTestIdentityHelpers.CreateUserManagerMock();
        userManagerMock.Setup(m => m.FindByIdAsync(userId.ToString())).ReturnsAsync(user);
        userManagerMock.Setup(m => m.ChangePasswordAsync(user, "OldPass#123", "NewPass#456!"))
            .ReturnsAsync(IdentityResult.Success);
        userManagerMock.Setup(m => m.UpdateAsync(user)).ReturnsAsync(IdentityResult.Success);

        var service = CreateAuthService(db, userManagerMock);
        var res = await service.ChangePasswordAsync(userId, new ChangePasswordRequest
        {
            CurrentPassword = "OldPass#123",
            NewPassword = "NewPass#456!",
            ConfirmNewPassword = "NewPass#456!"
        });

        Assert.True(res.Success);
        var tokens = await db.RefreshTokens.Where(r => r.UserId == userId).ToListAsync();
        Assert.Equal(2, tokens.Count);
        Assert.All(tokens, t =>
        {
            Assert.True(t.IsRevoked);
            Assert.NotNull(t.RevokedAt);
        });
    }

    [Fact]
    public async Task ChangePasswordAsync_Failure_LeavesRefreshTokensActive()
    {
        await using var db = UnitTestIdentityHelpers.CreateIdentityDb();
        var userId = Guid.NewGuid();
        var user = new ApplicationUser
        {
            Id = userId,
            Email = "user@example.com",
            UserName = "user@example.com",
            EmailConfirmed = true,
            IsActive = true
        };

        db.RefreshTokens.Add(new RefreshToken
        {
            Id = Guid.NewGuid(),
            UserId = userId,
            Token = "device-1-token",
            JwtId = "jti-1",
            ExpiryDate = DateTime.UtcNow.AddDays(7),
            IsRevoked = false,
            IsUsed = false
        });
        await db.SaveChangesAsync();

        var userManagerMock = UnitTestIdentityHelpers.CreateUserManagerMock();
        userManagerMock.Setup(m => m.FindByIdAsync(userId.ToString())).ReturnsAsync(user);
        userManagerMock.Setup(m => m.ChangePasswordAsync(user, "WrongPass", "NewPass#456!"))
            .ReturnsAsync(IdentityResult.Failed(new IdentityError { Description = "Incorrect password." }));

        var service = CreateAuthService(db, userManagerMock);
        var res = await service.ChangePasswordAsync(userId, new ChangePasswordRequest
        {
            CurrentPassword = "WrongPass",
            NewPassword = "NewPass#456!",
            ConfirmNewPassword = "NewPass#456!"
        });

        Assert.False(res.Success);
        var token = await db.RefreshTokens.SingleAsync(r => r.UserId == userId);
        Assert.False(token.IsRevoked);
    }
}
