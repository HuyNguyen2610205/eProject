using System.Text.Json;
using GiveAid.Shared;
using GiveAid.Shared.Events;
using Identity.Api.Data;
using Identity.Api.Data.Entities;
using Identity.Api.DTOs.Requests;
using Identity.Api.Services.Implementations;
using Identity.Api.Services.Interfaces;
using MailKit.Security;
using MassTransit;
using MassTransit.Testing;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using Moq;
using Notification.Api.Configurations;
using Notification.Api.Consumers;
using Notification.Api.Data;
using Notification.Api.DTOs.Requests;
using Notification.Api.Services.Implementations;
using Notification.Api.Services.Interfaces;

namespace GiveAid.Tests;

public class P0SecurityTests
{
    private static AppIdentityDbContext CreateIdentityDb()
    {
        var options = new DbContextOptionsBuilder<AppIdentityDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        return new AppIdentityDbContext(options);
    }

    private static Mock<UserManager<ApplicationUser>> CreateUserManagerMock()
    {
        var store = new Mock<IUserStore<ApplicationUser>>();
        return new Mock<UserManager<ApplicationUser>>(
            store.Object, null!, null!, null!, null!, null!, null!, null!, null!);
    }

    private static Mock<RoleManager<ApplicationRole>> CreateRoleManagerMock()
    {
        var store = new Mock<IRoleStore<ApplicationRole>>();
        return new Mock<RoleManager<ApplicationRole>>(
            store.Object, null!, null!, null!, null!);
    }

    private static Mock<SignInManager<ApplicationUser>> CreateSignInManagerMock(
        Mock<UserManager<ApplicationUser>> userManagerMock)
    {
        var contextAccessor = new Mock<IHttpContextAccessor>();
        var claimsFactory = new Mock<IUserClaimsPrincipalFactory<ApplicationUser>>();
        return new Mock<SignInManager<ApplicationUser>>(
            userManagerMock.Object,
            contextAccessor.Object,
            claimsFactory.Object,
            null!, null!, null!, null!);
    }

