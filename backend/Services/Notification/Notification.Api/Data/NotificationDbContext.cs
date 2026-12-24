using Microsoft.EntityFrameworkCore;
using Notification.Api.Data.Entities;

namespace Notification.Api.Data;

public class NotificationDbContext(DbContextOptions<NotificationDbContext> options) : DbContext(options)
{
    public DbSet<ProcessedMessage> ProcessedMessages { get; set; } = null!;

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.Entity<ProcessedMessage>(entity =>
        {
            entity.ToTable("ProcessedMessages", table =>
            {
                table.HasCheckConstraint(
                    "CK_ProcessedMessages_Status",
                    "[Status] IN (N'Processing', N'Succeeded', N'Failed', N'DeadLettered')");
            });

            entity.HasKey(e => e.Id);

            entity.HasIndex(e => new { e.MessageId, e.ConsumerName })
                .IsUnique()
                .HasDatabaseName("UQ_ProcessedMessages_MessageId_ConsumerName");

            entity.HasIndex(e => e.ExpiresAtUtc)
                .HasDatabaseName("IX_ProcessedMessages_ExpiresAtUtc");

            entity.HasIndex(e => new { e.Status, e.LockedUntilUtc })
                .HasDatabaseName("IX_ProcessedMessages_Status_LockedUntilUtc");

            entity.Property(e => e.RowVersion)
                .IsRowVersion();
        });
    }
}
