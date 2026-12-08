using System.Collections.Concurrent;
using GiveAid.Shared;
using Identity.Api.Data;
using Identity.Api.Data.Entities;
using Identity.Api.Services.Implementations;
using MassTransit;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.FileProviders;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using Moq;
using Notification.Api.Configurations;
using Notification.Api.Consumers;
using Notification.Api.Data;
using Notification.Api.Data.Entities;
using Notification.Api.DTOs.Requests;
using Notification.Api.Services.Implementations;
using Notification.Api.Services.Interfaces;

namespace GiveAid.Tests;

public sealed class V24ClosureTests
{
    private sealed class TestHostEnvironment(string environmentName) : IHostEnvironment
    {
        public string EnvironmentName { get; set; } = environmentName;
        public string ApplicationName { get; set; } = "GiveAid.Tests";
        public string ContentRootPath { get; set; } = AppContext.BaseDirectory;
        public IFileProvider ContentRootFileProvider { get; set; } = new NullFileProvider();
    }

    private sealed class CapturingLogger : ILogger
    {
        public ConcurrentQueue<string> Messages { get; } = new();

        public IDisposable? BeginScope<TState>(TState state) where TState : notnull => null;
        public bool IsEnabled(LogLevel logLevel) => true;

        public void Log<TState>(
            LogLevel logLevel,
            EventId eventId,
            TState state,
            Exception? exception,
            Func<TState, Exception?, string> formatter)
        {
            Messages.Enqueue($"[{logLevel}] {formatter(state, exception)}");
        }
    }

    private static async Task<(ServiceProvider Provider, CapturingLogger Logger)> BuildIdentityProviderAsync(string dbName)
    {
        var services = new ServiceCollection();
        services.AddLogging();
        services.AddDataProtection();
        services.AddDbContext<AppIdentityDbContext>(o => o.UseInMemoryDatabase(dbName));
        services.AddIdentityCore<ApplicationUser>(options =>
            {
                options.Password.RequireDigit = true;
                options.Password.RequireLowercase = true;
                options.Password.RequireUppercase = true;
                options.Password.RequireNonAlphanumeric = true;
                options.Password.RequiredLength = 8;
                options.User.RequireUniqueEmail = true;
            })
            .AddRoles<ApplicationRole>()
            .AddEntityFrameworkStores<AppIdentityDbContext>()
            .AddDefaultTokenProviders();

        var provider = services.BuildServiceProvider(validateScopes: true);
        await using var scope = provider.CreateAsyncScope();
        var roleMgr = scope.ServiceProvider.GetRequiredService<RoleManager<ApplicationRole>>();
        await roleMgr.CreateAsync(new ApplicationRole("Admin", "Administrator"));
        await roleMgr.CreateAsync(new ApplicationRole("User", "Default user"));

        return (provider, new CapturingLogger());
    }

    [Fact]
    public async Task ProductionAdminBootstrapper_RejectsMissingCredentials_AndBlocksDemoEmailOutsideDevelopment()
    {
        var dbName = $"v24-bootstrap-guard-{Guid.NewGuid():N}";
        await using var tuple = await BuildIdentityProviderDisposableAsync(dbName);

        await using var scope = tuple.Provider.CreateAsyncScope();
        var emptyConfig = new ConfigurationBuilder().Build();

        var missingCode = await ProductionAdminBootstrapper.BootstrapAsync(
            scope.ServiceProvider,
            emptyConfig,
            new TestHostEnvironment("Production"),
            tuple.Logger);
        Assert.Equal(1, missingCode);

        foreach (var blockedEnv in new[] { "Production", "Staging" })
        {
            var demoConfig = new ConfigurationBuilder()
                .AddInMemoryCollection(new Dictionary<string, string?>
                {
                    ["BOOTSTRAP_ADMIN_EMAIL"] = "admin@eproject.com",
                    ["BOOTSTRAP_ADMIN_PASSWORD"] = "StrongOpsPass#2026!"
                })
                .Build();

            var blockedCode = await ProductionAdminBootstrapper.BootstrapAsync(
                scope.ServiceProvider,
                demoConfig,
                new TestHostEnvironment(blockedEnv),
                tuple.Logger);
            Assert.Equal(1, blockedCode);
        }

        var userMgr = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
        Assert.Null(await userMgr.FindByEmailAsync("admin@eproject.com"));
    }

