using MassTransit;
using Microsoft.Extensions.Caching.Memory;
using Notification.Api.Services.Implementations;
using Notification.Api.Services.Interfaces;

namespace Notification.Api.Consumers;

internal static class ConsumerIdempotencyHelper
{
    private static readonly TimeSpan ProcessedTtl = TimeSpan.FromHours(24);
    private const int DefaultMaxDeliveryAttempts = 10;

    public static async Task ExecuteIdempotentlyAsync<TMessage>(
        ConsumeContext<TMessage> context,
        INotificationDeduplicationStore? deduplicationStore,
        IMemoryCache? memoryCache,
        ILogger logger,
        string consumerName,
        Func<Task<bool>> action) where TMessage : class
    {
        var messageId = context.MessageId;
        if (!messageId.HasValue || messageId.Value == Guid.Empty)
        {
            throw new InvalidOperationException($"Consumer '{consumerName}' từ chối xử lý message thiếu MessageId hợp lệ.");
        }

        if (deduplicationStore != null)
        {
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
            try
            {
                var succeeded = await action();
                if (!succeeded)
                {
                    await deduplicationStore.MarkFailedAsync(
                        messageId.Value,
                        consumerName,
                        leaseId,
                        "SMTP_DELIVERY_FAILED",
                        isTerminal: acquisition.AttemptCount >= DefaultMaxDeliveryAttempts,
                        cancellationToken: CancellationToken.None);

                    logger.LogWarning(
                        "RabbitMQ Consumer {Consumer}: Gửi thông báo thất bại MessageId={MessageId}, Attempt={Attempt}; đẩy về retry/error queue.",
                        consumerName,
                        messageId,
                        acquisition.AttemptCount);
                    throw new InvalidOperationException($"Consumer '{consumerName}' failed to deliver notification for MessageId={messageId}.");
                }

                await deduplicationStore.MarkSucceededAsync(
                    messageId.Value,
                    consumerName,
                    leaseId,
                    cancellationToken: CancellationToken.None);
                return;
            }
            catch (Exception ex) when (ex is not InvalidOperationException || !ex.Message.Contains("failed to deliver notification", StringComparison.Ordinal))
            {
                await deduplicationStore.MarkFailedAsync(
                    messageId.Value,
                    consumerName,
                    leaseId,
                    SqlNotificationDeduplicationStore.ClassifyExceptionErrorCode(ex),
                    isTerminal: acquisition.AttemptCount >= DefaultMaxDeliveryAttempts,
                    cancellationToken: CancellationToken.None);
                throw;
            }
        }

        var cacheKey = $"notification:processed:{consumerName}:{messageId.Value:N}";
        if (memoryCache != null && memoryCache.TryGetValue(cacheKey, out _))
        {
            logger.LogInformation(
                "RabbitMQ Consumer {Consumer}: Bỏ qua message trùng lặp MessageId={MessageId}, CorrelationId={CorrelationId}.",
                consumerName,
                messageId,
                context.CorrelationId);
            return;
        }

        var memSucceeded = await action();
        if (!memSucceeded)
        {
            logger.LogWarning(
                "RabbitMQ Consumer {Consumer}: Xử lý thất bại MessageId={MessageId}, CorrelationId={CorrelationId}; đẩy về retry/error queue.",
                consumerName,
                messageId,
                context.CorrelationId);
            throw new InvalidOperationException($"Consumer '{consumerName}' failed to deliver notification for MessageId={messageId}.");
        }

        memoryCache?.Set(cacheKey, true, ProcessedTtl);
    }
}
