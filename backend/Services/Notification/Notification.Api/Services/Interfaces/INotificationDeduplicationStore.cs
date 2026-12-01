namespace Notification.Api.Services.Interfaces;

public enum LeaseAcquisitionStatus
{
    Acquired,
    AlreadyProcessed,
    InFlightByAnotherWorker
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
    Task<LeaseAcquisitionResult> TryAcquireAsync(
        Guid messageId,
        string consumerName,
        Guid? correlationId,
        DateTime? utcNow = null,
        CancellationToken cancellationToken = default);

    Task MarkSucceededAsync(
        Guid messageId,
        string consumerName,
        Guid leaseId,
        DateTime? utcNow = null,
        CancellationToken cancellationToken = default);

    Task MarkFailedAsync(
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