    [Fact]
    public async Task ProductionAdminBootstrapper_CreatesConfirmedActiveAdmin_IsIdempotent_AndNeverLogsPassword()
    {
        var dbName = $"v24-bootstrap-ok-{Guid.NewGuid():N}";
        await using var tuple = await BuildIdentityProviderDisposableAsync(dbName);
        const string opsEmail = "ops-admin@giveaid.org";
        const string initialPass = "SecretBootstrap#2026!Vault";
        const string rotatedAttemptPass = "DifferentSecret#9999!Alt";

        await using (var scope1 = tuple.Provider.CreateAsyncScope())
        {
            var config1 = new ConfigurationBuilder()
                .AddInMemoryCollection(new Dictionary<string, string?>
                {
                    ["BOOTSTRAP_ADMIN_EMAIL"] = opsEmail,
                    ["BOOTSTRAP_ADMIN_PASSWORD"] = initialPass,
                    ["BOOTSTRAP_ADMIN_FULLNAME"] = "Ops Root Admin"
                })
                .Build();

            var code1 = await ProductionAdminBootstrapper.BootstrapAsync(
                scope1.ServiceProvider,
                config1,
                new TestHostEnvironment("Production"),
                tuple.Logger);
            Assert.Equal(0, code1);
        }

        // Re-running bootstrap for existing email MUST succeed without deleting or overwriting existing password
        await using (var scope2 = tuple.Provider.CreateAsyncScope())
        {
            var config2 = new ConfigurationBuilder()
                .AddInMemoryCollection(new Dictionary<string, string?>
                {
                    ["BOOTSTRAP_ADMIN_EMAIL"] = opsEmail,
                    ["BOOTSTRAP_ADMIN_PASSWORD"] = rotatedAttemptPass
                })
                .Build();

            var code2 = await ProductionAdminBootstrapper.BootstrapAsync(
                scope2.ServiceProvider,
                config2,
                new TestHostEnvironment("Production"),
                tuple.Logger);
            Assert.Equal(0, code2);
        }

        await using var verifyScope = tuple.Provider.CreateAsyncScope();
        var userMgr = verifyScope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
        var created = await userMgr.FindByEmailAsync(opsEmail);
        Assert.NotNull(created);
        Assert.True(created!.EmailConfirmed);
        Assert.True(created.IsActive);
        Assert.True(await userMgr.IsInRoleAsync(created, "Admin"));
        Assert.True(await userMgr.CheckPasswordAsync(created, initialPass));
        Assert.False(await userMgr.CheckPasswordAsync(created, rotatedAttemptPass));

        Assert.DoesNotContain(tuple.Logger.Messages, m => m.Contains(initialPass, StringComparison.Ordinal));
        Assert.DoesNotContain(tuple.Logger.Messages, m => m.Contains(rotatedAttemptPass, StringComparison.Ordinal));
    }

