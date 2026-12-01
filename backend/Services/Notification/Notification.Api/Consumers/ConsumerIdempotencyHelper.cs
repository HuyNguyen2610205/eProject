using GiveAid.Shared;
using MassTransit;
using Notification.Api.Services.Implementations;
using Notification.Api.Services.Interfaces;

namespace Notification.Api.Consumers;

internal static class ConsumerIdempotencyHelper
{
    public static async Task ExecuteIdempotentlyAsync<TMessage>(
        ConsumeContext<TMessage> context,
        INotificationDeduplicationStore deduplicationStore,
        ILogger logger,
        string consumerName,
        Func<CancellationToken, Task<bool>> action) where TMessage : class
    {
        ArgumentNullException.ThrowIfNull(deduplicationStore);

        var messageId = context.MessageId;
        if (!messageId.HasValue || messageId.Value == Guid.Empty)
        {
            throw new PermanentNotificationException(
                "MISSING_MESSAGE_ID",
                $"Consumer '{consumerName}' từ chối xử lý message thiếu MessageId hợp lệ.");
        }

        var acquisition = await deduplicationStore.TryAcquireAsync(
            messageId.Value,
            consumerName,
            context.CorrelationId,
            cancellationToken: context.CancellationToken);

        if (acquisition.Status == LeaseAcquisitionStatus.AlreadyProcessed)
        {
            logger.LogInformation(
                "RabbitMQ Consumer {Consumer}: Bỏ qua message đã xử lý MessageId={MessageId}, CorrelationId={CorrelationId}.",
                consumerName,
                messageId,
                context.CorrelationId);
            return;
        }

        if (acquisition.Status == LeaseAcquisitionStatus.InFlightByAnotherWorker || !acquisition.LeaseId.HasValue)
        {
            logger.LogWarning(
                "RabbitMQ Consumer {Consumer}: MessageId={MessageId} đang có worker khác giữ lease xử lý; đẩy retry.",
                consumerName,
                messageId);
            throw new InvalidOperationException($"Message '{messageId}' is currently in-flight for consumer '{consumerName}'.");
        }

        var leaseId = acquisition.LeaseId.Value;
        var maxAttempts = Math.Max(deduplicationStore.MaxDeliveryAttempts, 1);

        using var actionCts = CancellationTokenSource.CreateLinkedTokenSource(context.CancellationToken);
        using var heartbeatCts = new CancellationTokenSource();
        var leaseLostObserved = 0;

        var heartbeatInterval = ResolveHeartbeatInterval(deduplicationStore.LeaseDuration);
        var heartbeatTask = RunLeaseHeartbeatAsync(
            deduplicationStore,
            messageId.Value,
            consumerName,
            leaseId,
            heartbeatInterval,
            heartbeatCts.Token,
            () =>
            {
                Interlocked.Exchange(ref leaseLostObserved, 1);
                actionCts.Cancel();
            },
            logger);

        try
        {
            var succeeded = await action(actionCts.Token);
            await StopHeartbeatAsync(heartbeatCts, heartbeatTask);

            if (Volatile.Read(ref leaseLostObserved) == 1)
            {
                throw new LeaseLostException(messageId.Value, consumerName, leaseId);
            }

            if (!succeeded)
            {
                var isTerminal = acquisition.AttemptCount >= maxAttempts;
                var failOutcome = await deduplicationStore.MarkFailedAsync(
                    messageId.Value,
                    consumerName,
                    leaseId,
                    "SMTP_DELIVERY_FAILED",
                    isTerminal: isTerminal,
                    cancellationToken: CancellationToken.None);

                if (failOutcome == LeaseMutationOutcome.LeaseLost)
                {
                    logger.LogWarning(
                        "RabbitMQ Consumer {Consumer}: Mất quyền lease trước khi ghi Failed cho MessageId={MessageId}, LeaseId={LeaseId}.",
                        consumerName,
                        messageId,
                        leaseId);
                    throw new LeaseLostException(messageId.Value, consumerName, leaseId);
                }

                logger.LogWarning(
                    "RabbitMQ Consumer {Consumer}: Gửi thông báo thất bại MessageId={MessageId}, Attempt={Attempt}/{MaxAttempts}, Terminal={Terminal}.",
                    consumerName,
                    messageId,
                    acquisition.AttemptCount,
                    maxAttempts,
                    isTerminal);

                if (isTerminal)
                {
                    throw new PermanentNotificationException(
                        "SMTP_DELIVERY_FAILED",
                        $"Consumer '{consumerName}' exhausted max delivery attempts ({maxAttempts}) for MessageId={messageId}.");
                }

                throw new DeliveryRetryableException($"Consumer '{consumerName}' failed to deliver notification for MessageId={messageId}.");
            }

            var completeOutcome = await deduplicationStore.MarkSucceededAsync(
                messageId.Value,
                consumerName,
                leaseId,
                cancellationToken: CancellationToken.None);

            if (completeOutcome == LeaseMutationOutcome.LeaseLost)
            {
                logger.LogWarning(
                    "RabbitMQ Consumer {Consumer}: Mất quyền lease trước khi ghi Succeeded cho MessageId={MessageId}, LeaseId={LeaseId}.",
                    consumerName,
                    messageId,
                    leaseId);
                throw new LeaseLostException(messageId.Value, consumerName, leaseId);
            }
        }
        catch (Exception ex) when (ex is not DeliveryRetryableException and not PermanentNotificationException and not LeaseLostException)
        {
            await StopHeartbeatAsync(heartbeatCts, heartbeatTask);

            if (Volatile.Read(ref leaseLostObserved) == 1)
            {
                throw new LeaseLostException(messageId.Value, consumerName, leaseId);
            }

            var (errorCode, isPermanent) = SqlNotificationDeduplicationStore.ClassifyException(ex);
            var isTerminal = isPermanent || acquisition.AttemptCount >= maxAttempts;

            var failOutcome = await deduplicationStore.MarkFailedAsync(
                messageId.Value,
                consumerName,
                leaseId,
                errorCode,
                isTerminal: isTerminal,
                cancellationToken: CancellationToken.None);

            if (failOutcome == LeaseMutationOutcome.LeaseLost)
            {
                logger.LogWarning(
                    "RabbitMQ Consumer {Consumer}: Mất quyền lease khi ghi lỗi {ErrorCode} cho MessageId={MessageId}, LeaseId={LeaseId}.",
                    consumerName,
                    errorCode,
                    messageId,
                    leaseId);
                throw new LeaseLostException(messageId.Value, consumerName, leaseId);
            }

            if (isPermanent)
            {
                throw new PermanentNotificationException(
                    errorCode,
                    $"Permanent notification failure ({errorCode}) for MessageId={messageId}.",
                    ex);
            }

            throw;
        }
        finally
        {
            await StopHeartbeatAsync(heartbeatCts, heartbeatTask);
        }
    }

