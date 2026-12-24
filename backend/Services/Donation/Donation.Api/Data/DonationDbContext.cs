using Donation.Api.Data.Entities;
using MassTransit;
using Microsoft.EntityFrameworkCore;

namespace Donation.Api.Data;

public class DonationDbContext : DbContext
{
    public DonationDbContext(DbContextOptions<DonationDbContext> options) : base(options)
    {
    }

    public DbSet<Cause> Causes => Set<Cause>();
    public DbSet<CampaignStatusHistory> CampaignStatusHistory => Set<CampaignStatusHistory>();
    public DbSet<Entities.Donation> Donations => Set<Entities.Donation>();
    public DbSet<DonationStatistic> DonationStatistics => Set<DonationStatistic>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        // Configure Cause
        modelBuilder.Entity<Cause>(entity =>
        {
            entity.ToTable("Causes");
            entity.HasKey(c => c.Id);
            entity.HasIndex(c => c.Slug).IsUnique();
            entity.HasIndex(c => new { c.IsActive, c.DisplayOrder });

            entity.Property(c => c.Name).IsRequired().HasMaxLength(150);
            entity.Property(c => c.Slug).IsRequired().HasMaxLength(150);
            entity.Property(c => c.Description).HasMaxLength(1000);
            entity.Property(c => c.IconUrl).HasMaxLength(500);
            entity.Property(c => c.ImageUrl).HasMaxLength(500);
            entity.Property(c => c.FundingGoal).HasColumnType("decimal(18,2)").HasDefaultValue(50000m);
            entity.Property(c => c.IsArchived).HasDefaultValue(false);
            entity.Property(c => c.LifecycleStatus).HasMaxLength(12);
        });

        modelBuilder.Entity<CampaignStatusHistory>(entity =>
        {
            entity.ToTable("CampaignStatusHistory");
            entity.HasIndex(h => new { h.CampaignId, h.ChangedAt });
            entity.Property(h => h.CampaignName).HasMaxLength(150);
            entity.Property(h => h.PreviousStatus).HasMaxLength(12);
            entity.Property(h => h.NewStatus).HasMaxLength(12);
            entity.Property(h => h.Action).HasMaxLength(24);
        });

        // Configure Donation
        modelBuilder.Entity<Entities.Donation>(entity =>
        {
            entity.ToTable("Donations");
            entity.HasKey(d => d.Id);
            entity.HasIndex(d => d.TransactionCode).IsUnique();
            entity.HasIndex(d => new { d.IdempotencyScope, d.IdempotencyKey })
                .IsUnique()
                .HasFilter("[IdempotencyKey] IS NOT NULL");
            entity.HasIndex(d => new { d.UserId, d.CreatedAt });
            entity.HasIndex(d => new { d.CauseId, d.Status });
            entity.HasIndex(d => new { d.Status, d.CreatedAt });

            entity.Property(d => d.TransactionCode).IsRequired().HasMaxLength(50);
            entity.Property(d => d.DonorName).IsRequired().HasMaxLength(150);
            entity.Property(d => d.DonorEmail).IsRequired().HasMaxLength(256);
            entity.Property(d => d.DonorPhone).HasMaxLength(50);
            entity.Property(d => d.Amount).HasColumnType("decimal(18,2)");
            entity.Property(d => d.ProcessingFee).HasColumnType("decimal(18,2)");
            entity.Property(d => d.TotalCharged).HasColumnType("decimal(18,2)");
            entity.Property(d => d.Frequency).IsRequired().HasMaxLength(30).HasDefaultValue("OneTime");
            entity.Property(d => d.PaymentMethod).IsRequired().HasMaxLength(50);
            entity.Property(d => d.CardLastFour).HasMaxLength(10);
            entity.Property(d => d.Status).IsRequired().HasMaxLength(50);
            entity.Property(d => d.Notes).HasMaxLength(500);
            entity.Property(d => d.TrackingTokenHash).HasColumnType("varbinary(32)").HasMaxLength(32);
            entity.Property(d => d.IdempotencyKey).HasMaxLength(100);
            entity.Property(d => d.IdempotencyScope).IsRequired().HasMaxLength(128);
            entity.Property(d => d.RequestFingerprint).HasMaxLength(64);
            entity.Property(d => d.FingerprintKeyId).HasMaxLength(32);

            entity.HasOne(d => d.Cause)
                .WithMany(c => c.Donations)
                .HasForeignKey(d => d.CauseId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        // Configure View mapping
        modelBuilder.Entity<DonationStatistic>(entity =>
        {
            entity.ToView("vw_DonationStatistics");
            // SQL Server widens SUM(decimal(18,2)) to decimal(38,2).
            entity.Property(x => x.TotalAmountRaised).HasPrecision(38, 2);
            entity.Property(x => x.MinDonationAmount).HasPrecision(18, 2);
            entity.Property(x => x.MaxDonationAmount).HasPrecision(18, 2);
        });

        // MassTransit Transactional Outbox tables
        modelBuilder.AddInboxStateEntity();
        modelBuilder.AddOutboxMessageEntity();
        modelBuilder.AddOutboxStateEntity();
    }
}
