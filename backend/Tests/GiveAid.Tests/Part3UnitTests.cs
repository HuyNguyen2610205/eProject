using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using System.Text.Json;
using Donation.Api.Data;
using Donation.Api.Data.Entities;
using Donation.Api.DTOs.Requests;
using Donation.Api.Services.Implementations;
using GiveAid.Shared;
using Identity.Api.Authorization;
using Identity.Api.Configurations;
using Identity.Api.Data;
using Identity.Api.Data.Entities;
using Identity.Api.DTOs.Requests;
using Identity.Api.Services.Implementations;
using Identity.Api.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using Moq;
using Notification.Api.Services.Implementations;

namespace GiveAid.Tests;

internal static class UnitTestIdentityHelpers
{
    public static AppIdentityDbContext CreateIdentityDb() =>
        new(new DbContextOptionsBuilder<AppIdentityDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options);

    public static Mock<UserManager<ApplicationUser>> CreateUserManagerMock()
    {
        var store = new Mock<IUserStore<ApplicationUser>>();
        return new Mock<UserManager<ApplicationUser>>(
            store.Object, null!, null!, null!, null!, null!, null!, null!, null!);
    }

    public static Mock<RoleManager<ApplicationRole>> CreateRoleManagerMock()
    {
        var store = new Mock<IRoleStore<ApplicationRole>>();
        return new Mock<RoleManager<ApplicationRole>>(
            store.Object, null!, null!, null!, null!);
    }

    public static Mock<SignInManager<ApplicationUser>> CreateSignInManagerMock(
        Mock<UserManager<ApplicationUser>> userManagerMock)
    {
        var accessor = new Mock<IHttpContextAccessor>();
        var claimsFactory = new Mock<IUserClaimsPrincipalFactory<ApplicationUser>>();
        return new Mock<SignInManager<ApplicationUser>>(
            userManagerMock.Object,
            accessor.Object,
            claimsFactory.Object,
            null!, null!, null!, null!);
    }

    public static AuthService CreateAuthService(
        AppIdentityDbContext db,
        Mock<UserManager<ApplicationUser>> userManagerMock,
        Mock<RoleManager<ApplicationRole>> roleManagerMock,
        Mock<INotificationClient> notificationMock,
        Mock<ITokenService>? tokenServiceMock = null,
        Mock<SignInManager<ApplicationUser>>? signInManagerMock = null)
    {
        var envMock = new Mock<IWebHostEnvironment>();
        envMock.SetupGet(e => e.EnvironmentName).Returns("Development");

        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["RateLimiting:EmailActionPermitLimit"] = "3",
                ["RateLimiting:EmailActionWindowMinutes"] = "5"
            })
            .Build();

        return new AuthService(
            userManagerMock.Object,
            (signInManagerMock ?? CreateSignInManagerMock(userManagerMock)).Object,
            roleManagerMock.Object,
            (tokenServiceMock ?? new Mock<ITokenService>()).Object,
            db,
            notificationMock.Object,
            envMock.Object,
            new MemoryCache(new MemoryCacheOptions()),
            Options.Create(new AppOptions { FrontendBaseUrl = "http://localhost:5173" }),
            config,
            NullLogger<AuthService>.Instance);
    }
}

