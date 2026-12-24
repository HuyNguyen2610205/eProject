using System.Text.Json;
using Donation.Api.Data;
using Donation.Api.Data.Entities;
using Donation.Api.DTOs.Requests;
using Donation.Api.Services.Implementations;
using Donation.Api.Services.Interfaces;
using GiveAid.Shared;
using GiveAid.Shared.Events;
using Identity.Api.Configurations;
using Identity.Api.Data;
using Identity.Api.Data.Entities;
using Identity.Api.DTOs.Requests;
using Identity.Api.DTOs.Responses;
using Identity.Api.Services.Implementations;
using Identity.Api.Services.Interfaces;
using MassTransit;
using MassTransit.Testing;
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
using Notification.Api.Consumers;
using Notification.Api.Data;
using Notification.Api.DTOs.Requests;
using Notification.Api.Services.Implementations;
using Notification.Api.Services.Interfaces;

namespace GiveAid.Tests;

public class P1TechnicalTests
{
    private sealed class SequenceTransactionCodeGenerator(params string[] codes) : ITransactionCodeGenerator
    {
        private int _index;

        public string Generate()
        {
            var i = Math.Min(_index, codes.Length - 1);
            _index++;
            return codes[i];
        }
    }

    private sealed class SqliteException() : Exception("Simulated SQLite unique constraint failure")
    {
        public int SqliteErrorCode => 19;
    }

    private sealed class CollisionDonationDbContext(
        DbContextOptions<DonationDbContext> options,
        int failSaveCount) : DonationDbContext(options)
    {
        private int _failuresRemaining = failSaveCount;

        public override Task<int> SaveChangesAsync(CancellationToken cancellationToken = default)
        {
            if (_failuresRemaining > 0 &&
                ChangeTracker.Entries<Donation.Api.Data.Entities.Donation>().Any(e => e.State == EntityState.Added))
            {
                _failuresRemaining--;
                throw new DbUpdateException("UNIQUE constraint failed: Donations.TransactionCode", new SqliteException());
            }

            return base.SaveChangesAsync(cancellationToken);
        }
    }

    private static AppIdentityDbContext CreateIdentityDb() =>
        new(new DbContextOptionsBuilder<AppIdentityDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options);

    private static (AuthService Service, UserManager<ApplicationUser> UserManager, AppIdentityDbContext Db) BuildRealIdentityAuthService(
        Mock<ITokenService>? tokenServiceMock = null)
    {
        var services = new ServiceCollection();
        var dbName = Guid.NewGuid().ToString();
        services.AddDbContext<AppIdentityDbContext>(o => o.UseInMemoryDatabase(dbName));
        services.AddLogging();
        services.AddHttpContextAccessor();
        services.AddAuthentication();
        services.AddMemoryCache();

        services.AddIdentityCore<ApplicationUser>(options =>
            {
                options.Password.RequiredLength = PasswordPolicy.MinimumLength;
                options.Password.RequireDigit = true;
                options.Password.RequireLowercase = true;
                options.Password.RequireUppercase = true;
                options.Password.RequireNonAlphanumeric = true;
                options.User.RequireUniqueEmail = true;
                options.SignIn.RequireConfirmedEmail = true;
                options.Lockout.AllowedForNewUsers = true;
                options.Lockout.MaxFailedAccessAttempts = 5;
                options.Lockout.DefaultLockoutTimeSpan = TimeSpan.FromMinutes(5);
            })
            .AddRoles<ApplicationRole>()
            .AddEntityFrameworkStores<AppIdentityDbContext>()
            .AddSignInManager<SignInManager<ApplicationUser>>()
            .AddPasswordValidator<CommonPasswordValidator>()
            .AddDefaultTokenProviders();

        var provider = services.BuildServiceProvider();
        var db = provider.GetRequiredService<AppIdentityDbContext>();
        var userManager = provider.GetRequiredService<UserManager<ApplicationUser>>();
        var signInManager = provider.GetRequiredService<SignInManager<ApplicationUser>>();
        var roleManager = provider.GetRequiredService<RoleManager<ApplicationRole>>();

        var envMock = new Mock<IWebHostEnvironment>();
        envMock.SetupGet(e => e.EnvironmentName).Returns("Development");

        var tokMock = tokenServiceMock ?? CreateDefaultTokenServiceMock();

        var authService = new AuthService(
            userManager,
            signInManager,
            roleManager,
            tokMock.Object,
            db,
            new Mock<Identity.Api.Services.Interfaces.INotificationClient>().Object,
            envMock.Object,
            provider.GetRequiredService<IMemoryCache>(),
            Options.Create(new AppOptions { FrontendBaseUrl = "http://localhost:5173" }),
            new ConfigurationBuilder().Build(),
            NullLogger<AuthService>.Instance);

        return (authService, userManager, db);
    }