    private static AuthService CreateAuthService(
        AppIdentityDbContext db,
        Mock<UserManager<ApplicationUser>> userManagerMock,
        Mock<RoleManager<ApplicationRole>> roleManagerMock,
        Mock<INotificationClient> notificationMock,
        Mock<ITokenService>? tokenServiceMock = null,
        Mock<SignInManager<ApplicationUser>>? signInManagerMock = null,
        string environmentName = "Development")
    {
        var envMock = new Mock<IWebHostEnvironment>();
        envMock.SetupGet(e => e.EnvironmentName).Returns(environmentName);

        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["RateLimiting:EmailActionPermitLimit"] = "3",
                ["RateLimiting:EmailActionWindowMinutes"] = "5"
            })
            .Build();

        var frontendUrl = environmentName == Environments.Development
            ? "http://localhost:5173"
            : "https://giveaid.example.org";

        var signInMock = signInManagerMock ?? CreateSignInManagerMock(userManagerMock);

        return new AuthService(
            userManagerMock.Object,
            signInMock.Object,
            roleManagerMock.Object,
            (tokenServiceMock ?? new Mock<ITokenService>()).Object,
            db,
            notificationMock.Object,
            envMock.Object,
            new MemoryCache(new MemoryCacheOptions()),
            Options.Create(new AppOptions { FrontendBaseUrl = frontendUrl }),
            config,
            NullLogger<AuthService>.Instance);
    }

    [Fact]
    public async Task RegisterAsync_DoesNotIssueTokens_AndPublishesVerificationWithUserId()
    {
        await using var db = CreateIdentityDb();
        var userManager = CreateUserManagerMock();
        var roleManager = CreateRoleManagerMock();
        var notification = new Mock<INotificationClient>();
        var tokenService = new Mock<ITokenService>();

        userManager.Setup(m => m.FindByEmailAsync("alice@example.com")).ReturnsAsync((ApplicationUser?)null);
        userManager.Setup(m => m.CreateAsync(It.IsAny<ApplicationUser>(), It.IsAny<string>())).ReturnsAsync(IdentityResult.Success);
        roleManager.Setup(r => r.RoleExistsAsync("User")).ReturnsAsync(true);
        userManager.Setup(m => m.AddToRoleAsync(It.IsAny<ApplicationUser>(), "User")).ReturnsAsync(IdentityResult.Success);
        userManager.Setup(m => m.GenerateEmailConfirmationTokenAsync(It.IsAny<ApplicationUser>())).ReturnsAsync("raw-verify-token");

        var service = CreateAuthService(db, userManager, roleManager, notification, tokenService);

        var result = await service.RegisterAsync(new RegisterRequest
        {
            FullName = "Alice Nguyen",
            Email = "alice@example.com",
            Password = "Password123!",
            ConfirmPassword = "Password123!"
        });

        Assert.True(result.Success);
        Assert.NotNull(result.Data);
        Assert.False(result.Data!.EmailConfirmed);
        Assert.True(result.Data.RequiresEmailVerification);

        var json = JsonSerializer.Serialize(result);
        Assert.DoesNotContain("AccessToken", json, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain("RefreshToken", json, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain("raw-verify-token", json, StringComparison.OrdinalIgnoreCase);

        tokenService.Verify(t => t.GenerateAccessTokenAsync(
            It.IsAny<ApplicationUser>(), It.IsAny<IList<string>>(), It.IsAny<IEnumerable<string>?>()), Times.Never);

        notification.Verify(n => n.SendVerificationEmailAsync(
            result.Data.UserId,
            "alice@example.com",
            "Alice Nguyen",
            "raw-verify-token",
            It.Is<string?>(url => url != null && url.StartsWith("http://localhost:5173/verify-email?") && url.Contains(result.Data.UserId.ToString())),
            false,
            It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public async Task LoginAsync_UnconfirmedEmail_BlocksLoginAndDoesNotIssueJwt()
    {
        await using var db = CreateIdentityDb();
        var userManager = CreateUserManagerMock();
        var roleManager = CreateRoleManagerMock();
        var notification = new Mock<INotificationClient>();
        var tokenService = new Mock<ITokenService>();

        var user = new ApplicationUser
        {
            Id = Guid.NewGuid(),
            Email = "unverified@example.com",
            IsActive = true,
            EmailConfirmed = false
        };

        var signInManager = CreateSignInManagerMock(userManager);
        userManager.Setup(m => m.FindByEmailAsync("unverified@example.com")).ReturnsAsync(user);
        signInManager.Setup(s => s.CheckPasswordSignInAsync(user, "ValidPass1!", true))
            .ReturnsAsync(Microsoft.AspNetCore.Identity.SignInResult.Success);

        var service = CreateAuthService(db, userManager, roleManager, notification, tokenService, signInManager);
        var res = await service.LoginAsync(new LoginRequest { Email = "unverified@example.com", Password = "ValidPass1!" });

        Assert.False(res.Success);
        Assert.Null(res.Data);
        Assert.Contains("EMAIL_NOT_CONFIRMED", res.Errors ?? new List<string>());
        tokenService.Verify(t => t.GenerateAccessTokenAsync(
            It.IsAny<ApplicationUser>(), It.IsAny<IList<string>>(), It.IsAny<IEnumerable<string>?>()), Times.Never);
    }

    [Fact]
    public async Task VerifyEmailAsync_ConfirmsValidAndRejectsAlreadyConfirmed()
    {
        await using var db = CreateIdentityDb();
        var userManager = CreateUserManagerMock();
        var roleManager = CreateRoleManagerMock();
        var notification = new Mock<INotificationClient>();

        var userId = Guid.NewGuid();
        var user = new ApplicationUser { Id = userId, Email = "bob@example.com", IsActive = true, EmailConfirmed = false };

        userManager.Setup(m => m.FindByIdAsync(userId.ToString())).ReturnsAsync(user);
        userManager.Setup(m => m.ConfirmEmailAsync(user, "valid-token")).ReturnsAsync(() =>
        {
            user.EmailConfirmed = true;
            return IdentityResult.Success;
        });
        userManager.Setup(m => m.UpdateAsync(user)).ReturnsAsync(IdentityResult.Success);
        userManager.Setup(m => m.UpdateSecurityStampAsync(user)).ReturnsAsync(IdentityResult.Success);

        var service = CreateAuthService(db, userManager, roleManager, notification);

        var ok = await service.VerifyEmailAsync(new VerifyEmailRequest { UserId = userId, Token = "valid-token" });
        Assert.True(ok.Success);

        var reuse = await service.VerifyEmailAsync(new VerifyEmailRequest { UserId = userId, Token = "valid-token" });
        Assert.False(reuse.Success);
        Assert.Contains("EMAIL_ALREADY_CONFIRMED", reuse.Errors ?? new List<string>());
    }

    [Fact]
    public async Task ResendAndForgotPassword_AntiEnumeration_NoTokenLeak_AndRateLimited()
    {
        await using var db = CreateIdentityDb();
        var userManager = CreateUserManagerMock();
        var roleManager = CreateRoleManagerMock();
        var notification = new Mock<INotificationClient>();

        var unconfirmedUser = new ApplicationUser
        {
            Id = Guid.NewGuid(),
            Email = "member@example.com",
            FullName = "Member",
            IsActive = true,
            EmailConfirmed = false
        };

        userManager.Setup(m => m.FindByEmailAsync("member@example.com")).ReturnsAsync(unconfirmedUser);
        userManager.Setup(m => m.FindByEmailAsync("missing@example.com")).ReturnsAsync((ApplicationUser?)null);
        userManager.Setup(m => m.GenerateEmailConfirmationTokenAsync(unconfirmedUser)).ReturnsAsync("secret-verify-tok");
        userManager.Setup(m => m.GeneratePasswordResetTokenAsync(unconfirmedUser)).ReturnsAsync("secret-reset-tok");

        var service = CreateAuthService(db, userManager, roleManager, notification);

        var resendExisting = await service.ResendVerificationEmailAsync(new ResendVerificationEmailRequest { Email = "member@example.com" });
        var resendMissing = await service.ResendVerificationEmailAsync(new ResendVerificationEmailRequest { Email = "missing@example.com" });

        Assert.True(resendExisting.Success);
        Assert.True(resendMissing.Success);
        Assert.Equal(resendExisting.Message, resendMissing.Message);

        var existingJson = JsonSerializer.Serialize(resendExisting);
        var missingJson = JsonSerializer.Serialize(resendMissing);
        Assert.Equal(existingJson, missingJson);
        Assert.DoesNotContain("secret-verify-tok", existingJson);
        Assert.DoesNotContain(unconfirmedUser.Id.ToString(), existingJson);

        // Exceed rate limit (permit limit = 3)
        await service.ResendVerificationEmailAsync(new ResendVerificationEmailRequest { Email = "member@example.com" });
        await service.ResendVerificationEmailAsync(new ResendVerificationEmailRequest { Email = "member@example.com" });
        var throttled = await service.ResendVerificationEmailAsync(new ResendVerificationEmailRequest { Email = "member@example.com" });
        Assert.False(throttled.Success);
        Assert.Contains("RATE_LIMITED", throttled.Errors ?? new List<string>());

        // ForgotPassword never leaks resetToken even in Development
        var forgotRes = await service.ForgotPasswordAsync(new ForgotPasswordRequest { Email = "member@example.com" });
        Assert.True(forgotRes.Success);
        var forgotJson = JsonSerializer.Serialize(forgotRes);
        Assert.DoesNotContain("secret-reset-tok", forgotJson);
        Assert.DoesNotContain("member@example.com", forgotJson);
    }

    [Fact]
    public void MailKitEmailSender_EnforcesTlsInProduction_AndBuildsFrontendLinksWithHtmlEncoding()
    {
        var prodEnv = new Mock<IHostEnvironment>();
        prodEnv.SetupGet(e => e.EnvironmentName).Returns(Environments.Production);

        var insecureProdSender = new MailKitEmailSender(
            Options.Create(new SmtpOptions
            {
                Host = "smtp.example.org",
                Port = 25,
                SenderEmail = "noreply@example.org",
                EnableSsl = false,
                EnableStartTls = false
            }),
            Options.Create(new AppOptions { FrontendBaseUrl = "https://giveaid.example.org" }),
            new ConfigurationBuilder().Build(),
            prodEnv.Object,
            NullLogger<MailKitEmailSender>.Instance);

        Assert.Throws<InvalidOperationException>(() => insecureProdSender.ValidateAndResolveSocketOption());

        var secureProdSender = new MailKitEmailSender(
            Options.Create(new SmtpOptions
            {
                Host = "smtp.example.org",
                Port = 587,
                SenderEmail = "noreply@example.org",
                EnableSsl = false,
                EnableStartTls = true
            }),
            Options.Create(new AppOptions { FrontendBaseUrl = "https://giveaid.example.org" }),
            new ConfigurationBuilder().Build(),
            prodEnv.Object,
            NullLogger<MailKitEmailSender>.Instance);

        Assert.Equal(SecureSocketOptions.StartTls, secureProdSender.ValidateAndResolveSocketOption());

        var uid = Guid.NewGuid();
        var verifyUrl = secureProdSender.ResolveVerificationLink(new SendVerificationEmailRequest
        {
            UserId = uid,
            Email = "user@example.org",
            Token = "tok+/=123"
        });
        Assert.StartsWith("https://giveaid.example.org/verify-email?", verifyUrl);
        Assert.Contains($"userId={uid}", verifyUrl);
        Assert.Contains("token=tok%2B%2F%3D123", verifyUrl);

        var resetUrl = secureProdSender.ResolvePasswordResetLink(new SendPasswordResetEmailRequest
        {
            Email = "user+test@example.org",
            Token = "rst+/=456"
        });
        Assert.StartsWith("https://giveaid.example.org/reset-password?", resetUrl);
        Assert.Contains("email=user%2Btest%40example.org", resetUrl);

        var html = MailKitEmailSender.BuildVerificationHtmlTemplate("<script>alert(1)</script>", verifyUrl!);
        Assert.DoesNotContain("<script>", html);
        Assert.Contains("&lt;script&gt;alert(1)&lt;/script&gt;", html);
    }

    [Fact]
    public async Task NotificationConsumers_HtmlEncodeDynamicUserInput()
    {
        var emailSenderMock = new Mock<IEmailSender>();
        emailSenderMock
            .Setup(x => x.SendEmailAsync(It.IsAny<EmailSendRequest>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(true);

        var protector = GiveAid.Shared.Security.AesGcmOutboxPayloadProtector.CreateForTests();
        var dbName = $"p0-notif-{Guid.NewGuid():N}";

        await using var provider = new ServiceCollection()
            .AddLogging()
            .AddDbContext<NotificationDbContext>(o => o.UseInMemoryDatabase(dbName))
            .AddSingleton(Options.Create(new NotificationRetentionOptions()))
            .AddSingleton(Options.Create(new NotificationDeduplicationOptions()))
            .AddScoped<INotificationDeduplicationStore, SqlNotificationDeduplicationStore>()
            .AddSingleton<GiveAid.Shared.Security.IOutboxPayloadProtector>(protector)
            .AddSingleton(emailSenderMock.Object)
            .AddMassTransitTestHarness(cfg =>
            {
                cfg.AddConsumer<QueryRepliedConsumer>();
            })
            .BuildServiceProvider(true);

        var harness = provider.GetRequiredService<ITestHarness>();
        await harness.Start();

        var msgId = Guid.NewGuid();
        var evtType = nameof(QueryRepliedEvent);
        await harness.Bus.Publish(new QueryRepliedEvent(
            protector.Protect("user@test.com", msgId, evtType, 1),
            protector.Protect("<img src=x onerror=alert(1)>", msgId, evtType, 1),
            protector.Protect("<b>Subject</b>", msgId, evtType, 1),
            protector.Protect("<script>evil()</script>", msgId, evtType, 1),
            DateTime.UtcNow), ctx => { ctx.MessageId = msgId; });

        Assert.True(await harness.Consumed.Any<QueryRepliedEvent>());

        emailSenderMock.Verify(
            x => x.SendEmailAsync(
                It.Is<EmailSendRequest>(r =>
                    !r.Body.Contains("<script>") &&
                    !r.Body.Contains("<img ") &&
                    r.Body.Contains("&lt;script&gt;evil()&lt;/script&gt;")),
                It.IsAny<CancellationToken>()),
            Times.Once);
    }
}
