using System.Diagnostics;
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
                "RabbitMQ Consumer {Consumer}: Bỏ qua message đã xử lý hoặc đang bị DeadLettered MessageId={MessageId}, CorrelationId={CorrelationId}.",
                consumerName,
                messageId,
                context.CorrelationId);
            return;
        }

        if (acquisition.Status == LeaseAcquisitionStatus.InFlightByAnotherWorker || !acquisition.LeaseId.HasValue)
        {
            logger.LogWarning(
                "RabbitMQ Consumer {Consumer}: MessageId={MessageId}, CorrelationId={CorrelationId} đang có worker khác giữ lease xử lý; đẩy retry.",
                consumerName,
                messageId,
                context.CorrelationId);
            throw new InvalidOperationException($"Message '{messageId}' is currently in-flight for consumer '{consumerName}'.");
        }

        var leaseId = acquisition.LeaseId.Value;
        var maxAttempts = Math.Max(deduplicationStore.MaxDeliveryAttempts, 1);

        using var actionCts = CancellationTokenSource.CreateLinkedTokenSource(context.CancellationToken);
        using var heartbeatCts = CancellationTokenSource.CreateLinkedTokenSource(context.CancellationToken);
        var leaseLostObserved = 0;
        var leaseLossReason = "LEASE_LOST";

        var heartbeatInterval = ResolveHeartbeatInterval(deduplicationStore.LeaseDuration);
        var heartbeatTask = RunLeaseHeartbeatAsync(
            deduplicationStore,
            messageId.Value,
            context.CorrelationId,
            consumerName,
            leaseId,
            heartbeatInterval,
            heartbeatCts.Token,
            reasonCode =>
            {
                Volatile.Write(ref leaseLossReason, reasonCode);
                Interlocked.Exchange(ref leaseLostObserved, 1);
                try
                {
                    if (!actionCts.IsCancellationRequested)
                    {
                        actionCts.Cancel();
                    }
                }
                catch (ObjectDisposedException)
                {
                    // actionCts already disposed on completion
                }
            },
            logger);

        var stateCommitted = false;
        try
        {
            var succeeded = await action(actionCts.Token);
            await StopHeartbeatAsync(heartbeatCts, heartbeatTask);

            // Tuyệt đối không ghi Succeeded/Failed nếu heartbeat không xác nhận được quyền sở hữu lease
            if (Volatile.Read(ref leaseLostObserved) == 1)
            {
                throw new LeaseLostException(messageId.Value, consumerName, leaseId, Volatile.Read(ref leaseLossReason));
            }

            if (!succeeded)
            {
                var isTerminal = acquisition.AttemptCount >= maxAttempts;
                var failOutcome = await TryMarkFailedSafelyAsync(
                    deduplicationStore,
                    messageId.Value,
                    consumerName,
                    leaseId,
                    "SMTP_DELIVERY_FAILED",
                    isTerminal,
                    logger);
                stateCommitted = true;

                if (failOutcome == LeaseMutationOutcome.LeaseLost)
                {
                    throw new LeaseLostException(messageId.Value, consumerName, leaseId);
                }

                logger.LogWarning(
                    "RabbitMQ Consumer {Consumer}: Gửi thông báo thất bại MessageId={MessageId}, LeaseId={LeaseId}, CorrelationId={CorrelationId}, Attempt={Attempt}/{MaxAttempts}, Terminal={Terminal}.",
                    consumerName,
                    messageId,
                    leaseId,
                    context.CorrelationId,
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

            stateCommitted = true;
            var completeOutcome = await deduplicationStore.MarkSucceededAsync(
                messageId.Value,
                consumerName,
                leaseId,
                cancellationToken: CancellationToken.None);

            if (completeOutcome == LeaseMutationOutcome.LeaseLost)
            {
                logger.LogWarning(
                    "RabbitMQ Consumer {Consumer}: Mất quyền lease trước khi ghi Succeeded MessageId={MessageId}, LeaseId={LeaseId}, CorrelationId={CorrelationId}.",
                    consumerName,
                    messageId,
                    leaseId,
                    context.CorrelationId);
                throw new LeaseLostException(messageId.Value, consumerName, leaseId);
            }
        }
        catch (Exception ex) when (!stateCommitted && ex is not LeaseLostException)
        {
            await StopHeartbeatAsync(heartbeatCts, heartbeatTask);

            if (Volatile.Read(ref leaseLostObserved) == 1)
            {
                throw new LeaseLostException(messageId.Value, consumerName, leaseId, Volatile.Read(ref leaseLossReason));
            }

            var (errorCode, isPermanent) = SqlNotificationDeduplicationStore.ClassifyException(ex);
            var isTerminal = isPermanent || acquisition.AttemptCount >= maxAttempts;

            var failOutcome = await TryMarkFailedSafelyAsync(
                deduplicationStore,
                messageId.Value,
                consumerName,
                leaseId,
                errorCode,
                isTerminal,
                logger);

            if (failOutcome == LeaseMutationOutcome.LeaseLost)
            {
                throw new LeaseLostException(messageId.Value, consumerName, leaseId);
            }

            if (isPermanent)
            {
                if (ex is PermanentNotificationException)
                {
                    throw;
                }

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

    private static async Task<LeaseMutationOutcome> TryMarkFailedSafelyAsync(
        INotificationDeduplicationStore store,
        Guid messageId,
        string consumerName,
        Guid leaseId,
        string errorCode,
        bool isTerminal,
        ILogger logger)
    {
        try
        {
            var outcome = await store.MarkFailedAsync(
                messageId,
                consumerName,
                leaseId,
                errorCode,
                isTerminal: isTerminal,
                cancellationToken: CancellationToken.None);

            if (outcome == LeaseMutationOutcome.LeaseLost)
            {
                logger.LogWarning(
                    "RabbitMQ Consumer {Consumer}: Mất quyền lease khi ghi {ErrorCode} MessageId={MessageId}, LeaseId={LeaseId}.",
                    consumerName,
                    errorCode,
                    messageId,
                    leaseId);
            }

            return outcome;
        }
        catch (Exception dbEx)
        {
            // F-02 mục 8: khi Database outage không xác nhận được quyền sở hữu lease, không ghi đè mù; để lease hết hạn tự reclaim.
            var (dbErrCode, _) = SqlNotificationDeduplicationStore.ClassifyException(dbEx);
            logger.LogError(
                dbEx,
                "RabbitMQ Consumer {Consumer}: Không thể ghi trạng thái Failed do lỗi Database ({DbErrorCode}) MessageId={MessageId}, LeaseId={LeaseId}; giữ lease hết hạn để reclaim.",
                consumerName,
                dbErrCode,
                messageId,
                leaseId);
            throw new LeaseLostException(messageId, consumerName, leaseId, "MARK_FAILED_DB_OUTAGE");
        }
    }

    internal static TimeSpan ResolveHeartbeatInterval(TimeSpan leaseDuration)
    {
        // Chu kỳ heartbeat bằng 1/3 LeaseDuration (tối đa 60s, tối thiểu 50ms cho unit tests)
        var millis = Math.Clamp(leaseDuration.TotalMilliseconds / 3.0, 50.0, 60_000.0);
        return TimeSpan.FromMilliseconds(millis);
    }

    internal static async Task RunLeaseHeartbeatAsync(
        INotificationDeduplicationStore store,
        Guid messageId,
        Guid? correlationId,
        string consumerName,
        Guid leaseId,
        TimeSpan interval,
        CancellationToken ct,
        Action<string> onLeaseLost,
        ILogger logger)
    {
        var lastConfirmed = Stopwatch.StartNew();
        var safetyWindow = store.LeaseDuration - store.LeaseSafetyMargin;
        if (safetyWindow <= TimeSpan.Zero)
        {
            safetyWindow = TimeSpan.FromTicks(store.LeaseDuration.Ticks * 2 / 3);
        }

        while (!ct.IsCancellationRequested)
        {
            try
            {
                await Task.Delay(interval, ct);
            }
            catch (OperationCanceledException) when (ct.IsCancellationRequested)
            {
                return;
            }

            if (ct.IsCancellationRequested)
            {
                return;
            }

            if (lastConfirmed.Elapsed >= safetyWindow)
            {
                logger.LogError(
                    "RabbitMQ Consumer {Consumer}: Không thể xác nhận gia hạn lease trước ngưỡng an toàn MessageId={MessageId}, LeaseId={LeaseId}, CorrelationId={CorrelationId}.",
                    consumerName,
                    messageId,
                    leaseId,
                    correlationId);
                onLeaseLost("LEASE_SAFETY_MARGIN_EXCEEDED");
                return;
            }

            var renewed = false;
            var maxTransientRetries = Math.Clamp(store.RenewalMaxTransientRetries, 0, 10);

            for (var attempt = 0; attempt <= maxTransientRetries && !ct.IsCancellationRequested; attempt++)
            {
                try
                {
                    var outcome = await store.RenewLeaseAsync(messageId, consumerName, leaseId, cancellationToken: ct);
                    if (outcome == LeaseMutationOutcome.Updated)
                    {
                        lastConfirmed.Restart();
                        renewed = true;
                        break;
                    }

                    logger.LogWarning(
                        "RabbitMQ Consumer {Consumer}: RenewLease trả về LeaseLost MessageId={MessageId}, LeaseId={LeaseId}, CorrelationId={CorrelationId}.",
                        consumerName,
                        messageId,
                        leaseId,
                        correlationId);
                    onLeaseLost("LEASE_LOST");
                    return;
                }
                catch (OperationCanceledException) when (ct.IsCancellationRequested)
                {
                    return;
                }
                catch (Exception ex)
                {
                    var isTransient = SqlNotificationDeduplicationStore.IsTransientRenewalException(ex);
                    var (errorCode, _) = SqlNotificationDeduplicationStore.ClassifyException(ex);
                    var remainingSafety = safetyWindow - lastConfirmed.Elapsed;

                    if (!isTransient || attempt >= maxTransientRetries || remainingSafety <= TimeSpan.FromMilliseconds(15))
                    {
                        var reasonCode = isTransient ? "RENEWAL_TRANSIENT_EXHAUSTED" : "RENEWAL_PERMANENT_FAILURE";
                        logger.LogError(
                            ex,
                            "RabbitMQ Consumer {Consumer}: Fail-closed do gia hạn lease thất bại ({ReasonCode}, ErrorCode={ErrorCode}) MessageId={MessageId}, LeaseId={LeaseId}, CorrelationId={CorrelationId}.",
                            consumerName,
                            reasonCode,
                            errorCode,
                            messageId,
                            leaseId,
                            correlationId);
                        onLeaseLost(reasonCode);
                        return;
                    }

                    var rawBackoffMs = store.RenewalBackoffBase.TotalMilliseconds * Math.Pow(2, attempt);
                    var maxSafeMs = Math.Max(remainingSafety.TotalMilliseconds - 10.0, 5.0);
                    var boundedDelay = TimeSpan.FromMilliseconds(Math.Clamp(rawBackoffMs, 5.0, maxSafeMs));

                    logger.LogWarning(
                        ex,
                        "RabbitMQ Consumer {Consumer}: Lỗi tạm thời khi gia hạn lease ({ErrorCode}), thử lại lần {Attempt}/{MaxRetries} sau {DelayMs}ms MessageId={MessageId}, LeaseId={LeaseId}, CorrelationId={CorrelationId}.",
                        consumerName,
                        errorCode,
                        attempt + 1,
                        maxTransientRetries,
                        (int)boundedDelay.TotalMilliseconds,
                        messageId,
                        leaseId,
                        correlationId);

                    try
                    {
                        await Task.Delay(boundedDelay, ct);
                    }
                    catch (OperationCanceledException) when (ct.IsCancellationRequested)
                    {
                        return;
                    }
                }
            }

            if (!renewed)
            {
                onLeaseLost("LEASE_UNCONFIRMED");
                return;
            }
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
            // Ignore cancellation on completion
        }
    }

    private sealed class DeliveryRetryableException(string message) : InvalidOperationException(message);
}
