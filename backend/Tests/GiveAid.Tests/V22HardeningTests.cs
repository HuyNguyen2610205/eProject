using System.Security.Cryptography;
using Donation.Api.Data;
using Donation.Api.Data.Entities;
using Donation.Api.DTOs.Requests;
using Donation.Api.Services.Implementations;
using Donation.Api.Services.Interfaces;
using Content.Api.Data;
using Content.Api.DTOs;
using Content.Api.Services.Implementations;
using GiveAid.Shared;
using GiveAid.Shared.Events;
using GiveAid.Shared.RateLimiting;
using GiveAid.Shared.Security;
using MassTransit;
using MassTransit.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using Moq;
using Notification.Api.Consumers;
using Notification.Api.Data;
using Notification.Api.Data.Entities;
using Notification.Api.DTOs.Requests;
using Notification.Api.Services.Implementations;
using Notification.Api.Services.Interfaces;

using DonationINotificationClient = Donation.Api.Services.Interfaces.INotificationClient;
using ContentINotificationClient = Content.Api.Services.Interfaces.INotificationClient;

namespace GiveAid.Tests;

public class DonationIdempotencyTests
{
    private static DonationDbContext CreateDbContext()
    {
        var options = new DbContextOptionsBuilder<DonationDbContext>()
            .UseInMemoryDatabase($"don-v22-{Guid.NewGuid():N}")
            .Options;
        var db = new DonationDbContext(options);
        db.Causes.Add(new Cause { Id = 1, Name = "Clean Water", Slug = "clean-water", IsActive = true, ApprovalStatus = "Approved" });
        db.SaveChanges();
        return db;
    }

    [Fact]
    public void HmacFingerprint_CanonicalizesCaseAndWhitespace_IgnoresCvv_AndDetectsMismatchIncludingPan()
    {
        var helper = HmacDonationFingerprintHelper.CreateForTests("test-hmac-secret-key-minimum-32-bytes!", "fp-v1");

        var req1 = new DonateRequest
        {
            CauseId = 1,
            Amount = 100m,
            DonorEmail = "  Alice@Example.COM ",
            DonorName = "  Alice Nguyen ",
            CardNumber = "4242 4242 4242 4242",
            Cvv = "123",
            SimulateFailure = false
        };
        var req2SameIntentNormalizedCvvIgnored = new DonateRequest
        {
            CauseId = 1,
            Amount = 100.00m,
            DonorEmail = "alice@example.com",
            DonorName = "Alice Nguyen",
            CardNumber = "4242424242424242",
            Cvv = "999",
            SimulateFailure = false
        };
        var req3DifferentPanSameLast4 = new DonateRequest
        {
            CauseId = 1,
            Amount = 100.00m,
            DonorEmail = "alice@example.com",
            DonorName = "Alice Nguyen",
            CardNumber = "4111111111174242",
            Cvv = "123",
            SimulateFailure = false
        };
        var req4DifferentAmount = new DonateRequest
        {
            CauseId = 1,
            Amount = 250m,
            DonorEmail = "alice@example.com",
            DonorName = "Alice Nguyen",
            CardNumber = "4242424242424242",
            Cvv = "123",
            SimulateFailure = false
        };

        var fp1 = helper.Compute(req1, "Card", "4242");
        var fp2 = helper.Compute(req2SameIntentNormalizedCvvIgnored, "card", "4242");
        var fp3 = helper.Compute(req3DifferentPanSameLast4, "Card", "4242");
        var fp4 = helper.Compute(req4DifferentAmount, "Card", "4242");

        Assert.Equal("fp-v1", fp1.KeyId);
        Assert.Equal(fp1.FingerprintHex, fp2.FingerprintHex);
        Assert.NotEqual(fp1.FingerprintHex, fp3.FingerprintHex);
        Assert.NotEqual(fp1.FingerprintHex, fp4.FingerprintHex);
        Assert.True(helper.Verify(req2SameIntentNormalizedCvvIgnored, "Card", "4242", fp1.KeyId, fp1.FingerprintHex));
        Assert.False(helper.Verify(req3DifferentPanSameLast4, "Card", "4242", fp1.KeyId, fp1.FingerprintHex));
        Assert.False(helper.Verify(req4DifferentAmount, "Card", "4242", fp1.KeyId, fp1.FingerprintHex));
    }

