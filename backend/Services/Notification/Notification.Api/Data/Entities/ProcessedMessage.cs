using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace Notification.Api.Data.Entities;

public static class ProcessedMessageStatus
{
    public const string Processing = "Processing";
    public const string Succeeded = "Succeeded";
    public const string Failed = "Failed";
    public const string DeadLettered = "DeadLettered";
}

[Table("ProcessedMessages")]
public class ProcessedMessage
{
    [Key]
    public Guid Id { get; set; }

    [Required]
    [MaxLength(128)]
    public string ConsumerName { get; set; } = string.Empty;

    public Guid MessageId { get; set; }

    public Guid? CorrelationId { get; set; }

    [Required]
    [MaxLength(32)]
    public string Status { get; set; } = ProcessedMessageStatus.Processing;

    public int AttemptCount { get; set; } = 1;

    public Guid? LeaseId { get; set; }

    [MaxLength(128)]
    public string? LeaseOwner { get; set; }

    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;

    public DateTime? LastAttemptAtUtc { get; set; }

    public DateTime? LockedUntilUtc { get; set; }

    public DateTime? ProcessedAtUtc { get; set; }

    public DateTime ExpiresAtUtc { get; set; }

    [MaxLength(128)]
    public string? LastErrorCode { get; set; }

    [Timestamp]
    public byte[] RowVersion { get; set; } = [];
}