public class PermissionTests
{
    [Fact]
    public async Task PermissionAuthorizationHandler_EnforcesAuthenticationAdminAndClaimRules()
    {
        var handler = new PermissionAuthorizationHandler();
        var requirement = new PermissionRequirement("donations.manage");

        // 1. Unauthenticated -> fail
        var unauthPrincipal = new ClaimsPrincipal(new ClaimsIdentity());
        var unauthCtx = new AuthorizationHandlerContext([requirement], unauthPrincipal, resource: null);
        await handler.HandleAsync(unauthCtx);
        Assert.False(unauthCtx.HasSucceeded);

        // 2. Authenticated user without permission -> fail
        var regularUser = new ClaimsPrincipal(new ClaimsIdentity(
            [new Claim(ClaimTypes.Role, "User"), new Claim("permission", "donations.read")],
            "Bearer"));
        var noPermCtx = new AuthorizationHandlerContext([requirement], regularUser, resource: null);
        await handler.HandleAsync(noPermCtx);
        Assert.False(noPermCtx.HasSucceeded);

        // 3. Authenticated user with matching permission (case-insensitive) -> succeed
        var permittedUser = new ClaimsPrincipal(new ClaimsIdentity(
            [new Claim(ClaimTypes.Role, "User"), new Claim("permission", "DONATIONS.MANAGE")],
            "Bearer"));
        var permittedCtx = new AuthorizationHandlerContext([requirement], permittedUser, resource: null);
        await handler.HandleAsync(permittedCtx);
        Assert.True(permittedCtx.HasSucceeded);

        // 4. Admin role -> succeeds even without explicit permission claim
        var adminUser = new ClaimsPrincipal(new ClaimsIdentity(
            [new Claim(ClaimTypes.Role, "Admin")],
            "Bearer"));
        var adminCtx = new AuthorizationHandlerContext([requirement], adminUser, resource: null);
        await handler.HandleAsync(adminCtx);
        Assert.True(adminCtx.HasSucceeded);
    }
}

public class AuthServiceTests
{
    [Fact]
    public async Task LoginAndRefresh_BlockInactiveOrUnconfirmedAccounts_AndRevokeAllClearsSessions()
    {
        await using var db = UnitTestIdentityHelpers.CreateIdentityDb();
        var userManager = UnitTestIdentityHelpers.CreateUserManagerMock();
        var roleManager = UnitTestIdentityHelpers.CreateRoleManagerMock();
        var notif = new Mock<INotificationClient>();
        var tokenService = new Mock<ITokenService>();

        var userId = Guid.NewGuid();
        var inactiveUser = new ApplicationUser
        {
            Id = userId,
            Email = "inactive@example.com",
            IsActive = false,
            EmailConfirmed = true
        };
        userManager.Setup(m => m.FindByEmailAsync("inactive@example.com")).ReturnsAsync(inactiveUser);

        var service = UnitTestIdentityHelpers.CreateAuthService(db, userManager, roleManager, notif, tokenService);

        var inactiveLogin = await service.LoginAsync(new LoginRequest
        {
            Email = "inactive@example.com",
            Password = "StrongPass#2026"
        });
        Assert.False(inactiveLogin.Success);
        tokenService.Verify(
            t => t.GenerateAccessTokenAsync(It.IsAny<ApplicationUser>(), It.IsAny<IList<string>>(), It.IsAny<IEnumerable<string>?>()),
            Times.Never);

        // RefreshTokenAsync must block inactive user
        db.Users.Add(inactiveUser);
        db.RefreshTokens.Add(new RefreshToken
        {
            Id = Guid.NewGuid(),
            UserId = userId,
            JwtId = "jti-1",
            Token = "rt-inactive",
            ExpiryDate = DateTime.UtcNow.AddDays(5),
            CreatedAt = DateTime.UtcNow
        });
        await db.SaveChangesAsync();

        var refreshInactive = await service.RefreshTokenAsync("rt-inactive");
        Assert.False(refreshInactive.Success);

        // RevokeTokenAsync vs RevokeAllTokensAsync on active user
        var activeId = Guid.NewGuid();
        var activeUser = new ApplicationUser { Id = activeId, Email = "active@example.com", IsActive = true, EmailConfirmed = false };
        db.Users.Add(activeUser);
        db.RefreshTokens.AddRange(
            new RefreshToken
            {
                Id = Guid.NewGuid(),
                UserId = activeId,
                JwtId = "jti-2",
                Token = "rt-unconfirmed",
                ExpiryDate = DateTime.UtcNow.AddDays(5),
                CreatedAt = DateTime.UtcNow
            },
            new RefreshToken
            {
                Id = Guid.NewGuid(),
                UserId = activeId,
                JwtId = "jti-3",
                Token = "rt-device-2",
                ExpiryDate = DateTime.UtcNow.AddDays(5),
                CreatedAt = DateTime.UtcNow
            });
        await db.SaveChangesAsync();

        var refreshUnconfirmed = await service.RefreshTokenAsync("rt-unconfirmed");
        Assert.False(refreshUnconfirmed.Success);

        var revokeOne = await service.RevokeTokenAsync("rt-unconfirmed", "127.0.0.1");
        Assert.True(revokeOne.Success);
        Assert.True((await db.RefreshTokens.SingleAsync(t => t.Token == "rt-unconfirmed")).IsRevoked);
        Assert.False((await db.RefreshTokens.SingleAsync(t => t.Token == "rt-device-2")).IsRevoked);

        var revokeAll = await service.RevokeAllTokensAsync(activeId, "127.0.0.1");
        Assert.True(revokeAll.Success);
        Assert.All(await db.RefreshTokens.Where(t => t.UserId == activeId).ToListAsync(), t => Assert.True(t.IsRevoked));
    }
}