    [Fact]
    public void HmacFingerprint_Verify_SupportsKeyRotationViaPreviousKeys()
    {
        var oldHelper = HmacDonationFingerprintHelper.CreateForTests("old-fp-key-material-minimum-32-bytes!", "fp-v0");
        var req = new DonateRequest
        {
            CauseId = 1,
            Amount = 75m,
            DonorEmail = "rotate@example.com",
            DonorName = "Rotate Donor"
        };
        var oldSig = oldHelper.Compute(req, "Card", "4242");

        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["DonationSecurity:FingerprintKeyId"] = "fp-v1",
                ["DonationSecurity:FingerprintKey"] = "new-fp-key-material-minimum-32-bytes!",
                ["DonationSecurity:PreviousKeys:fp-v0"] = "old-fp-key-material-minimum-32-bytes!"
            })
            .Build();

        var rotatedHelper = new HmacDonationFingerprintHelper(
            Options.Create(new DonationSecurityOptions
            {
                FingerprintKeyId = "fp-v1",
                FingerprintKey = "new-fp-key-material-minimum-32-bytes!",
                PreviousKeys = new Dictionary<string, string>
                {
                    ["fp-v0"] = "old-fp-key-material-minimum-32-bytes!"
                }
            }),
            config,
            new TestHostEnvironment());

        Assert.True(rotatedHelper.Verify(req, "Card", "4242", oldSig.KeyId, oldSig.FingerprintHex));
        Assert.False(rotatedHelper.Verify(req, "Card", "4242", oldSig.KeyId, "deadbeef"));
    }

    [Fact]
    public async Task ProcessDonation_SameKeyDifferentPayload_ReturnsConflict_AndNeverExposesTrackingToken()
    {
        await using var db = CreateDbContext();
        var notifMock = new Mock<DonationINotificationClient>();
        notifMock.Setup(x => x.SendDonationThankYouEmailAsync(
                It.IsAny<string>(), It.IsAny<string>(), It.IsAny<string>(),
                It.IsAny<decimal>(), It.IsAny<string>(), It.IsAny<string?>(),
                It.IsAny<Guid?>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(true);

        var service = new DonationService(db, notifMock.Object, NullLogger<DonationService>.Instance);
        var scope = $"user:{Guid.NewGuid():D}";
        var key = $"idem-{Guid.NewGuid():N}";

        var initial = await service.ProcessDonationAsync(new DonateRequest
        {
            CauseId = 1,
            Amount = 50m,
            DonorName = "Bob",
            DonorEmail = "bob@example.com",
            CardHolderName = "BOB TESTER",
            CardNumber = "4242424242424242",
            ExpiryDate = "12/29",
            Cvv = "888",
            IdempotencyKey = key
        }, Guid.NewGuid(), scope);

        Assert.True(initial.Success);
        Assert.NotNull(initial.Data);
        Assert.Null(typeof(Donation.Api.DTOs.Responses.DonationReceiptResponse).GetProperty("TrackingToken"));

        var replay = await service.ProcessDonationAsync(new DonateRequest
        {
            CauseId = 1,
            Amount = 50m,
            DonorName = "Bob",
            DonorEmail = "bob@example.com",
            CardHolderName = "BOB TESTER",
            CardNumber = "4242424242424242",
            ExpiryDate = "12/29",
            Cvv = "888",
            IdempotencyKey = key
        }, Guid.NewGuid(), scope);

        Assert.True(replay.Success);
        Assert.Equal(initial.Data!.TransactionCode, replay.Data!.TransactionCode);
        var replayJson = System.Text.Json.JsonSerializer.Serialize(replay.Data);
        Assert.DoesNotContain("trackingToken", replayJson, StringComparison.OrdinalIgnoreCase);

        var conflict = await service.ProcessDonationAsync(new DonateRequest
        {
            CauseId = 1,
            Amount = 999m,
            DonorName = "Bob",
            DonorEmail = "bob@example.com",
            CardHolderName = "BOB TESTER",
            CardNumber = "4242424242424242",
            ExpiryDate = "12/29",
            Cvv = "888",
            IdempotencyKey = key
        }, Guid.NewGuid(), scope);

        Assert.False(conflict.Success);
        Assert.NotNull(conflict.Errors);
        Assert.Contains("IDEMPOTENCY_KEY_CONFLICT", conflict.Errors!);
        Assert.Equal(1, await db.Donations.CountAsync());
        notifMock.Verify(x => x.SendDonationThankYouEmailAsync(
            It.IsAny<string>(), It.IsAny<string>(), It.IsAny<string>(),
            It.IsAny<decimal>(), It.IsAny<string>(), It.IsAny<string?>(),
            It.IsAny<Guid?>(), It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public async Task ProcessDonation_DifferentScopesSameIdempotencyKey_AreIsolated()
    {
        await using var db = CreateDbContext();
        var notifMock = new Mock<DonationINotificationClient>();
        notifMock.Setup(x => x.SendDonationThankYouEmailAsync(
                It.IsAny<string>(), It.IsAny<string>(), It.IsAny<string>(),
                It.IsAny<decimal>(), It.IsAny<string>(), It.IsAny<string?>(),
                It.IsAny<Guid?>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(true);

        var service = new DonationService(db, notifMock.Object, NullLogger<DonationService>.Instance);
        var sharedKey = "same-client-key-001";

        var r1 = await service.ProcessDonationAsync(new DonateRequest
        {
            CauseId = 1,
            Amount = 25m,
            DonorName = "User A",
            DonorEmail = "a@example.com",
            CardHolderName = "USER A",
            CardNumber = "4242424242424242",
            ExpiryDate = "12/29",
            Cvv = "888",
            IdempotencyKey = sharedKey
        }, Guid.NewGuid(), "user:scope-a");

        var r2 = await service.ProcessDonationAsync(new DonateRequest
        {
            CauseId = 1,
            Amount = 25m,
            DonorName = "User B",
            DonorEmail = "b@example.com",
            CardHolderName = "USER B",
            CardNumber = "4242424242424242",
            ExpiryDate = "12/29",
            Cvv = "888",
            IdempotencyKey = sharedKey
        }, Guid.NewGuid(), "user:scope-b");

        Assert.True(r1.Success);
        Assert.True(r2.Success);
        Assert.NotEqual(r1.Data!.TransactionCode, r2.Data!.TransactionCode);
        Assert.Equal(2, await db.Donations.CountAsync());
    }

    private sealed class TestHostEnvironment : Microsoft.Extensions.Hosting.IHostEnvironment
    {
        public string EnvironmentName { get; set; } = Microsoft.Extensions.Hosting.Environments.Production;
        public string ApplicationName { get; set; } = "GiveAid.Tests";
        public string ContentRootPath { get; set; } = AppContext.BaseDirectory;
        public Microsoft.Extensions.FileProviders.IFileProvider ContentRootFileProvider { get; set; }
            = new Microsoft.Extensions.FileProviders.NullFileProvider();
    }
}

public class OutboxEncryptionTests
{
    [Fact]
    public void ProtectAndUnprotect_UsesUniqueNonce_AndEnforcesAadBinding()
    {
        var protector = AesGcmOutboxPayloadProtector.CreateForTests();
        var msgId = Guid.NewGuid();
        const string eventType = nameof(UserRegisteredVerificationEvent);

        var c1 = protector.Protect("secret-token-123", msgId, eventType, 1);
        var c2 = protector.Protect("secret-token-123", msgId, eventType, 1);

        Assert.NotEqual(c1, c2);
        Assert.DoesNotContain("secret-token-123", c1);
        Assert.Equal("secret-token-123", protector.Unprotect(c1, msgId, eventType, 1));
        Assert.Equal("secret-token-123", protector.Unprotect(c2, msgId, eventType, 1));

        // Tamper MessageId -> CryptographicException
        Assert.ThrowsAny<CryptographicException>(() =>
            protector.Unprotect(c1, Guid.NewGuid(), eventType, 1));

        // Tamper EventType -> CryptographicException
        Assert.ThrowsAny<CryptographicException>(() =>
            protector.Unprotect(c1, msgId, nameof(PasswordResetRequestedEvent), 1));

        // Tamper PayloadVersion -> CryptographicException
        Assert.ThrowsAny<CryptographicException>(() =>
            protector.Unprotect(c1, msgId, eventType, 2));

        // Reject plaintext bypass
        Assert.ThrowsAny<CryptographicException>(() =>
            protector.Unprotect("plaintext@example.com", msgId, eventType, 1));
    }

    [Fact]
    public void Unprotect_SupportsPreviousKeyRotation_AndRejectsUnknownKey()
    {
        var v0Protector = AesGcmOutboxPayloadProtector.CreateForTests(
            "outbox-key-v0-material-exact-32b", "outbox-v0");
        var msgId = Guid.NewGuid();
        var encryptedByV0 = v0Protector.Protect("rotated-payload@example.com", msgId, nameof(QueryRepliedEvent), 1);

        var v1ProtectorWithPrev = AesGcmOutboxPayloadProtector.CreateForTests(
            "outbox-key-v1-material-exact-32b",
            "outbox-v1",
            new Dictionary<string, string> { ["outbox-v0"] = "outbox-key-v0-material-exact-32b" });

        Assert.Equal("rotated-payload@example.com", v1ProtectorWithPrev.Unprotect(encryptedByV0, msgId, nameof(QueryRepliedEvent), 1));

        var v1ProtectorWithoutPrev = AesGcmOutboxPayloadProtector.CreateForTests(
            "outbox-key-v1-material-exact-32b", "outbox-v1");
        Assert.ThrowsAny<CryptographicException>(() =>
            v1ProtectorWithoutPrev.Unprotect(encryptedByV0, msgId, nameof(QueryRepliedEvent), 1));
    }
}

public class DurableConsumerIdempotencyTests
{
    private static NotificationDbContext CreateDbContext()
    {
        var options = new DbContextOptionsBuilder<NotificationDbContext>()
            .UseInMemoryDatabase($"notif-v22-{Guid.NewGuid():N}")
            .Options;
        return new NotificationDbContext(options);
    }

    [Fact]
    public async Task TryAcquire_EnforcesActiveLease_ReclaimsExpiredLease_SanitizesErrors_AndPurgesExpiredTerminalRows()
    {
        await using var db = CreateDbContext();
        var store = new SqlNotificationDeduplicationStore(
            db,
            Options.Create(new NotificationRetentionOptions { ProcessedRetentionDays = 1, AllowShortRetentionForTests = true }),
            Options.Create(new NotificationDeduplicationOptions { LeaseDurationSeconds = 60 }),
            Options.Create(new NotificationDeliveryRetryOptions { MaxDeliveryAttempts = 4 }));

        var msgId = Guid.NewGuid();
        var t0 = DateTime.UtcNow;

        var first = await store.TryAcquireAsync(msgId, "DonationCompletedConsumer", null, t0);
        Assert.Equal(LeaseAcquisitionStatus.Acquired, first.Status);
        Assert.Equal(1, first.AttemptCount);
        Assert.NotNull(first.LeaseId);

        // Lease still active -> second worker gets InFlightByAnotherWorker
        var active = await store.TryAcquireAsync(msgId, "DonationCompletedConsumer", null, t0.AddSeconds(10));
        Assert.Equal(LeaseAcquisitionStatus.InFlightByAnotherWorker, active.Status);

        // Lease expired -> reclaims and increments AttemptCount
        var reclaimed = await store.TryAcquireAsync(msgId, "DonationCompletedConsumer", null, t0.AddMinutes(5));
        Assert.Equal(LeaseAcquisitionStatus.Acquired, reclaimed.Status);
        Assert.Equal(2, reclaimed.AttemptCount);

        // Mark failed with noisy error containing email & script -> stored LastErrorCode must be sanitized ASCII code
        await store.MarkFailedAsync(msgId, "DonationCompletedConsumer", reclaimed.LeaseId!.Value,
            "smtp error <script> user@secret.com", isTerminal: false, utcNow: t0.AddMinutes(5));

        var rowAfterFail = await db.ProcessedMessages.AsNoTracking().FirstAsync(x => x.MessageId == msgId);
        Assert.Equal(ProcessedMessageStatus.Failed, rowAfterFail.Status);
        Assert.Null(rowAfterFail.LockedUntilUtc);
        Assert.DoesNotContain("@", rowAfterFail.LastErrorCode);
        Assert.DoesNotContain("<", rowAfterFail.LastErrorCode);

        // Retry immediately reclaims Failed row -> mark succeeded -> duplicate attempt returns AlreadyProcessed
        var retry = await store.TryAcquireAsync(msgId, "DonationCompletedConsumer", null, t0.AddMinutes(6));
        Assert.Equal(LeaseAcquisitionStatus.Acquired, retry.Status);
        Assert.Equal(3, retry.AttemptCount);

        await store.MarkSucceededAsync(msgId, "DonationCompletedConsumer", retry.LeaseId!.Value, t0.AddMinutes(6));
        var dup = await store.TryAcquireAsync(msgId, "DonationCompletedConsumer", null, t0.AddMinutes(7));
        Assert.Equal(LeaseAcquisitionStatus.AlreadyProcessed, dup.Status);

        // Active Processing row must NOT be purged even if past ExpiresAtUtc; expired Succeeded row IS purged
        var inFlightMsgId = Guid.NewGuid();
        await store.TryAcquireAsync(inFlightMsgId, "QueryRepliedConsumer", null, t0);
        var purgedBefore = await store.PurgeExpiredAsync(t0.AddHours(2));
        Assert.Equal(0, purgedBefore);

        var purgedAfter = await store.PurgeExpiredAsync(t0.AddDays(3));
        Assert.Equal(1, purgedAfter);
        Assert.False(await db.ProcessedMessages.AnyAsync(x => x.MessageId == msgId));
        Assert.True(await db.ProcessedMessages.AnyAsync(x => x.MessageId == inFlightMsgId));
    }
}

public class InvitationTests
{
    [Fact]
    public async Task SendFriendInvitation_RejectsSelfInvite_AndPersistsValidInviteWithOutbox()
    {
        var dbOpts = new DbContextOptionsBuilder<ContentDbContext>()
            .UseInMemoryDatabase($"content-invite-{Guid.NewGuid():N}")
            .Options;
        await using var db = new ContentDbContext(dbOpts);

        var notifMock = new Mock<ContentINotificationClient>();
        notifMock.Setup(x => x.SendFriendInvitationEmailAsync(
                It.IsAny<string>(), It.IsAny<string>(), It.IsAny<string?>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(true);

        var cmsService = new ContentCmsService(db, notifMock.Object, NullLogger<ContentCmsService>.Instance);
        var senderId = Guid.NewGuid();

        // Self-invite rejected cleanly
        var selfResult = await cmsService.SendFriendInvitationAsync(
            senderId,
            "Alice@Example.com",
            "Alice",
            new SendInvitationRequest { RecipientEmail = "  alice@example.com ", Message = "Hi me" });
        Assert.False(selfResult.Success);
        Assert.Equal(0, await db.EmailInvitations.CountAsync());
        notifMock.Verify(x => x.SendFriendInvitationEmailAsync(
            It.IsAny<string>(), It.IsAny<string>(), It.IsAny<string?>(), It.IsAny<CancellationToken>()), Times.Never);

        // Valid invitation uses claims-derived identity and queues encrypted outbox email
        var okResult = await cmsService.SendFriendInvitationAsync(
            senderId,
            "alice@example.com",
            "Alice Claims Name",
            new SendInvitationRequest { RecipientEmail = "Friend@Example.com", Message = "Join Give-AID!" });
        Assert.True(okResult.Success);
        Assert.NotNull(okResult.Data);
        Assert.Equal("Alice Claims Name", okResult.Data!.SenderName);
        Assert.Equal("friend@example.com", okResult.Data.RecipientEmail);
        Assert.Equal(1, await db.EmailInvitations.CountAsync());
        notifMock.Verify(x => x.SendFriendInvitationEmailAsync(
            "friend@example.com", "Alice Claims Name", "Join Give-AID!", It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public async Task FriendInvitationRequestedConsumer_DecryptsAadPayload_AndHtmlEncodesContent()
    {
        var emailSenderMock = new Mock<IEmailSender>();
        emailSenderMock
            .Setup(x => x.SendEmailAsync(It.IsAny<EmailSendRequest>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(true);

        var protector = AesGcmOutboxPayloadProtector.CreateForTests();

        var dbName = $"v22-invite-consumer-{Guid.NewGuid():N}";

        await using var provider = new ServiceCollection()
            .AddLogging()
            .AddDbContext<NotificationDbContext>(o => o.UseInMemoryDatabase(dbName))
            .AddSingleton<IOptions<NotificationRetentionOptions>>(Options.Create(new NotificationRetentionOptions()))
            .AddSingleton<IOptions<NotificationDeduplicationOptions>>(Options.Create(new NotificationDeduplicationOptions()))
            .AddScoped<INotificationDeduplicationStore, SqlNotificationDeduplicationStore>()
            .AddSingleton<IOutboxPayloadProtector>(protector)
            .AddSingleton(emailSenderMock.Object)
            .AddMassTransitTestHarness(cfg => cfg.AddConsumer<FriendInvitationRequestedConsumer>())
            .BuildServiceProvider(true);

        var harness = provider.GetRequiredService<ITestHarness>();
        await harness.Start();

        var msgId = Guid.NewGuid();
        var eventType = nameof(FriendInvitationRequestedEvent);
        await harness.Bus.Publish(new FriendInvitationRequestedEvent(
            protector.Protect("friend@example.com", msgId, eventType, 1),
            protector.Protect("<script>Sender</script>", msgId, eventType, 1),
            protector.Protect("<img src=x onerror=evil()>", msgId, eventType, 1),
            DateTime.UtcNow), ctx => { ctx.MessageId = msgId; });

        Assert.True(await harness.Consumed.Any<FriendInvitationRequestedEvent>());

        emailSenderMock.Verify(x => x.SendEmailAsync(
            It.Is<EmailSendRequest>(r =>
                r.ToEmail == "friend@example.com" &&
                !r.Body.Contains("<script>") &&
                !r.Body.Contains("<img ") &&
                r.Body.Contains("&lt;script&gt;Sender&lt;/script&gt;") &&
                r.Body.Contains("/register")),
            It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public async Task RedisFixedWindowStore_EnforcesInMemoryLimitAndFailFastWhenDistributedRequired()
    {
        var emptyConfig = new ConfigurationBuilder().Build();
        Assert.Throws<InvalidOperationException>(() =>
            new RedisFixedWindowStore(
                Options.Create(new RedisRateLimitOptions { ConnectionString = string.Empty, RequireDistributed = true }),
                emptyConfig));

        using var localStore = new RedisFixedWindowStore(
            Options.Create(new RedisRateLimitOptions { ConnectionString = string.Empty, RequireDistributed = false }),
            emptyConfig);
        var window = TimeSpan.FromMinutes(1);
        for (var i = 1; i <= 3; i++)
        {
            var lease = await localStore.AcquireAsync("invite-test", "user:u1", permitLimit: 3, window);
            Assert.True(lease.IsAcquired);
        }

        var rejected = await localStore.AcquireAsync("invite-test", "user:u1", permitLimit: 3, window);
        Assert.False(rejected.IsAcquired);
        Assert.NotNull(rejected.RetryAfter);

        var otherUser = await localStore.AcquireAsync("invite-test", "user:u2", permitLimit: 3, window);
        Assert.True(otherUser.IsAcquired);
    }
}
