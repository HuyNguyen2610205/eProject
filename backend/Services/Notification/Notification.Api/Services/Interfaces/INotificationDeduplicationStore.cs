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
    public LeaseLostException(Guid messageId, string consumerName, Guid leaseId)
        : base($"Lease '{leaseId}' đã hết hạn hoặc thuộc về worker khác cho MessageId={messageId} ({consumerName}).")
    {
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

    Task<int> PurgeExpiredAsync(
        DateTime? utcNow = null,
        CancellationToken cancellationToken = default);
}