    private static Mock<ITokenService> CreateDefaultTokenServiceMock()
    {
        var tok = new Mock<ITokenService>();
        tok.Setup(t => t.GenerateAccessTokenAsync(
                It.IsAny<ApplicationUser>(),
                It.IsAny<IList<string>>(),
                It.IsAny<IEnumerable<string>?>()))
            .ReturnsAsync(() => ("jwt." + Guid.NewGuid().ToString("N"), DateTime.UtcNow.AddMinutes(15), Guid.NewGuid().ToString("N")));

        tok.Setup(t => t.GenerateRefreshToken(It.IsAny<Guid>(), It.IsAny<string>(), It.IsAny<string?>()))
            .Returns((Guid uid, string jti, string? ip) => new RefreshToken
            {
                Id = Guid.NewGuid(),
                UserId = uid,
                JwtId = jti,
                Token = "rt-" + Guid.NewGuid().ToString("N"),
                CreatedAt = DateTime.UtcNow,
                ExpiryDate = DateTime.UtcNow.AddDays(7),
                CreatedByIp = ip
            });

        return tok;
    }

    [Fact]
    public async Task LoginAsync_AccountLockout_LocksAfterFiveFailures_AndResetsOnValidLogin()
    {
        var (authService, userManager, db) = BuildRealIdentityAuthService();

        var user = new ApplicationUser
        {
            Id = Guid.NewGuid(),
            UserName = "lockout@example.com",
            Email = "lockout@example.com",
            FullName = "Lockout Tester",
            EmailConfirmed = true,
            IsActive = true
        };
        var createRes = await userManager.CreateAsync(user, "StrongPass#2026");
        Assert.True(createRes.Succeeded);

        // 4 lần sai -> báo sai mật khẩu, chưa khóa
        for (var i = 0; i < 4; i++)
        {
            var attempt = await authService.LoginAsync(new LoginRequest
            {
                Email = "lockout@example.com",
                Password = "WrongPassword#1"
            });
            Assert.False(attempt.Success);
            Assert.DoesNotContain("ACCOUNT_LOCKED", attempt.Errors ?? []);
        }

        // Lần sai thứ 5 -> bị Lockout
        var fifth = await authService.LoginAsync(new LoginRequest
        {
            Email = "lockout@example.com",
            Password = "WrongPassword#1"
        });
        Assert.False(fifth.Success);
        Assert.Contains("ACCOUNT_LOCKED", fifth.Errors ?? []);

        // Ngay cả mật khẩu đúng vẫn bị từ chối trong thời gian Lockout
        var whileLocked = await authService.LoginAsync(new LoginRequest
        {
            Email = "lockout@example.com",
            Password = "StrongPass#2026"
        });
        Assert.False(whileLocked.Success);
        Assert.Contains("ACCOUNT_LOCKED", whileLocked.Errors ?? []);

        // Hết thời gian Lockout -> đăng nhập đúng sẽ reset AccessFailedCount về 0
        await userManager.SetLockoutEndDateAsync(user, DateTimeOffset.UtcNow.AddMinutes(-1));
        var validLogin = await authService.LoginAsync(new LoginRequest
        {
            Email = "lockout@example.com",
            Password = "StrongPass#2026"
        });
        Assert.True(validLogin.Success);
        Assert.NotNull(validLogin.Data);
        Assert.Equal(0, await userManager.GetAccessFailedCountAsync(user));

        await db.DisposeAsync();
    }

