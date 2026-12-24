using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace Content.Api.Data.Entities;

[Table("Queries")]
public class Query
{
    [Key]
    public int Id { get; set; }

    public Guid? UserId { get; set; }

    [Required]
    [MaxLength(150)]
    public string FullName { get; set; } = string.Empty;

    [Required]
    [MaxLength(256)]
    public string Email { get; set; } = string.Empty;

    [MaxLength(50)]
    public string? Phone { get; set; }

    [Required]
    [MaxLength(250)]
    public string Subject { get; set; } = string.Empty;

    [Required]
    public string Message { get; set; } = string.Empty;

    [Required]
    [MaxLength(50)]
    [ConcurrencyCheck]
    public string Status { get; set; } = "Open"; // Open, InProgress, Resolved

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    [ConcurrencyCheck]
    public DateTime? ResolvedAt { get; set; }

    public virtual ICollection<QueryReply> Replies { get; set; } = new List<QueryReply>();
    public virtual ICollection<QueryStatusHistory> StatusHistories { get; set; } = new List<QueryStatusHistory>();
}

[Table("QueryReplies")]
public class QueryReply
{
    [Key]
    public int Id { get; set; }

    public int QueryId { get; set; }

    [ForeignKey(nameof(QueryId))]
    public virtual Query? Query { get; set; }

    public Guid ResponderUserId { get; set; }

    [Required]
    public string ReplyMessage { get; set; } = string.Empty;

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

[Table("QueryStatusHistories")]
public class QueryStatusHistory
{
    [Key]
    public int Id { get; set; }

    public int QueryId { get; set; }

    [ForeignKey(nameof(QueryId))]
    public virtual Query? Query { get; set; }

    [MaxLength(50)]
    public string? FromStatus { get; set; }

    [Required]
    [MaxLength(50)]
    public string ToStatus { get; set; } = string.Empty;

    public Guid? ActorUserId { get; set; }

    [MaxLength(500)]
    public string? Reason { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