public class EmailVerificationTests
{
    [Fact]
    public async Task VerifyEmailAsync_RejectsInvalidArgsInactiveUserAndFailedToken()
    {
        await using var db = UnitTestIdentityHelpers.CreateIdentityDb();
        var userManager = UnitTestIdentityHelpers.CreateUserManagerMock();
        var roleManager = UnitTestIdentityHelpers.CreateRoleManagerMock();
        var notif = new Mock<INotificationClient>();
        var service = UnitTestIdentityHelpers.CreateAuthService(db, userManager, roleManager, notif);

        // 1. Missing params
        var emptyRes = await service.VerifyEmailAsync(new VerifyEmailRequest { UserId = Guid.Empty, Token = "" });
        Assert.False(emptyRes.Success);

        // 2. Inactive user
        var uid = Guid.NewGuid();
        var inactiveUser = new ApplicationUser { Id = uid, Email = "x@example.com", IsActive = false, EmailConfirmed = false };
        userManager.Setup(m => m.FindByIdAsync(uid.ToString())).ReturnsAsync(inactiveUser);
        Assert.False((await service.VerifyEmailAsync(new VerifyEmailRequest { UserId = uid, Token = "tok" })).Success);

        // 3. Invalid or expired token
        var validUser = new ApplicationUser { Id = uid, Email = "x@example.com", IsActive = true, EmailConfirmed = false };
        userManager.Setup(m => m.FindByIdAsync(uid.ToString())).ReturnsAsync(validUser);
        userManager.Setup(m => m.ConfirmEmailAsync(validUser, "expired-tok"))
            .ReturnsAsync(IdentityResult.Failed(new IdentityError { Code = "InvalidToken", Description = "Token expired." }));

        var failedRes = await service.VerifyEmailAsync(new VerifyEmailRequest { UserId = uid, Token = "expired-tok" });
        Assert.False(failedRes.Success);
        Assert.False(validUser.EmailConfirmed);
    }
}