    [Theory]
    [InlineData("Ab1!abc", false)]         // < 8 ký tự
    [InlineData("alllower1!", false)]      // thiếu chữ hoa
    [InlineData("ALLUPPER1!", false)]      // thiếu chữ thường
    [InlineData("NoDigitsHere!", false)]   // thiếu chữ số
    [InlineData("NoSpecialChar1A", false)] // thiếu ký tự đặc biệt
    [InlineData("Password123!", false)]    // nằm trong danh sách mật khẩu phổ biến
    [InlineData("StrongPass#2026", true)]  // hợp lệ
    public void PasswordPolicy_EnforcesConsistentRules(string password, bool expectedValid)
    {
        var actual = PasswordPolicy.IsStrongPassword(password, out var err);
        Assert.Equal(expectedValid, actual);
        if (expectedValid)
        {
            Assert.Null(err);
        }
        else
        {
            Assert.False(string.IsNullOrWhiteSpace(err));
        }
    }

    [Fact]
    public async Task RefreshTokenAsync_DetectsReuse_RevokesAllUserTokens_AndSupportsCookieOnlyRefresh()
    {
        var (authService, userManager, db) = BuildRealIdentityAuthService();

        var user = new ApplicationUser
        {
            Id = Guid.NewGuid(),
            UserName = "cookie@example.com",
            Email = "cookie@example.com",
            FullName = "Cookie Tester",
            EmailConfirmed = true,
            IsActive = true
        };
        Assert.True((await userManager.CreateAsync(user, "StrongPass#2026")).Succeeded);

        var login = await authService.LoginAsync(new LoginRequest
        {
            Email = "cookie@example.com",
            Password = "StrongPass#2026"
        });
        Assert.True(login.Success);
        var refresh1 = login.Data!.RefreshToken!;

        // RefreshToken phải ẩn khỏi JSON response khi serialize trả frontend
        var serializedLogin = JsonSerializer.Serialize(login.Data);
        Assert.DoesNotContain(refresh1, serializedLogin);
        Assert.DoesNotContain("\"RefreshToken\":", serializedLogin, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("RefreshTokenExpiresAt", serializedLogin);

        // Silent refresh chỉ bằng HttpOnly Cookie (không gửi accessToken cũ)
        var rotated = await authService.RefreshTokenAsync(refresh1, accessToken: null, ipAddress: "127.0.0.1");
        Assert.True(rotated.Success);
        var refresh2 = rotated.Data!.RefreshToken!;
        Assert.NotEqual(refresh1, refresh2);

        // Tái sử dụng refresh1 -> phát hiện TOKEN_REUSE_DETECTED & thu hồi toàn bộ token đang hoạt động (bao gồm refresh2)
        var reuseAttempt = await authService.RefreshTokenAsync(refresh1, accessToken: null, ipAddress: "127.0.0.1");
        Assert.False(reuseAttempt.Success);
        Assert.Contains("TOKEN_REUSE_DETECTED", reuseAttempt.Errors ?? []);

        var tokensAfterReuse = await db.RefreshTokens.Where(t => t.UserId == user.Id).ToListAsync();
        Assert.All(tokensAfterReuse, t => Assert.False(t.IsActive));
        Assert.True(tokensAfterReuse.Single(t => t.Token == refresh2).IsRevoked);

        // Thử dùng refresh2 sau sự cố reuse -> bị từ chối
        var revokedAttempt = await authService.RefreshTokenAsync(refresh2, accessToken: null, ipAddress: "127.0.0.1");
        Assert.False(revokedAttempt.Success);

        await db.DisposeAsync();
    }

    [Fact]
    public void CsrfTokenService_ValidatesSignedTokens_AndAllowedOrigins()
    {
        var envMock = new Mock<IWebHostEnvironment>();
        envMock.SetupGet(e => e.EnvironmentName).Returns("Production");

        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Cors:AllowedOrigins:0"] = "https://giveaid.example.org"
            })
            .Build();

        var csrf = new CsrfTokenService(
            Options.Create(new JwtOptions { Secret = "SuperLongProductionSigningKeyForTests123456!" }),
            Options.Create(new AppOptions { FrontendBaseUrl = "https://giveaid.example.org" }),
            config,
            envMock.Object);

        var token = csrf.GenerateToken();
        Assert.True(csrf.ValidateToken(token, token));
        Assert.False(csrf.ValidateToken(token, token + "tamper"));
        Assert.False(csrf.ValidateToken(token, null));
        Assert.False(csrf.ValidateToken("fake.nonce", "fake.nonce"));

