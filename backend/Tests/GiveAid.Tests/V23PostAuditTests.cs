using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Threading.RateLimiting;
using Donation.Api.Data;
using Donation.Api.Data.Entities;
using Donation.Api.DTOs.Requests;
using Donation.Api.DTOs.Responses;
using Donation.Api.Services.Implementations;
using Donation.Api.Services.Interfaces;
using GiveAid.Shared;
using GiveAid.Shared.Events;
using GiveAid.Shared.RateLimiting;
using GiveAid.Shared.Security;
using MassTransit;
using MassTransit.Testing;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.FileProviders;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using Moq;
using Notification.Api.Consumers;
using Notification.Api.Data;
using Notification.Api.Data.Entities;
using Notification.Api.DTOs.Requests;
using Notification.Api.Services.Implementations;
using Notification.Api.Services.Interfaces;
using StackExchange.Redis;

using DonationINotificationClient = Donation.Api.Services.Interfaces.INotificationClient;

namespace GiveAid.Tests;

public sealed class TrackingTokenRotationSecurityTests
{
    private static DonationDbContext CreateDb() =>
        new(new DbContextOptionsBuilder<DonationDbContext>()
            .UseInMemoryDatabase($"v23-rot-{Guid.NewGuid():N}")
            .Options);

    [Fact]
    public async Task RotateTrackingTokenAsync_RemovesRawTokenFromHttpDto_AndDeliversOnlyViaEmailOutbox()
    {
        await using var db = CreateDb();
        db.Causes.Add(new Cause { Id = 1, Name = "Clean Water", Slug = "clean-water", IsActive = true });
        await db.SaveChangesAsync();

        var ownerId = Guid.NewGuid();
        var oldToken = "initial-secret-token-value";
        var oldHash = SHA256.HashData(Encoding.UTF8.GetBytes(oldToken));

        db.Donations.Add(new Donation.Api.Data.Entities.Donation
        {
            Id = Guid.NewGuid(),
            TransactionCode = "GD-20261201-000123",
            CauseId = 1,
            UserId = ownerId,
            DonorName = "Alice",
            DonorEmail = "alice@example.com",
            Amount = 75m,
            PaymentMethod = "card",
            CardLastFour = "4242",
            Status = "Successful",
            TrackingTokenHash = oldHash,
            IdempotencyScope = $"user:{ownerId:D}",
            CreatedAt = DateTime.UtcNow
        });
        await db.SaveChangesAsync();

        string? capturedRotatedToken = null;
        var notifMock = new Mock<DonationINotificationClient>();
        notifMock
            .Setup(n => n.SendTrackingLinkRotatedEmailAsync(
                "alice@example.com", "Alice", "GD-20261201-000123", 75m, "Clean Water",
                It.IsAny<string>(), It.IsAny<Guid?>(), It.IsAny<CancellationToken>()))
            .Callback<string, string, string, decimal, string, string, Guid?, CancellationToken>(
                (_, _, _, _, _, tok, _, _) => capturedRotatedToken = tok)
            .ReturnsAsync(true);

        var svc = new DonationService(db, notifMock.Object, NullLogger<DonationService>.Instance);
        var res = await svc.RotateTrackingTokenAsync("GD-20261201-000123", ownerId);

        Assert.True(res.Success);
        Assert.NotNull(res.Data);
        Assert.True(res.Data!.RequestAccepted);
        Assert.True(res.Data.TrackingLinkRequested);
        Assert.Null(typeof(DonationReceiptResponse).GetProperty("TrackingToken"));
        Assert.Null(typeof(TrackingTokenRotateResponse).GetProperty("TrackingToken"));
        Assert.False(string.IsNullOrWhiteSpace(capturedRotatedToken));
        Assert.NotEqual(oldToken, capturedRotatedToken);

        var json = JsonSerializer.Serialize(res.Data);
        Assert.DoesNotContain("trackingToken", json, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain(capturedRotatedToken!, json);
        Assert.DoesNotContain("track?", json, StringComparison.OrdinalIgnoreCase);

        Assert.False((await svc.TrackDonationAsync("GD-20261201-000123", oldToken)).Success);
        Assert.True((await svc.TrackDonationAsync("GD-20261201-000123", capturedRotatedToken!)).Success);
    }

    [Fact]
    public async Task RotateTrackingTokenAsync_WhenEmailOutboxFails_PreservesOldHashAndReturnsFailure()
    {
        await using var db = CreateDb();
        db.Causes.Add(new Cause { Id = 1, Name = "Clean Water", Slug = "clean-water", IsActive = true });
        await db.SaveChangesAsync();

        var ownerId = Guid.NewGuid();
        var oldToken = "existing-valid-token-value";
        var oldHash = SHA256.HashData(Encoding.UTF8.GetBytes(oldToken));

        db.Donations.Add(new Donation.Api.Data.Entities.Donation
        {
            Id = Guid.NewGuid(),
            TransactionCode = "GD-20261201-000999",
            CauseId = 1,
            UserId = ownerId,
            DonorName = "Alice",
            DonorEmail = "alice@example.com",
            Amount = 75m,
            PaymentMethod = "card",
            CardLastFour = "4242",
            Status = "Successful",
            TrackingTokenHash = oldHash,
            IdempotencyScope = $"user:{ownerId:D}",
            CreatedAt = DateTime.UtcNow
        });
        await db.SaveChangesAsync();

        var notifMock = new Mock<DonationINotificationClient>();
        notifMock
            .Setup(n => n.SendTrackingLinkRotatedEmailAsync(
                It.IsAny<string>(), It.IsAny<string>(), It.IsAny<string>(), It.IsAny<decimal>(),
                It.IsAny<string>(), It.IsAny<string>(), It.IsAny<Guid?>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(false);

        var svc = new DonationService(db, notifMock.Object, NullLogger<DonationService>.Instance);
        var failRes = await svc.RotateTrackingTokenAsync("GD-20261201-000999", ownerId);

        Assert.False(failRes.Success);
        Assert.Contains("Không thể cấp lại", failRes.Message);

        // Old token MUST remain valid because Outbox failure rolled back replacement
        var trackOld = await svc.TrackDonationAsync("GD-20261201-000999", oldToken);
        Assert.True(trackOld.Success);
    }
}

public sealed class DonationFingerprintV2Tests
{
    private static DonationDbContext CreateDb() =>
        new(new DbContextOptionsBuilder<DonationDbContext>()
            .UseInMemoryDatabase($"v23-fp-{Guid.NewGuid():N}")
            .Options);

    private static DonateRequest CreateValidRequest(Action<DonateRequest>? configure = null)
    {
        var req = new DonateRequest
        {
            CauseId = 1,
            Amount = 100m,
            DonorName = "Tran Van A",
            DonorEmail = "donor@example.com",
            DonorPhone = "0901234567",
            Notes = "Initial note",
            CardHolderName = "TRAN VAN A",
            CardNumber = "4242424242424242",
            ExpiryDate = "12/29",
            Cvv = "888",
            SimulateFailure = false,
            IdempotencyKey = $"idem-{Guid.NewGuid():N}"
        };
        configure?.Invoke(req);
        return req;
    }

    [Fact]
    public void CanonicalV2_DetectsMutationsAcrossAllBusinessFieldsAndDifferentCardsEndingSameLastFour()
    {
        var helper = HmacDonationFingerprintHelper.CreateForTests("test-fingerprint-secret-key-32-bytes!", "fp-v2");
        var baseline = CreateValidRequest();
        var (keyId, mac) = helper.Compute(baseline, "card", "4242");

        Assert.True(helper.Verify(baseline, "card", "4242", keyId, mac));
        Assert.DoesNotContain("4242424242424242", mac);
        Assert.DoesNotContain("888", mac);

        // Mutations in Phone, Notes, DonorName, PaymentMethod, SimulateFailure MUST fail verification
        Assert.False(helper.Verify(CreateValidRequest(r => r.DonorPhone = "0999888777"), "card", "4242", keyId, mac));
        Assert.False(helper.Verify(CreateValidRequest(r => r.Notes = "Tampered note"), "card", "4242", keyId, mac));
        Assert.False(helper.Verify(CreateValidRequest(r => r.DonorName = "Other Name"), "card", "4242", keyId, mac));
        Assert.False(helper.Verify(CreateValidRequest(r => r.SimulateFailure = true), "card", "4242", keyId, mac));
        Assert.False(helper.Verify(baseline, "bank", "4242", keyId, mac));

        // Different 16-digit card ending with same last-4 "4242" MUST produce different keyed digest
        var diffCardSameLast4 = CreateValidRequest(r => r.CardNumber = "4000000000004242");
        Assert.False(helper.Verify(diffCardSameLast4, "card", "4242", keyId, mac));
    }

    [Fact]
    public async Task ProcessDonationAsync_SameIdempotencyKeyDifferentPhoneNotesOrCard_Returns409Conflict()
    {
        await using var db = CreateDb();
        db.Causes.Add(new Cause { Id = 1, Name = "Clean Water", Slug = "clean-water", IsActive = true });
        await db.SaveChangesAsync();

        var notifMock = new Mock<DonationINotificationClient>();
        notifMock.Setup(n => n.SendDonationThankYouEmailAsync(
                It.IsAny<string>(), It.IsAny<string>(), It.IsAny<string>(),
                It.IsAny<decimal>(), It.IsAny<string>(), It.IsAny<string?>(),
                It.IsAny<Guid?>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(true);

        var svc = new DonationService(db, notifMock.Object, NullLogger<DonationService>.Instance);
        var userId = Guid.NewGuid();
        var scope = $"user:{userId:D}";
        var key = $"idem-{Guid.NewGuid():N}";

        var first = await svc.ProcessDonationAsync(CreateValidRequest(r => r.IdempotencyKey = key), userId, scope);
        Assert.True(first.Success);

        var phoneDiff = await svc.ProcessDonationAsync(CreateValidRequest(r =>
        {
            r.IdempotencyKey = key;
            r.DonorPhone = "0988777666";
        }), userId, scope);
        Assert.False(phoneDiff.Success);
        Assert.Contains("IDEMPOTENCY_KEY_CONFLICT", phoneDiff.Errors!);

        var notesDiff = await svc.ProcessDonationAsync(CreateValidRequest(r =>
        {
            r.IdempotencyKey = key;
            r.Notes = "Different note";
        }), userId, scope);
        Assert.False(notesDiff.Success);
        Assert.Contains("IDEMPOTENCY_KEY_CONFLICT", notesDiff.Errors!);

        // Same last-4 ("4242") but different valid Luhn mock PAN -> 409 Conflict
        var cardDiff = await svc.ProcessDonationAsync(CreateValidRequest(r =>
        {
            r.IdempotencyKey = key;
            r.CardNumber = "4111111111174242";
        }), userId, scope);
        Assert.False(cardDiff.Success);
        Assert.Contains("IDEMPOTENCY_KEY_CONFLICT", cardDiff.Errors!);

        Assert.Equal(1, await db.Donations.CountAsync());
    }
}

public sealed class DurableInboxLeaseAndRetryTests
{
    private static NotificationDbContext CreateNotifDb(string? dbName = null) =>
        new(new DbContextOptionsBuilder<NotificationDbContext>()
            .UseInMemoryDatabase(dbName ?? $"v23-inbox-{Guid.NewGuid():N}")
            .Options);

    [Fact]
    public async Task SqlNotificationDeduplicationStore_RenewLease_ExtendsLease_AndRejectsStaleLease()
    {
        await using var db = CreateNotifDb();
        var store = new SqlNotificationDeduplicationStore(
            db,
            dedupOptions: Options.Create(new NotificationDeduplicationOptions { LeaseDurationSeconds = 30 }),
            retryOptions: Options.Create(new NotificationDeliveryRetryOptions { MaxDeliveryAttempts = 4 }));

        var msgId = Guid.NewGuid();
        var t0 = DateTime.UtcNow;
        var acq1 = await store.TryAcquireAsync(msgId, "DonationCompletedConsumer", null, t0);
        Assert.Equal(LeaseAcquisitionStatus.Acquired, acq1.Status);
        var originalLease = acq1.LeaseId!.Value;

        // Renew active lease extends LockedUntilUtc and returns Updated
        var tRenew = t0.AddSeconds(20);
        var renewOk = await store.RenewLeaseAsync(msgId, "DonationCompletedConsumer", originalLease, tRenew);
        Assert.Equal(LeaseMutationOutcome.Updated, renewOk);

        var row = await db.ProcessedMessages.AsNoTracking().FirstAsync(x => x.MessageId == msgId);
        Assert.True(row.LockedUntilUtc > t0.AddSeconds(30));

        // Stale leaseId after reclaim gets LeaseLost on Renew, MarkSucceeded, and MarkFailed
        var acq2 = await store.TryAcquireAsync(msgId, "DonationCompletedConsumer", null, tRenew.AddMinutes(2));
        Assert.Equal(LeaseAcquisitionStatus.Acquired, acq2.Status);
        Assert.NotEqual(originalLease, acq2.LeaseId);

        Assert.Equal(LeaseMutationOutcome.LeaseLost,
            await store.RenewLeaseAsync(msgId, "DonationCompletedConsumer", originalLease, tRenew.AddMinutes(2)));
        Assert.Equal(LeaseMutationOutcome.LeaseLost,
            await store.MarkSucceededAsync(msgId, "DonationCompletedConsumer", originalLease, tRenew.AddMinutes(2)));
        Assert.Equal(LeaseMutationOutcome.LeaseLost,
            await store.MarkFailedAsync(msgId, "DonationCompletedConsumer", originalLease, "ERR", false, tRenew.AddMinutes(2)));
    }

    [Fact]
    public async Task ConsumerIdempotencyHelper_HeartbeatLossAndStaleCompletion_ThrowLeaseLostException()
    {
        // Case 1: Heartbeat detects LeaseLost -> cancels action CancellationToken and throws LeaseLostException
        var heartbeatLostStore = new Mock<INotificationDeduplicationStore>();
        var leaseId = Guid.NewGuid();
        heartbeatLostStore.SetupGet(s => s.LeaseDuration).Returns(TimeSpan.FromMilliseconds(300)); // heartbeat = 100ms
        heartbeatLostStore.SetupGet(s => s.MaxDeliveryAttempts).Returns(5);
        heartbeatLostStore
            .Setup(s => s.TryAcquireAsync(It.IsAny<Guid>(), It.IsAny<string>(), It.IsAny<Guid?>(), It.IsAny<DateTime?>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(LeaseAcquisitionResult.Acquired(leaseId, 1));
        heartbeatLostStore
            .Setup(s => s.RenewLeaseAsync(It.IsAny<Guid>(), It.IsAny<string>(), leaseId, It.IsAny<DateTime?>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(LeaseMutationOutcome.LeaseLost);

        var ctx1 = new Mock<ConsumeContext<DonationCompletedEvent>>();
        ctx1.SetupGet(c => c.MessageId).Returns(Guid.NewGuid());
        ctx1.SetupGet(c => c.CancellationToken).Returns(CancellationToken.None);

        var actionWasCanceled = false;
        await Assert.ThrowsAsync<LeaseLostException>(() =>
            ConsumerIdempotencyHelper.ExecuteIdempotentlyAsync(
                ctx1.Object,
                heartbeatLostStore.Object,
                NullLogger.Instance,
                "DonationCompletedConsumer",
                async ct =>
                {
                    try
                    {
                        await Task.Delay(5000, ct);
                    }
                    catch (OperationCanceledException) when (ct.IsCancellationRequested)
                    {
                        actionWasCanceled = true;
                        throw;
                    }
                    return true;
                }));
        Assert.True(actionWasCanceled);

        // Case 2: MarkSucceededAsync returns LeaseLost when worker finishes after another worker reclaimed
        var staleCommitStore = new Mock<INotificationDeduplicationStore>();
        staleCommitStore.SetupGet(s => s.LeaseDuration).Returns(TimeSpan.FromSeconds(60));
        staleCommitStore.SetupGet(s => s.MaxDeliveryAttempts).Returns(5);
        staleCommitStore
            .Setup(s => s.TryAcquireAsync(It.IsAny<Guid>(), It.IsAny<string>(), It.IsAny<Guid?>(), It.IsAny<DateTime?>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(LeaseAcquisitionResult.Acquired(leaseId, 1));
        staleCommitStore
            .Setup(s => s.MarkSucceededAsync(It.IsAny<Guid>(), It.IsAny<string>(), leaseId, It.IsAny<DateTime?>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(LeaseMutationOutcome.LeaseLost);

        await Assert.ThrowsAsync<LeaseLostException>(() =>
            ConsumerIdempotencyHelper.ExecuteIdempotentlyAsync(
                ctx1.Object,
                staleCommitStore.Object,
                NullLogger.Instance,
                "DonationCompletedConsumer",
                _ => Task.FromResult(true)));
    }

    [Fact]
    public void NotificationConsumers_WithoutDeduplicationStore_FailFastWithNoMemoryCacheFallback()
    {
        var emailSender = new Mock<IEmailSender>().Object;
        var protector = AesGcmOutboxPayloadProtector.CreateForTests();

        using var provider = new ServiceCollection()
            .AddLogging()
            .AddMemoryCache()
            .AddSingleton(emailSender)
            .AddSingleton<IOutboxPayloadProtector>(protector)
            .AddTransient<DonationCompletedConsumer>()
            .AddTransient<DonationTrackingRotatedConsumer>()
            .AddTransient<QueryRepliedConsumer>()
            .AddTransient<FriendInvitationRequestedConsumer>()
            .AddTransient<UserRegisteredVerificationConsumer>()
            .AddTransient<PasswordResetRequestedConsumer>()
            .BuildServiceProvider();

        Assert.Throws<InvalidOperationException>(() => provider.GetRequiredService<DonationCompletedConsumer>());
        Assert.Throws<InvalidOperationException>(() => provider.GetRequiredService<DonationTrackingRotatedConsumer>());
        Assert.Throws<InvalidOperationException>(() => provider.GetRequiredService<QueryRepliedConsumer>());
        Assert.Throws<InvalidOperationException>(() => provider.GetRequiredService<FriendInvitationRequestedConsumer>());
        Assert.Throws<InvalidOperationException>(() => provider.GetRequiredService<UserRegisteredVerificationConsumer>());
        Assert.Throws<InvalidOperationException>(() => provider.GetRequiredService<PasswordResetRequestedConsumer>());
    }

    [Fact]
    public async Task PermanentDecryptionFailure_DeadLettersImmediatelyWithoutMessageRetry()
    {
        var dbName = $"v23-perm-{Guid.NewGuid():N}";
        var emailSenderMock = new Mock<IEmailSender>();
        var protector = AesGcmOutboxPayloadProtector.CreateForTests();

        var consumeInvocations = 0;

        await using var provider = new ServiceCollection()
            .AddLogging()
            .AddDbContext<NotificationDbContext>(o => o.UseInMemoryDatabase(dbName))
            .AddSingleton(Options.Create(new NotificationRetentionOptions()))
            .AddSingleton(Options.Create(new NotificationDeduplicationOptions()))
            .AddSingleton(Options.Create(new NotificationDeliveryRetryOptions { MaxDeliveryAttempts = 4 }))
            .AddScoped<INotificationDeduplicationStore, SqlNotificationDeduplicationStore>()
            .AddSingleton<IOutboxPayloadProtector>(protector)
            .AddSingleton(emailSenderMock.Object)
            .AddMassTransitTestHarness(cfg =>
            {
                cfg.AddConsumer<DonationCompletedConsumer>();
                cfg.UsingInMemory((ctx, busCfg) =>
                {
                    busCfg.UseConsumeFilter(typeof(CountingFilter<>), ctx);
                    busCfg.UseMessageRetry(r =>
                    {
                        r.Ignore<PermanentNotificationException>();
                        r.Immediate(3);
                    });
                    busCfg.ConfigureEndpoints(ctx);
                });
            })
            .AddSingleton(new InvocationCounter(() => Interlocked.Increment(ref consumeInvocations)))
            .BuildServiceProvider(true);

        var harness = provider.GetRequiredService<ITestHarness>();
        await harness.Start();

        var msgId = Guid.NewGuid();
        // Tampered / malformed ciphertext triggers permanent CryptographicException -> DeadLettered, NO retries
        await harness.Bus.Publish(new DonationCompletedEvent(
            Guid.NewGuid(),
            "GD-20261201-BAD001",
            "corrupted-not-v1-ciphertext",
            "donor@example.com",
            50m,
            "Clean Water",
            DateTime.UtcNow), ctx => ctx.MessageId = msgId);

        Assert.True(await harness.Consumed.Any<DonationCompletedEvent>(x => x.Exception is PermanentNotificationException));
        await Task.Delay(150);

        Assert.Equal(1, consumeInvocations);
        emailSenderMock.Verify(x => x.SendEmailAsync(It.IsAny<EmailSendRequest>(), It.IsAny<CancellationToken>()), Times.Never);

        await using var verifyDb = CreateNotifDb(dbName);
        var row = await verifyDb.ProcessedMessages.AsNoTracking().FirstAsync(x => x.MessageId == msgId);
        Assert.Equal(ProcessedMessageStatus.DeadLettered, row.Status);
    }

    private sealed class InvocationCounter(Action increment)
    {
        public void Hit() => increment();
    }

    private sealed class CountingFilter<T>(InvocationCounter counter) : IFilter<ConsumeContext<T>> where T : class
    {
        public Task Send(ConsumeContext<T> context, IPipe<ConsumeContext<T>> next)
        {
            counter.Hit();
            return next.Send(context);
        }

        public void Probe(ProbeContext context) { }
    }
}

public sealed class RedisFailClosedAndRetryAfterTests
{
    private sealed class FakeHostEnvironment(string environmentName) : IHostEnvironment
    {
        public string EnvironmentName { get; set; } = environmentName;
        public string ApplicationName { get; set; } = "GiveAid.Tests";
        public string ContentRootPath { get; set; } = AppContext.BaseDirectory;
        public IFileProvider ContentRootFileProvider { get; set; } = new NullFileProvider();
    }

    [Theory]
    [InlineData("Production")]
    [InlineData("Staging")]
    public void ResolveRequireDistributed_NonDevelopment_IgnoresRedisRequiredFalse_AndEnforcesAuthAndRedis(string envName)
    {
        var env = new FakeHostEnvironment(envName);
        var configWithFalse = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?> { ["REDIS_REQUIRED"] = "false" })
            .Build();
        var options = new RedisRateLimitOptions { RequireDistributed = false, ConnectionString = string.Empty };

        // Must ignore REDIS_REQUIRED=false and require distributed mode in Production & Staging
        Assert.True(RedisFixedWindowStore.ResolveRequireDistributed(options, configWithFalse, env));

        // Missing connection string -> throws InvalidOperationException
        Assert.Throws<InvalidOperationException>(() =>
            new RedisFixedWindowStore(Options.Create(options), configWithFalse, env));

        // Missing password in non-Development -> throws InvalidOperationException without leaking host/connString
        var unauthOpts = Options.Create(new RedisRateLimitOptions { ConnectionString = "redis-internal:6379" });
        var ex = Assert.Throws<InvalidOperationException>(() =>
            new RedisFixedWindowStore(unauthOpts, configWithFalse, env));
        Assert.DoesNotContain("redis-internal:6379", ex.Message);
    }

    [Fact]
    public async Task AcquireAsync_WhenRequireDistributedAndRedisDisconnected_FailsClosedWithNoInMemoryFallback()
    {
        var muxMock = new Mock<IConnectionMultiplexer>();
        muxMock.SetupGet(m => m.IsConnected).Returns(false);

        using var store = new RedisFixedWindowStore(
            connectionString: null,
            requireDistributed: true,
            multiplexer: muxMock.Object);

        await Assert.ThrowsAsync<DistributedRateLimiterUnavailableException>(() =>
            store.AcquireAsync("gateway-auth", "ip:1.2.3.4", permitLimit: 10, TimeSpan.FromMinutes(1)).AsTask());
    }

    [Fact]
    public async Task WriteRateLimitRejectedResponseAsync_EmitsIntegerRetryAfterHeaderAndJsonBody()
    {
        var httpContext = new DefaultHttpContext();
        using var responseStream = new MemoryStream();
        httpContext.Response.Body = responseStream;

        var leaseMock = new StubRetryAfterLease(TimeSpan.FromSeconds(17.1));
        var onRejectedContext = new OnRejectedContext
        {
            HttpContext = httpContext,
            Lease = leaseMock
        };

        await DistributedRateLimitingServiceCollectionExtensions.WriteRateLimitRejectedResponseAsync(
            onRejectedContext,
            "Quá giới hạn yêu cầu.",
            cancellationToken: CancellationToken.None);

        Assert.Equal("18", httpContext.Response.Headers.RetryAfter.ToString());
        Assert.Contains("application/json", httpContext.Response.ContentType);

        responseStream.Position = 0;
        var json = await new StreamReader(responseStream).ReadToEndAsync();
        Assert.Contains("RATE_LIMITED", json);
        Assert.Contains("\"success\":false", json);
    }

    private sealed class StubRetryAfterLease(TimeSpan retryAfter) : RateLimitLease
    {
        public override bool IsAcquired => false;
        public override IEnumerable<string> MetadataNames => [MetadataName.RetryAfter.Name];

        public override bool TryGetMetadata(string metadataName, out object? metadata)
        {
            if (string.Equals(metadataName, MetadataName.RetryAfter.Name, StringComparison.Ordinal))
            {
                metadata = retryAfter;
                return true;
            }
            metadata = null;
            return false;
        }
    }
}
