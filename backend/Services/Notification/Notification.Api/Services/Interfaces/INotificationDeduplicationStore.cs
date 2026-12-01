namespace Notification.Api.Services.Interfaces;

public enum LeaseAcquisitionStatus
{
    Acquired,
    AlreadyProcessed,
    InFlightByAnotherWorker
}

public enum LeaseMutationOutcome
{
    Updated,
    LeaseLost
}

public sealed class LeaseLostException : InvalidOperationException
{
    public string ReasonCode { get; }

    public LeaseLostException(Guid messageId, string consumerName, Guid leaseId, string reasonCode = "LEASE_LOST")
        : base($"Lease '{leaseId}' không còn được xác nhận ({reasonCode}) cho MessageId={messageId} ({consumerName}).")
    {
        ReasonCode = reasonCode;
    }
}

public sealed record LeaseAcquisitionResult(
    LeaseAcquisitionStatus Status,
    Guid? LeaseId = null,
    int AttemptCount = 0)
{
    public static LeaseAcquisitionResult Acquired(Guid leaseId, int attemptCount)
        => new(LeaseAcquisitionStatus.Acquired, leaseId, attemptCount);

    public static LeaseAcquisitionResult AlreadyProcessed(int attemptCount)
        => new(LeaseAcquisitionStatus.AlreadyProcessed, null, attemptCount);

    public static LeaseAcquisitionResult InFlight(int attemptCount)
        => new(LeaseAcquisitionStatus.InFlightByAnotherWorker, null, attemptCount);
}

public interface INotificationDeduplicationStore
{
    TimeSpan LeaseDuration { get; }
    int MaxDeliveryAttempts { get; }
    int RenewalMaxTransientRetries => 3;
    TimeSpan RenewalBackoffBase => TimeSpan.FromMilliseconds(250);
    TimeSpan LeaseSafetyMargin => TimeSpan.FromTicks(LeaseDuration.Ticks / 3);

    Task<LeaseAcquisitionResult> TryAcquireAsync(
        Guid messageId,
        string consumerName,
        Guid? correlationId,
        DateTime? utcNow = null,
        CancellationToken cancellationToken = default);

    Task<LeaseMutationOutcome> RenewLeaseAsync(
        Guid messageId,
        string consumerName,
        Guid leaseId,
        DateTime? utcNow = null,
        CancellationToken cancellationToken = default);

    Task<LeaseMutationOutcome> MarkSucceededAsync(
        Guid messageId,
        string consumerName,
        Guid leaseId,
        DateTime? utcNow = null,
        CancellationToken cancellationToken = default);

    Task<LeaseMutationOutcome> MarkFailedAsync(
        Guid messageId,
        string consumerName,
        Guid leaseId,
        string errorCode,
        bool isTerminal = false,
        DateTime? utcNow = null,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Mở khóa có kiểm soát cho một bản ghi DeadLettered trước khi Admin/Ops redrive từ queue *_error (F-03).
    /// Bảo toàn lịch sử bản ghi trong NotificationDb, đưa Status về Failed và đặt lại AttemptCount=0.
    /// </summary>
    Task<bool> RequeueDeadLetteredAsync(
        Guid messageId,
        string consumerName,
        DateTime? utcNow = null,
        CancellationToken cancellationToken = default);

    Task<int> PurgeExpiredAsync(
        DateTime? utcNow = null,
        CancellationToken cancellationToken = default);
}