    [Fact]
    public async Task Heartbeat_OnLeaseLost_CancelsActionImmediately_AndNeverCommitsSuccessOrFailure()
    {
        var store = new Mock<INotificationDeduplicationStore>();
        var leaseId = Guid.NewGuid();
        store.SetupGet(s => s.LeaseDuration).Returns(TimeSpan.FromMilliseconds(180));
        store.SetupGet(s => s.LeaseSafetyMargin).Returns(TimeSpan.FromMilliseconds(60));
        store.SetupGet(s => s.RenewalMaxTransientRetries).Returns(3);
        store.SetupGet(s => s.RenewalBackoffBase).Returns(TimeSpan.FromMilliseconds(5));
        store.SetupGet(s => s.MaxDeliveryAttempts).Returns(4);
        store.Setup(s => s.TryAcquireAsync(It.IsAny<Guid>(), It.IsAny<string>(), It.IsAny<Guid?>(), It.IsAny<DateTime?>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(LeaseAcquisitionResult.Acquired(leaseId, 1));
        store.Setup(s => s.RenewLeaseAsync(It.IsAny<Guid>(), It.IsAny<string>(), leaseId, It.IsAny<DateTime?>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(LeaseMutationOutcome.LeaseLost);

        var ctx = new Mock<ConsumeContext<object>>();
        ctx.SetupGet(c => c.MessageId).Returns(Guid.NewGuid());
        ctx.SetupGet(c => c.CancellationToken).Returns(CancellationToken.None);

        var canceledObserved = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);

        var ex = await Assert.ThrowsAsync<LeaseLostException>(() =>
            ConsumerIdempotencyHelper.ExecuteIdempotentlyAsync(
                ctx.Object,
                store.Object,
                NullLogger.Instance,
                "TestConsumer",
                async ct =>
                {
                    try
                    {
                        await Task.Delay(TimeSpan.FromSeconds(10), ct);
                        return true;
                    }
                    catch (OperationCanceledException)
                    {
                        canceledObserved.TrySetResult();
                        throw;
                    }
                }));

        Assert.Equal("LEASE_LOST", ex.ReasonCode);
        await canceledObserved.Task.WaitAsync(TimeSpan.FromSeconds(3));
        store.Verify(s => s.MarkSucceededAsync(It.IsAny<Guid>(), It.IsAny<string>(), It.IsAny<Guid>(), It.IsAny<DateTime?>(), It.IsAny<CancellationToken>()), Times.Never);
        store.Verify(s => s.MarkFailedAsync(It.IsAny<Guid>(), It.IsAny<string>(), It.IsAny<Guid>(), It.IsAny<string>(), It.IsAny<bool>(), It.IsAny<DateTime?>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Fact]
    public async Task Heartbeat_RecoversOnTransientRenewalTimeout_WithinRetryBudget()
    {
        var store = new Mock<INotificationDeduplicationStore>();
        var leaseId = Guid.NewGuid();
        var renewCalls = 0;
        var recoveredSignal = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);

        store.SetupGet(s => s.LeaseDuration).Returns(TimeSpan.FromMilliseconds(360));
        store.SetupGet(s => s.LeaseSafetyMargin).Returns(TimeSpan.FromMilliseconds(90));
        store.SetupGet(s => s.RenewalMaxTransientRetries).Returns(3);
        store.SetupGet(s => s.RenewalBackoffBase).Returns(TimeSpan.FromMilliseconds(10));
        store.SetupGet(s => s.MaxDeliveryAttempts).Returns(4);
        store.Setup(s => s.TryAcquireAsync(It.IsAny<Guid>(), It.IsAny<string>(), It.IsAny<Guid?>(), It.IsAny<DateTime?>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(LeaseAcquisitionResult.Acquired(leaseId, 1));
        store.Setup(s => s.RenewLeaseAsync(It.IsAny<Guid>(), It.IsAny<string>(), leaseId, It.IsAny<DateTime?>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(() =>
            {
                var n = Interlocked.Increment(ref renewCalls);
                if (n == 1)
                {
                    throw new TimeoutException("Transient SQL timeout during renewal.");
                }

                recoveredSignal.TrySetResult();
                return LeaseMutationOutcome.Updated;
            });
        store.Setup(s => s.MarkSucceededAsync(It.IsAny<Guid>(), It.IsAny<string>(), leaseId, It.IsAny<DateTime?>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(LeaseMutationOutcome.Updated);

        var ctx = new Mock<ConsumeContext<object>>();
        ctx.SetupGet(c => c.MessageId).Returns(Guid.NewGuid());
        ctx.SetupGet(c => c.CancellationToken).Returns(CancellationToken.None);

        await ConsumerIdempotencyHelper.ExecuteIdempotentlyAsync(
            ctx.Object,
            store.Object,
            NullLogger.Instance,
            "TestConsumer",
            async ct =>
            {
                await recoveredSignal.Task.WaitAsync(TimeSpan.FromSeconds(3), ct);
                return true;
            });

        Assert.True(renewCalls >= 2);
        store.Verify(s => s.MarkSucceededAsync(It.IsAny<Guid>(), "TestConsumer", leaseId, It.IsAny<DateTime?>(), It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public async Task Heartbeat_ExhaustsTransientRetries_FailsClosedAndCancelsAction()
    {
        var store = new Mock<INotificationDeduplicationStore>();
        var leaseId = Guid.NewGuid();
        var renewCalls = 0;

        store.SetupGet(s => s.LeaseDuration).Returns(TimeSpan.FromMilliseconds(210));
        store.SetupGet(s => s.LeaseSafetyMargin).Returns(TimeSpan.FromMilliseconds(70));
        store.SetupGet(s => s.RenewalMaxTransientRetries).Returns(2);
        store.SetupGet(s => s.RenewalBackoffBase).Returns(TimeSpan.FromMilliseconds(8));
        store.SetupGet(s => s.MaxDeliveryAttempts).Returns(4);
        store.Setup(s => s.TryAcquireAsync(It.IsAny<Guid>(), It.IsAny<string>(), It.IsAny<Guid?>(), It.IsAny<DateTime?>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(LeaseAcquisitionResult.Acquired(leaseId, 1));
        store.Setup(s => s.RenewLeaseAsync(It.IsAny<Guid>(), It.IsAny<string>(), leaseId, It.IsAny<DateTime?>(), It.IsAny<CancellationToken>()))
            .ThrowsAsync(new TimeoutException("Persistent DB outage."))
            .Callback(() => Interlocked.Increment(ref renewCalls));

        var ctx = new Mock<ConsumeContext<object>>();
        ctx.SetupGet(c => c.MessageId).Returns(Guid.NewGuid());
        ctx.SetupGet(c => c.CancellationToken).Returns(CancellationToken.None);

        var actionCanceled = false;
        var ex = await Assert.ThrowsAsync<LeaseLostException>(() =>
            ConsumerIdempotencyHelper.ExecuteIdempotentlyAsync(
                ctx.Object,
                store.Object,
                NullLogger.Instance,
                "TestConsumer",
                async ct =>
                {
                    try
                    {
                        await Task.Delay(TimeSpan.FromSeconds(10), ct);
                        return true;
                    }
                    catch (OperationCanceledException)
                    {
                        actionCanceled = true;
                        throw;
                    }
                }));

        Assert.True(actionCanceled);
        Assert.Contains(ex.ReasonCode, new[] { "RENEWAL_TRANSIENT_EXHAUSTED", "LEASE_SAFETY_MARGIN_EXCEEDED" });
        Assert.True(renewCalls >= 1 && renewCalls <= 3, $"Expected bounded renewal attempts, got {renewCalls}.");
        store.Verify(s => s.MarkSucceededAsync(It.IsAny<Guid>(), It.IsAny<string>(), It.IsAny<Guid>(), It.IsAny<DateTime?>(), It.IsAny<CancellationToken>()), Times.Never);
        store.Verify(s => s.MarkFailedAsync(It.IsAny<Guid>(), It.IsAny<string>(), It.IsAny<Guid>(), It.IsAny<string>(), It.IsAny<bool>(), It.IsAny<DateTime?>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Fact]
    public async Task Heartbeat_PermanentRenewalException_FailsClosedImmediatelyWithoutRetry()
    {
        var store = new Mock<INotificationDeduplicationStore>();
        var leaseId = Guid.NewGuid();
        var renewCalls = 0;

        store.SetupGet(s => s.LeaseDuration).Returns(TimeSpan.FromMilliseconds(240));
        store.SetupGet(s => s.LeaseSafetyMargin).Returns(TimeSpan.FromMilliseconds(80));
        store.SetupGet(s => s.RenewalMaxTransientRetries).Returns(3);
        store.SetupGet(s => s.RenewalBackoffBase).Returns(TimeSpan.FromMilliseconds(15));
        store.SetupGet(s => s.MaxDeliveryAttempts).Returns(4);
        store.Setup(s => s.TryAcquireAsync(It.IsAny<Guid>(), It.IsAny<string>(), It.IsAny<Guid?>(), It.IsAny<DateTime?>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(LeaseAcquisitionResult.Acquired(leaseId, 1));
        store.Setup(s => s.RenewLeaseAsync(It.IsAny<Guid>(), It.IsAny<string>(), leaseId, It.IsAny<DateTime?>(), It.IsAny<CancellationToken>()))
            .Returns<Guid, string, Guid, DateTime?, CancellationToken>((_, _, _, _, _) =>
            {
                Interlocked.Increment(ref renewCalls);
                return Task.FromException<LeaseMutationOutcome>(new InvalidOperationException("Schema error"));
            });

        var ctx = new Mock<ConsumeContext<object>>();
        ctx.SetupGet(c => c.MessageId).Returns(Guid.NewGuid());
        ctx.SetupGet(c => c.CancellationToken).Returns(CancellationToken.None);

        var ex = await Assert.ThrowsAsync<LeaseLostException>(() =>
            ConsumerIdempotencyHelper.ExecuteIdempotentlyAsync(
                ctx.Object,
                store.Object,
                NullLogger.Instance,
                "TestConsumer",
                async ct =>
                {
                    await Task.Delay(TimeSpan.FromSeconds(10), ct);
                    return true;
                }));

        Assert.Equal("RENEWAL_PERMANENT_FAILURE", ex.ReasonCode);
        Assert.Equal(1, renewCalls);
        store.Verify(s => s.MarkSucceededAsync(It.IsAny<Guid>(), It.IsAny<string>(), It.IsAny<Guid>(), It.IsAny<DateTime?>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Fact]
    public async Task ExecuteIdempotently_WhenMarkFailedEncountersDbOutage_ThrowsLeaseLostWithoutCorruptingState()
    {
        var store = new Mock<INotificationDeduplicationStore>();
        var leaseId = Guid.NewGuid();
        store.SetupGet(s => s.LeaseDuration).Returns(TimeSpan.FromSeconds(60));
        store.SetupGet(s => s.MaxDeliveryAttempts).Returns(4);
        store.Setup(s => s.TryAcquireAsync(It.IsAny<Guid>(), It.IsAny<string>(), It.IsAny<Guid?>(), It.IsAny<DateTime?>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(LeaseAcquisitionResult.Acquired(leaseId, 1));
        store.Setup(s => s.MarkFailedAsync(It.IsAny<Guid>(), It.IsAny<string>(), leaseId, It.IsAny<string>(), It.IsAny<bool>(), It.IsAny<DateTime?>(), It.IsAny<CancellationToken>()))
            .ThrowsAsync(new TimeoutException("DB connection lost during MarkFailed."));

        var ctx = new Mock<ConsumeContext<object>>();
        ctx.SetupGet(c => c.MessageId).Returns(Guid.NewGuid());
        ctx.SetupGet(c => c.CancellationToken).Returns(CancellationToken.None);

        var ex = await Assert.ThrowsAsync<LeaseLostException>(() =>
            ConsumerIdempotencyHelper.ExecuteIdempotentlyAsync(
                ctx.Object,
                store.Object,
                NullLogger.Instance,
                "TestConsumer",
                _ => Task.FromResult(false)));

        Assert.Equal("MARK_FAILED_DB_OUTAGE", ex.ReasonCode);
        store.Verify(s => s.MarkSucceededAsync(It.IsAny<Guid>(), It.IsAny<string>(), It.IsAny<Guid>(), It.IsAny<DateTime?>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Fact]
    public async Task MailKitEmailSender_PropagatesOperationCanceledExceptionInsteadOfReturningFalse()
    {
        var sender = new MailKitEmailSender(
            Options.Create(new SmtpOptions { Host = "localhost", Port = 1025 }),
            Options.Create(new AppOptions { FrontendBaseUrl = "http://localhost:5173" }),
            new ConfigurationBuilder().Build(),
            new TestHostEnvironment("Development"),
            NullLogger<MailKitEmailSender>.Instance);

        using var cts = new CancellationTokenSource();
        await cts.CancelAsync();

        await Assert.ThrowsAnyAsync<OperationCanceledException>(() =>
            sender.SendEmailAsync(new EmailSendRequest
            {
                ToEmail = "donor@example.com",
                Subject = "Cancellation Test",
                Body = "Body",
                IsHtml = false
            }, cts.Token));
    }

    [Fact]
    public void RetryAndRetentionOptions_HaveUnifiedDefaultsAndValidateConsistency()
    {
        var defaults = new NotificationDeliveryRetryOptions();
        Assert.Equal(4, defaults.MaxDeliveryAttempts);
        Assert.Equal(3, defaults.MassTransitRetryCount);

        var badConfig = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["NotificationDeliveryRetry:MinIntervalSeconds"] = "20",
                ["NotificationDeliveryRetry:MaxIntervalSeconds"] = "5"
            })
            .Build();
        Assert.Throws<InvalidOperationException>(() => NotificationDeliveryRetryOptions.BindAndValidate(badConfig));

        var prodRetention = new NotificationRetentionOptions { ProcessedRetentionDays = 30, AllowShortRetentionForTests = false };
        Assert.True(prodRetention.EnsureExceedsRetryWindow(defaults));

        var unsafeShortRetention = new NotificationRetentionOptions { ProcessedRetentionDays = 0, AllowShortRetentionForTests = true };
        Assert.False(unsafeShortRetention.EnsureExceedsRetryWindow(defaults));
    }

    [Fact]
    public async Task DeduplicationStore_DisallowsDeadLetterAutoReclaim_UnlessExplicitlyRedriven()
    {
        var dbOpts = new DbContextOptionsBuilder<NotificationDbContext>()
            .UseInMemoryDatabase($"v24-dlq-{Guid.NewGuid():N}")
            .Options;
        await using var db = new NotificationDbContext(dbOpts);
        var store = new SqlNotificationDeduplicationStore(
            db,
            Options.Create(new NotificationRetentionOptions()),
            Options.Create(new NotificationDeduplicationOptions { LeaseDurationSeconds = 30 }),
            Options.Create(new NotificationDeliveryRetryOptions { MaxDeliveryAttempts = 4 }));

        Assert.Equal(4, store.MaxDeliveryAttempts);

        var msgId = Guid.NewGuid();
        var t0 = DateTime.UtcNow;

        var acq1 = await store.TryAcquireAsync(msgId, "DonationCompletedConsumer", null, t0);
        Assert.Equal(LeaseAcquisitionStatus.Acquired, acq1.Status);

        var markDlq = await store.MarkFailedAsync(msgId, "DonationCompletedConsumer", acq1.LeaseId!.Value, "MAX_ATTEMPTS", isTerminal: true, utcNow: t0);
        Assert.Equal(LeaseMutationOutcome.Updated, markDlq);

        // Auto-reclaim of DeadLettered MUST be denied
        var autoReclaim = await store.TryAcquireAsync(msgId, "DonationCompletedConsumer", null, t0.AddHours(1));
        Assert.Equal(LeaseAcquisitionStatus.AlreadyProcessed, autoReclaim.Status);

        // Explicit Ops redrive unlocks DeadLettered -> Failed with AttemptCount=0
        var redriven = await store.RequeueDeadLetteredAsync(msgId, "DonationCompletedConsumer", t0.AddHours(1));
        Assert.True(redriven);

        var rowAfterRedrive = await db.ProcessedMessages.AsNoTracking().FirstAsync(x => x.MessageId == msgId);
        Assert.Equal(ProcessedMessageStatus.Failed, rowAfterRedrive.Status);
        Assert.Equal(0, rowAfterRedrive.AttemptCount);
        Assert.Equal("ADMIN_REDRIVE", rowAfterRedrive.LastErrorCode);

        var reacquired = await store.TryAcquireAsync(msgId, "DonationCompletedConsumer", null, t0.AddHours(1).AddSeconds(5));
        Assert.Equal(LeaseAcquisitionStatus.Acquired, reacquired.Status);
        Assert.Equal(1, reacquired.AttemptCount);

        await store.MarkSucceededAsync(msgId, "DonationCompletedConsumer", reacquired.LeaseId!.Value, t0.AddHours(1).AddSeconds(6));

        // Requeue on Succeeded row MUST return false
        Assert.False(await store.RequeueDeadLetteredAsync(msgId, "DonationCompletedConsumer", t0.AddHours(2)));
    }

    private sealed class DisposableTuple(ServiceProvider provider, CapturingLogger logger) : IAsyncDisposable
    {
        public ServiceProvider Provider => provider;
        public CapturingLogger Logger => logger;
        public ValueTask DisposeAsync() => provider.DisposeAsync();
    }

    private static async Task<DisposableTuple> BuildIdentityProviderDisposableAsync(string dbName)
    {
        var (p, l) = await BuildIdentityProviderAsync(dbName);
        return new DisposableTuple(p, l);
    }
}