public class PasswordResetTests
{
    [Fact]
    public async Task ResetPasswordAsync_RejectsBadToken_AndRevokesAllRefreshTokensOnSuccess()
    {
        await using var db = UnitTestIdentityHelpers.CreateIdentityDb();
        var userManager = UnitTestIdentityHelpers.CreateUserManagerMock();
        var roleManager = UnitTestIdentityHelpers.CreateRoleManagerMock();
        var notif = new Mock<INotificationClient>();
        var service = UnitTestIdentityHelpers.CreateAuthService(db, userManager, roleManager, notif);

        var userId = Guid.NewGuid();
        var user = new ApplicationUser { Id = userId, Email = "reset@example.com", IsActive = true, EmailConfirmed = true };
        db.Users.Add(user);
        db.RefreshTokens.AddRange(
            new RefreshToken { Id = Guid.NewGuid(), UserId = userId, JwtId = "a", Token = "old-rt-1", ExpiryDate = DateTime.UtcNow.AddDays(3), CreatedAt = DateTime.UtcNow },
            new RefreshToken { Id = Guid.NewGuid(), UserId = userId, JwtId = "b", Token = "old-rt-2", ExpiryDate = DateTime.UtcNow.AddDays(3), CreatedAt = DateTime.UtcNow }
        );
        await db.SaveChangesAsync();

        userManager.Setup(m => m.FindByEmailAsync("reset@example.com")).ReturnsAsync(user);
        userManager.Setup(m => m.ResetPasswordAsync(user, "bad-token", "StrongPass#2026"))
            .ReturnsAsync(IdentityResult.Failed(new IdentityError { Code = "InvalidToken", Description = "Invalid reset token." }));
        userManager.Setup(m => m.ResetPasswordAsync(user, "good-token", "StrongPass#2026"))
            .ReturnsAsync(IdentityResult.Success);
        userManager.Setup(m => m.UpdateAsync(user)).ReturnsAsync(IdentityResult.Success);

        // Wrong token fails & keeps existing sessions untouched
        var badReset = await service.ResetPasswordAsync(new ResetPasswordRequest
        {
            Email = "reset@example.com",
            Token = "bad-token",
            NewPassword = "StrongPass#2026",
            ConfirmNewPassword = "StrongPass#2026"
        });
        Assert.False(badReset.Success);
        Assert.All(await db.RefreshTokens.Where(t => t.UserId == userId).ToListAsync(), t => Assert.False(t.IsRevoked));

        // Good token succeeds & revokes ALL active refresh tokens
        var goodReset = await service.ResetPasswordAsync(new ResetPasswordRequest
        {
            Email = "reset@example.com",
            Token = "good-token",
            NewPassword = "StrongPass#2026",
            ConfirmNewPassword = "StrongPass#2026"
        });
        Assert.True(goodReset.Success);
        Assert.All(await db.RefreshTokens.Where(t => t.UserId == userId).ToListAsync(), t => Assert.True(t.IsRevoked));
    }
}

public class PasswordPolicyTests
{
    [Fact]
    public async Task CommonPasswordValidator_AndDtoAttributes_RejectWeakPasswords()
    {
        var validator = new CommonPasswordValidator();
        var userManager = UnitTestIdentityHelpers.CreateUserManagerMock().Object;
        var user = new ApplicationUser { Email = "u@example.com" };

        var commonRes = await validator.ValidateAsync(userManager, user, "Password123!");
        Assert.False(commonRes.Succeeded);
        Assert.Contains(commonRes.Errors, e => e.Code == "CommonWeakPassword");

        var strongRes = await validator.ValidateAsync(userManager, user, "UniquePass#2026!");
        Assert.True(strongRes.Succeeded);

        var weakDto = new RegisterRequest
        {
            FullName = "Tester",
            Email = "t@example.com",
            Password = "Password123!",
            ConfirmPassword = "Password123!"
        };
        var results = new List<ValidationResult>();
        var isValid = Validator.TryValidateObject(weakDto, new ValidationContext(weakDto), results, validateAllProperties: true);
        Assert.False(isValid);
    }
}