        var validHttpContext = new DefaultHttpContext();
        validHttpContext.Request.Scheme = "https";
        validHttpContext.Request.Host = new HostString("api.giveaid.example.org");
        validHttpContext.Request.Headers.Origin = "https://giveaid.example.org";
        Assert.True(csrf.ValidateOriginOrReferer(validHttpContext.Request));

        var evilHttpContext = new DefaultHttpContext();
        evilHttpContext.Request.Scheme = "https";
        evilHttpContext.Request.Host = new HostString("api.giveaid.example.org");
        evilHttpContext.Request.Headers.Origin = "https://evil-attacker.test";
        Assert.False(csrf.ValidateOriginOrReferer(evilHttpContext.Request));
    }

    [Theory]
    [InlineData("4242 4242 4242 4242", "12/29", "888", true)]
    [InlineData("4242424242420000", "12/29", "1234", true)]
    [InlineData("4242424242424243", "12/29", "888", false)] // sai Luhn checksum
    [InlineData("424242424242424", "12/29", "888", false)]  // không đủ 16 chữ số
    [InlineData("4242 4242 4242 4242", "01/20", "888", false)] // thẻ hết hạn
    [InlineData("4242 4242 4242 4242", "13/29", "888", false)] // tháng không hợp lệ
    [InlineData("4242 4242 4242 4242", "12/29", "12", false)]  // CVV quá ngắn
    [InlineData("4242 4242 4242 4242", "12/29", "abc", false)] // CVV không phải số
    public void CardValidationHelper_ValidatesLuhnExpiryAndCvv(
        string cardNumber, string expiry, string cvv, bool expectedValid)
    {
        var fixedUtc = new DateTime(2026, 11, 15, 0, 0, 0, DateTimeKind.Utc);
        var actual = CardValidationHelper.IsValidLuhn(cardNumber)
            && CardValidationHelper.IsValidExpiryDate(expiry, fixedUtc)
            && CardValidationHelper.IsValidCvv(cvv);
        Assert.Equal(expectedValid, actual);
        if (expectedValid)
        {
            var nextYear = new DateTime(2030, 1, 1, 0, 0, 0, DateTimeKind.Utc);
            Assert.True(CardValidationHelper.IsValidExpiryDate(expiry, nextYear.AddTicks(-1)));
            Assert.False(CardValidationHelper.IsValidExpiryDate(expiry, nextYear));

            var march = new DateTime(2028, 3, 1, 0, 0, 0, DateTimeKind.Utc);
            Assert.True(CardValidationHelper.IsValidExpiryDate("02/28", march.AddMilliseconds(-1)));
            Assert.True(CardValidationHelper.IsValidExpiryDate("02/28", march.AddTicks(-1)));
            Assert.False(CardValidationHelper.IsValidExpiryDate("02/28", march));
        }
    }

    [Fact]
    public async Task DonationService_RetriesOnUniqueConstraintCollision_AndReplaysIdempotencyKey()
    {
        var options = new DbContextOptionsBuilder<DonationDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;

        // Fail 2 lần đầu do đụng UNIQUE TransactionCode, lần 3 thành công
        await using var db = new CollisionDonationDbContext(options, failSaveCount: 2);
        db.Causes.Add(new Donation.Api.Data.Entities.Cause
        {
            Id = 10,
            Name = "Clean Water",
            Slug = "clean-water",
            IsActive = true,
            ApprovalStatus = "Approved"
        });
        await db.SaveChangesAsync();

        var notifMock = new Mock<Donation.Api.Services.Interfaces.INotificationClient>();
        var generator = new SequenceTransactionCodeGenerator("GD-20261130-111111", "GD-20261130-111111", "GD-20261130-333333");
        var service = new DonationService(db, notifMock.Object, NullLogger<DonationService>.Instance, generator);

        var request = new DonateRequest
        {
            CauseId = 10,
            DonorName = "Tran Van B",
            DonorEmail = "tranb@example.com",
            Amount = 75m,
            CardHolderName = "TRAN VAN B",
            CardNumber = "4242424242424242",
            ExpiryDate = "12/29",
            Cvv = "888",
            IdempotencyKey = "idem-req-001"
        };

        var userId = Guid.NewGuid();
        var first = await service.ProcessDonationAsync(request, userId);

        Assert.True(first.Success);
        Assert.Equal("GD-20261130-333333", first.Data!.TransactionCode);
        Assert.Equal(1, await db.Donations.CountAsync());

        // Gửi lại cùng IdempotencyKey -> trả lại giao dịch cũ, không tạo giao dịch thứ 2
        var replay = await service.ProcessDonationAsync(request, userId);
        Assert.True(replay.Success);
        Assert.Equal(first.Data.Id, replay.Data!.Id);
        Assert.Equal(1, await db.Donations.CountAsync());

        // Vượt quá 5 lần trùng liên tiếp -> trả lỗi sạch và không lưu rác DB
        await using var alwaysCollideDb = new CollisionDonationDbContext(
            new DbContextOptionsBuilder<DonationDbContext>().UseInMemoryDatabase(Guid.NewGuid().ToString()).Options,
            failSaveCount: 10);
        alwaysCollideDb.Causes.Add(new Donation.Api.Data.Entities.Cause { Id = 11, Name = "Edu", Slug = "edu", IsActive = true, ApprovalStatus = "Approved" });
        await alwaysCollideDb.SaveChangesAsync();

        var failService = new DonationService(
            alwaysCollideDb,
            notifMock.Object,
            NullLogger<DonationService>.Instance,
            new SequenceTransactionCodeGenerator("GD-20261130-999999"));
        var exhausted = await failService.ProcessDonationAsync(new DonateRequest
        {
            CauseId = 11,
            DonorName = "Fail",
            DonorEmail = "fail@example.com",
            Amount = 20m,
            CardHolderName = "FAIL",
            CardNumber = "4242424242424242",
            ExpiryDate = "12/29",
            Cvv = "888"
        });
        Assert.False(exhausted.Success);
        Assert.Equal(0, await alwaysCollideDb.Donations.CountAsync());
    }

    [Fact]
    public async Task NotificationConsumer_DeduplicatesRepeatedMessageId_AndThrowsOnDeliveryFailure()
    {
        var emailSenderMock = new Mock<IEmailSender>();
        emailSenderMock
            .SetupSequence(x => x.SendEmailAsync(It.IsAny<EmailSendRequest>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(true)
            .ReturnsAsync(false);

        var protector = GiveAid.Shared.Security.AesGcmOutboxPayloadProtector.CreateForTests();
        var dbName = $"p1-notif-{Guid.NewGuid():N}";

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

        var sharedMessageId = Guid.NewGuid();
        var evtType = nameof(QueryRepliedEvent);
        var evt = new QueryRepliedEvent(
            protector.Protect("user@example.com", sharedMessageId, evtType, 1),
            protector.Protect("Alice", sharedMessageId, evtType, 1),
            protector.Protect("Support Question", sharedMessageId, evtType, 1),
            protector.Protect("Here is our reply.", sharedMessageId, evtType, 1),
            DateTime.UtcNow);

        // Publish hai lần cùng MessageId -> Consumer chỉ gửi email 1 lần nhờ idempotency
        await harness.Bus.Publish(evt, ctx => ctx.MessageId = sharedMessageId);
        Assert.True(await harness.Consumed.Any<QueryRepliedEvent>());

        await harness.Bus.Publish(evt, ctx => ctx.MessageId = sharedMessageId);
        await Task.Delay(200);

        emailSenderMock.Verify(
            x => x.SendEmailAsync(It.IsAny<EmailSendRequest>(), It.IsAny<CancellationToken>()),
            Times.Once);

        // MessageId mới nhưng emailSender trả về false -> Consumer fault (đẩy vào _error / retry)
        var failMessageId = Guid.NewGuid();
        var failEvt = new QueryRepliedEvent(
            protector.Protect("user@example.com", failMessageId, evtType, 1),
            protector.Protect("Alice", failMessageId, evtType, 1),
            protector.Protect("Support Question", failMessageId, evtType, 1),
            protector.Protect("Here is our reply.", failMessageId, evtType, 1),
            DateTime.UtcNow);
        await harness.Bus.Publish(failEvt, ctx => ctx.MessageId = failMessageId);
        Assert.True(await harness.Consumed.Any<QueryRepliedEvent>(x => x.Exception != null));
    }
}
