using System.Security.Cryptography;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Notification.Api.Data;
using Notification.Api.Data.Entities;
using Notification.Api.Services.Interfaces;

namespace Notification.Api.Services.Implementations;

public sealed class NotificationRetentionOptions
{
    public const string SectionName = "NotificationRetention";

    public int ProcessedRetentionDays { get; set; } = 30;
    public bool AllowShortRetentionForTests { get; set; }
    public int CleanupIntervalMinutes { get; set; } = 60;
    public int BatchSize { get; set; } = 500;

    public int ResolveEffectiveRetentionDays()
    {
        if (AllowShortRetentionForTests && ProcessedRetentionDays >= 0)
        {
            return ProcessedRetentionDays;
        }

        // Đảm bảo retention >= 14 ngày để lớn hơn cửa sổ retry + DLQ replay của RabbitMQ
        return Math.Max(ProcessedRetentionDays, 14);
    }
}

public sealed class NotificationDeduplicationOptions
{
    public const string SectionName = "NotificationDeduplication";

    public int LeaseDurationSeconds { get; set; } = 300;
    public int MaxDeliveryAttempts { get; set; } = 10;
}

public sealed class SqlNotificationDeduplicationStore(
    NotificationDbContext dbContext,
    IOptions<NotificationRetentionOptions>? retentionOptions = null,
    IOptions<NotificationDeduplicationOptions>? dedupOptions = null) : INotificationDeduplicationStore
{
    private static readonly string ProcessOwner = $"{Environment.MachineName}:{Environment.ProcessId}";

    private readonly NotificationRetentionOptions _retention = retentionOptions?.Value ?? new NotificationRetentionOptions();
    private readonly NotificationDeduplicationOptions _dedup = dedupOptions?.Value ?? new NotificationDeduplicationOptions();

    public async Task<LeaseAcquisitionResult> TryAcquireAsync(
        Guid messageId,
        string consumerName,
        Guid? correlationId,
        DateTime? utcNow = null,
        CancellationToken cancellationToken = default)
    {
        if (messageId == Guid.Empty)
        {
            throw new ArgumentException("MessageId không được rỗng.", nameof(messageId));
        }

        ArgumentException.ThrowIfNullOrWhiteSpace(consumerName);

        var now = utcNow ?? DateTime.UtcNow;
        var retentionDays = _retention.ResolveEffectiveRetentionDays();
        var leaseDuration = TimeSpan.FromSeconds(Math.Max(_dedup.LeaseDurationSeconds, 5));
        var leaseId = Guid.NewGuid();
        var lockUntil = now.Add(leaseDuration);
        var expiresAt = now.AddDays(retentionDays);

        if (dbContext.Database.IsRelational())
        {
            var entry = new ProcessedMessage
            {
                Id = Guid.NewGuid(),
                ConsumerName = consumerName,
                MessageId = messageId,
                CorrelationId = correlationId,
                Status = ProcessedMessageStatus.Processing,
                AttemptCount = 1,
                LeaseId = leaseId,
                LeaseOwner = ProcessOwner,
                CreatedAtUtc = now,
                LastAttemptAtUtc = now,
                LockedUntilUtc = lockUntil,
                ExpiresAtUtc = expiresAt
            };

            dbContext.ProcessedMessages.Add(entry);
            try
            {
                await dbContext.SaveChangesAsync(cancellationToken);
                return LeaseAcquisitionResult.Acquired(leaseId, 1);
            }
            catch (DbUpdateException ex) when (IsUniqueConstraintViolation(ex))
            {
                dbContext.Entry(entry).State = EntityState.Detached;
            }
        }

        var existing = await dbContext.ProcessedMessages
            .AsNoTracking()
            .FirstOrDefaultAsync(
                x => x.MessageId == messageId && x.ConsumerName == consumerName,
                cancellationToken);

        if (existing == null && !dbContext.Database.IsRelational())
        {
            var inMemEntry = new ProcessedMessage
            {
                Id = Guid.NewGuid(),
                ConsumerName = consumerName,
                MessageId = messageId,
                CorrelationId = correlationId,
                Status = ProcessedMessageStatus.Processing,
                AttemptCount = 1,
                LeaseId = leaseId,
                LeaseOwner = ProcessOwner,
                CreatedAtUtc = now,
                LastAttemptAtUtc = now,
                LockedUntilUtc = lockUntil,
                ExpiresAtUtc = expiresAt
            };
            dbContext.ProcessedMessages.Add(inMemEntry);
            await dbContext.SaveChangesAsync(cancellationToken);
            return LeaseAcquisitionResult.Acquired(leaseId, 1);
        }

        if (existing == null)
        {
            return LeaseAcquisitionResult.InFlight(0);
        }

        if (existing.Status == ProcessedMessageStatus.Succeeded)
        {
            return LeaseAcquisitionResult.AlreadyProcessed(existing.AttemptCount);
        }

        if (existing.Status == ProcessedMessageStatus.Processing &&
            existing.LockedUntilUtc.HasValue &&
            existing.LockedUntilUtc.Value > now)
        {
            return LeaseAcquisitionResult.InFlight(existing.AttemptCount);
        }

        var nextAttempt = existing.AttemptCount + 1;

        if (dbContext.Database.IsRelational())
        {
            var updatedRows = await dbContext.ProcessedMessages
                .Where(x => x.Id == existing.Id
                    && x.RowVersion == existing.RowVersion
                    && (x.Status == ProcessedMessageStatus.Failed
                        || x.Status == ProcessedMessageStatus.DeadLettered
                        || (x.Status == ProcessedMessageStatus.Processing && (x.LockedUntilUtc == null || x.LockedUntilUtc <= now))))
                .ExecuteUpdateAsync(setters => setters
                    .SetProperty(x => x.Status, ProcessedMessageStatus.Processing)
                    .SetProperty(x => x.AttemptCount, nextAttempt)
                    .SetProperty(x => x.LeaseId, leaseId)
                    .SetProperty(x => x.LeaseOwner, ProcessOwner)
                    .SetProperty(x => x.CorrelationId, correlationId ?? existing.CorrelationId)
                    .SetProperty(x => x.LastAttemptAtUtc, now)
                    .SetProperty(x => x.LockedUntilUtc, lockUntil)
                    .SetProperty(x => x.ExpiresAtUtc, expiresAt),
                    cancellationToken);

            return updatedRows == 1
                ? LeaseAcquisitionResult.Acquired(leaseId, nextAttempt)
                : LeaseAcquisitionResult.InFlight(existing.AttemptCount);
        }

        var tracked = await dbContext.ProcessedMessages
            .FirstOrDefaultAsync(x => x.Id == existing.Id, cancellationToken);
        if (tracked == null || tracked.Status == ProcessedMessageStatus.Succeeded)
        {
            return LeaseAcquisitionResult.AlreadyProcessed(existing.AttemptCount);
        }

        tracked.Status = ProcessedMessageStatus.Processing;
        tracked.AttemptCount = nextAttempt;
        tracked.LeaseId = leaseId;
        tracked.LeaseOwner = ProcessOwner;
        tracked.CorrelationId = correlationId ?? tracked.CorrelationId;
        tracked.LastAttemptAtUtc = now;
        tracked.LockedUntilUtc = lockUntil;
        tracked.ExpiresAtUtc = expiresAt;
        await dbContext.SaveChangesAsync(cancellationToken);
        return LeaseAcquisitionResult.Acquired(leaseId, nextAttempt);
    }

    public async Task MarkSucceededAsync(
        Guid messageId,
        string consumerName,
        Guid leaseId,
        DateTime? utcNow = null,
        CancellationToken cancellationToken = default)
    {
        var now = utcNow ?? DateTime.UtcNow;
        var expiresAt = now.AddDays(_retention.ResolveEffectiveRetentionDays());

        if (dbContext.Database.IsRelational())
        {
            await dbContext.ProcessedMessages
                .Where(x => x.MessageId == messageId && x.ConsumerName == consumerName && x.LeaseId == leaseId)
                .ExecuteUpdateAsync(setters => setters
                    .SetProperty(x => x.Status, ProcessedMessageStatus.Succeeded)
                    .SetProperty(x => x.ProcessedAtUtc, now)
                    .SetProperty(x => x.LockedUntilUtc, (DateTime?)null)
                    .SetProperty(x => x.LastErrorCode, (string?)null)
                    .SetProperty(x => x.ExpiresAtUtc, expiresAt),
                    cancellationToken);
            return;
        }

        var tracked = await dbContext.ProcessedMessages
            .FirstOrDefaultAsync(x => x.MessageId == messageId && x.ConsumerName == consumerName && x.LeaseId == leaseId, cancellationToken);
        if (tracked != null)
        {
            tracked.Status = ProcessedMessageStatus.Succeeded;
            tracked.ProcessedAtUtc = now;
            tracked.LockedUntilUtc = null;
            tracked.LastErrorCode = null;
            tracked.ExpiresAtUtc = expiresAt;
            await dbContext.SaveChangesAsync(cancellationToken);
        }
    }

    public async Task MarkFailedAsync(
        Guid messageId,
        string consumerName,
        Guid leaseId,
        string errorCode,
        bool isTerminal = false,
        DateTime? utcNow = null,
        CancellationToken cancellationToken = default)
    {
        var now = utcNow ?? DateTime.UtcNow;
        var expiresAt = now.AddDays(_retention.ResolveEffectiveRetentionDays());
        var sanitizedCode = SanitizeErrorCode(errorCode);
        var nextStatus = isTerminal ? ProcessedMessageStatus.DeadLettered : ProcessedMessageStatus.Failed;

        if (dbContext.Database.IsRelational())
        {
            await dbContext.ProcessedMessages
                .Where(x => x.MessageId == messageId && x.ConsumerName == consumerName && x.LeaseId == leaseId)
                .ExecuteUpdateAsync(setters => setters
                    .SetProperty(x => x.Status, nextStatus)
                    .SetProperty(x => x.LockedUntilUtc, (DateTime?)null)
                    .SetProperty(x => x.LastErrorCode, sanitizedCode)
                    .SetProperty(x => x.ExpiresAtUtc, expiresAt),
                    cancellationToken);
            return;
        }

        var tracked = await dbContext.ProcessedMessages
            .FirstOrDefaultAsync(x => x.MessageId == messageId && x.ConsumerName == consumerName && x.LeaseId == leaseId, cancellationToken);
        if (tracked != null)
        {
            tracked.Status = nextStatus;
            tracked.LockedUntilUtc = null;
            tracked.LastErrorCode = sanitizedCode;
            tracked.ExpiresAtUtc = expiresAt;
            await dbContext.SaveChangesAsync(cancellationToken);
        }
    }

    public async Task<int> PurgeExpiredAsync(DateTime? utcNow = null, CancellationToken cancellationToken = default)
    {
        var now = utcNow ?? DateTime.UtcNow;
        var batchSize = Math.Clamp(_retention.BatchSize, 10, 5000);

        if (dbContext.Database.IsRelational())
        {
            return await dbContext.ProcessedMessages
                .Where(x => (x.Status == ProcessedMessageStatus.Succeeded
                             || x.Status == ProcessedMessageStatus.DeadLettered
                             || x.Status == ProcessedMessageStatus.Failed)
                            && x.ExpiresAtUtc <= now)
                .OrderBy(x => x.ExpiresAtUtc)
                .Take(batchSize)
                .ExecuteDeleteAsync(cancellationToken);
        }

        var expired = await dbContext.ProcessedMessages
            .Where(x => (x.Status == ProcessedMessageStatus.Succeeded
                         || x.Status == ProcessedMessageStatus.DeadLettered
                         || x.Status == ProcessedMessageStatus.Failed)
                        && x.ExpiresAtUtc <= now)
            .OrderBy(x => x.ExpiresAtUtc)
            .Take(batchSize)
            .ToListAsync(cancellationToken);

        if (expired.Count == 0)
        {
            return 0;
        }

        dbContext.ProcessedMessages.RemoveRange(expired);
        await dbContext.SaveChangesAsync(cancellationToken);
        return expired.Count;
    }

    internal static string SanitizeErrorCode(string? rawErrorCode)
    {
        if (string.IsNullOrWhiteSpace(rawErrorCode))
        {
            return "UNKNOWN_ERROR";
        }

        Span<char> buffer = stackalloc char[Math.Min(rawErrorCode.Length, 64)];
        var len = 0;
        foreach (var ch in rawErrorCode.Trim())
        {
            if (len >= buffer.Length)
            {
                break;
            }

            if ((ch >= 'A' && ch <= 'Z') || (ch >= '0' && ch <= '9') || ch == '_')
            {
                buffer[len++] = ch;
            }
            else if (ch >= 'a' && ch <= 'z')
            {
                buffer[len++] = char.ToUpperInvariant(ch);
            }
            else
            {
                buffer[len++] = '_';
            }
        }

        return len == 0 ? "UNKNOWN_ERROR" : new string(buffer[..len]);
    }

    internal static string ClassifyExceptionErrorCode(Exception ex) => ex switch
    {
        CryptographicException => "OUTBOX_DECRYPT_FAILED",
        TimeoutException => "DELIVERY_TIMEOUT",
        _ => "CONSUMER_EXECUTION_FAILED"
    };

    private static bool IsUniqueConstraintViolation(DbUpdateException ex)
    {
        return ex.InnerException is SqlException sqlEx && (sqlEx.Number == 2601 || sqlEx.Number == 2627);
    }
}