public class EmailTemplateSecurityTests
{
    [Fact]
    public void AppOptionsAndTemplates_EnforceHttpsAndEncodeDynamicValues()
    {
        Assert.Throws<InvalidOperationException>(() =>
            AppOptions.ResolveFrontendBaseUrl("http://localhost:5173", null, isDevelopment: false));

        Assert.Throws<InvalidOperationException>(() =>
            AppOptions.ResolveFrontendBaseUrl(null, null, isDevelopment: false));

        var prodBase = AppOptions.ResolveFrontendBaseUrl("https://giveaid.example.org/", null, isDevelopment: false);
        Assert.Equal("https://giveaid.example.org", prodBase);

        var uid = Guid.NewGuid();
        var verifyUrl = AppOptions.BuildVerifyEmailUrl(prodBase, uid, "a+b/c=");
        Assert.Contains("token=a%2Bb%2Fc%3D", verifyUrl);

        var trackUrl = AppOptions.BuildDonationTrackUrl(prodBase, "GD-20261130-123456", "tok+/_=");
        Assert.StartsWith("https://giveaid.example.org/donations/track?code=GD-20261130-123456&token=", trackUrl);

        var resetHtml = MailKitEmailSender.BuildPasswordResetHtmlTemplate("\"><script>alert(1)</script>", verifyUrl);
        Assert.DoesNotContain("<script>", resetHtml);
        Assert.Contains("&lt;script&gt;alert(1)&lt;/script&gt;", resetHtml);
    }
}

public class DonationTrackingSecurityTests
{
    [Fact]
    public async Task TrackDonationAsync_RejectsTamperedToken_AndSerializesOnlyPublicFields()
    {
        await using var db = new DonationDbContext(
            new DbContextOptionsBuilder<DonationDbContext>().UseInMemoryDatabase(Guid.NewGuid().ToString()).Options);
        db.Causes.Add(new Cause { Id = 1, Name = "Child Nutrition", Slug = "child-nutrition", IsActive = true });
        await db.SaveChangesAsync();

        string? capturedToken = null;
        var notifMock = new Mock<Donation.Api.Services.Interfaces.INotificationClient>();
        notifMock
            .Setup(n => n.SendDonationThankYouEmailAsync(
                It.IsAny<string>(), It.IsAny<string>(), It.IsAny<string>(), It.IsAny<decimal>(), It.IsAny<decimal>(), It.IsAny<decimal>(),
                It.IsAny<string>(), It.IsAny<string?>(), It.IsAny<Guid?>(), It.IsAny<CancellationToken>()))
            .Callback<string, string, string, decimal, decimal, decimal, string, string?, Guid?, CancellationToken>(
                (_, _, _, _, _, _, _, tok, _, _) => capturedToken = tok)
            .ReturnsAsync(true);

        var service = new DonationService(
            db,
            notifMock.Object,
            NullLogger<DonationService>.Instance);

        var created = await service.ProcessDonationAsync(new DonateRequest
        {
            CauseId = 1,
            DonorName = "Private Name",
            DonorEmail = "private@example.com",
            DonorPhone = "0909999999",
            Notes = "Internal private note",
            Amount = 100m,
            CardHolderName = "PRIVATE NAME",
            CardNumber = "4242424242424242",
            ExpiryDate = "12/29",
            Cvv = "888"
        });

        Assert.True(created.Success);
        Assert.Null(typeof(Donation.Api.DTOs.Responses.DonationReceiptResponse).GetProperty("TrackingToken"));
        var receiptJson = JsonSerializer.Serialize(created.Data);
        Assert.DoesNotContain("trackingToken", receiptJson, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain(capturedToken!, receiptJson);
        var code = created.Data!.TransactionCode;
        var validToken = capturedToken!;

        // Slightly tampered token of identical length must fail constant-time hash comparison
        var tamperedToken = (validToken[0] == 'a' ? 'b' : 'a') + validToken[1..];
        var tamperedRes = await service.TrackDonationAsync(code, tamperedToken);
        Assert.False(tamperedRes.Success);

        // Valid token JSON contains ZERO PII strings
        var validRes = await service.TrackDonationAsync(code, validToken);
        Assert.True(validRes.Success);
        var json = JsonSerializer.Serialize(validRes.Data);
        Assert.DoesNotContain("Private Name", json);
        Assert.DoesNotContain("private@example.com", json);
        Assert.DoesNotContain("0909999999", json);
        Assert.DoesNotContain("Internal private note", json);
    }
}