    internal static TimeSpan ResolveHeartbeatInterval(TimeSpan leaseDuration)
    {
        // Chu kỳ heartbeat bằng 1/3 LeaseDuration (tối đa 60s, tối thiểu 100ms) để gia hạn kịp trước khi hết hạn
        var millis = Math.Clamp(leaseDuration.TotalMilliseconds / 3.0, 100.0, 60_000.0);
        return TimeSpan.FromMilliseconds(millis);
    }

    private static async Task RunLeaseHeartbeatAsync(
        INotificationDeduplicationStore store,
        Guid messageId,
        string consumerName,
        Guid leaseId,
        TimeSpan interval,
        CancellationToken ct,
        Action onLeaseLost,
        ILogger logger)
    {
        try
        {
            while (!ct.IsCancellationRequested)
            {
                await Task.Delay(interval, ct);
                if (ct.IsCancellationRequested)
                {
                    break;
                }

                var outcome = await store.RenewLeaseAsync(messageId, consumerName, leaseId, cancellationToken: ct);
                if (outcome == LeaseMutationOutcome.LeaseLost)
                {
                    logger.LogWarning(
                        "RabbitMQ Consumer {Consumer}: RenewLease thất bại (LeaseLost) cho MessageId={MessageId}, LeaseId={LeaseId}.",
                        consumerName,
                        messageId,
                        leaseId);
                    onLeaseLost();
                    break;
                }
            }
        }
        catch (OperationCanceledException) when (ct.IsCancellationRequested)
        {
            // Expected on normal completion
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "RabbitMQ Consumer {Consumer}: Lỗi khi renew lease cho MessageId={MessageId}.", consumerName, messageId);
        }
    }

    private static async Task StopHeartbeatAsync(CancellationTokenSource heartbeatCts, Task heartbeatTask)
    {
        if (!heartbeatCts.IsCancellationRequested)
        {
            await heartbeatCts.CancelAsync();
        }

        try
        {
            await heartbeatTask;
        }
        catch (OperationCanceledException)
        {
            // Ignore cancellation
        }
    }

    private sealed class DeliveryRetryableException(string message) : InvalidOperationException(message);
}
