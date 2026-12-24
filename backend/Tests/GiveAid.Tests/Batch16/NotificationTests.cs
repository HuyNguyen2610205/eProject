using GiveAid.Shared;
using Microsoft.EntityFrameworkCore;
using Notification.Api.Data;
using Notification.Api.Services.Implementations;
using Store = Notification.Api.Services.Implementations.SqlNotificationDeduplicationStore;

namespace GiveAid.Tests.Batch16;

public class NotificationTests
{
    private static NotificationDbContext OpenStore() => new(
        new DbContextOptionsBuilder<NotificationDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options);

    [Fact]
    public async Task B16_041_InvalidMessageCannotAcquireALease()
    {
        await using var db = OpenStore();
        var error = await Assert.ThrowsAsync<ArgumentException>(() =>
            new Store(db).TryAcquireAsync(Guid.Empty, "Mail", null));
        Assert.Equal("messageId", error.ParamName);
        Assert.Empty(db.ProcessedMessages);
    }

    [Fact]
    public async Task B16_042_EmptyDeadLetterIdIsRejectedBeforePersistence()
    {
        await using var db = OpenStore();
        var error = await Assert.ThrowsAsync<ArgumentException>(() =>
            new Store(db).RequeueDeadLetteredAsync(Guid.Empty, "Mail"));
        Assert.Equal("messageId", error.ParamName);
        Assert.Empty(db.ChangeTracker.Entries());
    }

    [Fact]
    public void B16_043_NegativeRetentionCannotBeApprovedEvenForTests()
    {
        var options = new NotificationRetentionOptions { ProcessedRetentionDays = -1, AllowShortRetentionForTests = true };
        Assert.False(options.EnsureExceedsRetryWindow(new NotificationDeliveryRetryOptions()));
        Assert.True(options.ResolveEffectiveRetentionDays() >= 14);
    }

    [Fact]
    public void B16_044_WhitespaceFailureProducesStableFallbackCode()
    {
        Assert.Equal("UNKNOWN_ERROR", Store.SanitizeErrorCode(" \t "));
    }

    [Fact]
    public void B16_045_ExternalFailureCodeIsBoundedAndSafeToPersist()
    {
        var input = "  mail.5-X_" + new string('a', 80);
        Assert.Equal("MAIL_5_X_" + new string('A', 55), Store.SanitizeErrorCode(input));
    }

    [Fact]
    public void B16_046_RenewalRecognizesWrappedStorageConcurrencyFailure()
    {
        var wrapped = new InvalidOperationException("store", new DbUpdateConcurrencyException("row changed"));
        Assert.True(Store.IsTransientRenewalException(wrapped));
    }

    [Fact]
    public void B16_047_RenewalDoesNotRetryInvalidConfiguration()
    {
        var wrapped = new InvalidOperationException("store", new ArgumentOutOfRangeException("lease"));
        Assert.False(Store.IsTransientRenewalException(wrapped));
    }

    [Fact]
    public void B16_048_InvalidMessageArgumentIsPermanentWithoutLeakingDetails()
    {
        Assert.Equal(("INVALID_MESSAGE_ARGUMENT", true), Store.ClassifyException(new ArgumentNullException("recipient")));
    }

    [Fact]
    public void B16_049_UnknownConsumerFailureCanBeRetried()
    {
        Assert.Equal(("CONSUMER_EXECUTION_FAILED", false), Store.ClassifyException(new InvalidOperationException("worker")));
    }

    [Fact]
    public void B16_050_PermanentDeliveryDecisionOverridesInnerTimeout()
    {
        var error = new PermanentNotificationException("RECIPIENT_INVALID", "Delivery rejected", new TimeoutException());
        Assert.Equal(("RECIPIENT_INVALID", true), Store.ClassifyException(error));
    }
}
