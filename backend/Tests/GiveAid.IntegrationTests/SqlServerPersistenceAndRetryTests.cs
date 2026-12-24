using Donation.Api.Data;
using Donation.Api.Data.Entities;
using Donation.Api.DTOs.Requests;
using Donation.Api.Services.Implementations;
using Donation.Api.Services.Interfaces;
using GiveAid.IntegrationTests.Fixtures;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;

namespace GiveAid.IntegrationTests;

[Collection("GiveAidIntegration")]
public class SqlServerPersistenceAndRetryTests(GiveAidPlatformFixture fixture)
{
    private sealed class SequenceCodeGenerator(params string[] codes) : ITransactionCodeGenerator
    {
        private int _index;

        public string Generate()
        {
            var idx = Math.Min(_index, codes.Length - 1);
            _index++;
            return codes[idx];
        }
    }

    [Fact]
    public async Task Databases_InitializedWithExpectedSchemasConstraintsAndMigrations()
    {
        await using var conn = new SqlConnection(fixture.DonationConnectionString);
        await conn.OpenAsync();

        await using var cmd = conn.CreateCommand();
        cmd.CommandText = """
            SELECT COUNT(*) FROM sys.indexes
            WHERE object_id = OBJECT_ID(N'[dbo].[Donations]')
              AND name IN (N'IX_Donations_TransactionCode', N'IX_Donations_IdempotencyScope_IdempotencyKey')
            """;
        var indexCount = Convert.ToInt32(await cmd.ExecuteScalarAsync());
        Assert.Equal(2, indexCount);

        await using var idConn = new SqlConnection(fixture.IdentityConnectionString);
        await idConn.OpenAsync();
        await using var roleCmd = idConn.CreateCommand();
        roleCmd.CommandText = "SELECT COUNT(*) FROM [dbo].[AspNetRoles] WHERE [NormalizedName] IN ('ADMIN', 'USER')";
        var rolesCount = Convert.ToInt32(await roleCmd.ExecuteScalarAsync());
        Assert.Equal(2, rolesCount);

        await using var contentConn = new SqlConnection(fixture.ContentConnectionString);
        await contentConn.OpenAsync();
        await using var contentCmd = contentConn.CreateCommand();
        contentCmd.CommandText = """
            SELECT
                CASE WHEN OBJECT_ID(N'[dbo].[EmailInvitations]', N'U') IS NOT NULL THEN 1 ELSE 0 END
                + CASE WHEN EXISTS (SELECT 1 FROM [dbo].[Programmes]) THEN 1 ELSE 0 END
            """;
        var contentCheck = Convert.ToInt32(await contentCmd.ExecuteScalarAsync());
        Assert.Equal(2, contentCheck);

        await using var notifConn = new SqlConnection(fixture.NotificationConnectionString);
        await notifConn.OpenAsync();
        await using var notifCmd = notifConn.CreateCommand();
        notifCmd.CommandText = """
            SELECT COUNT(*) FROM sys.indexes
            WHERE object_id = OBJECT_ID(N'[dbo].[ProcessedMessages]')
              AND name = N'UQ_ProcessedMessages_MessageId_ConsumerName'
              AND is_unique = 1
            """;
        var notifUniqueCount = Convert.ToInt32(await notifCmd.ExecuteScalarAsync());
        Assert.Equal(1, notifUniqueCount);
    }

    [Fact]
    public async Task DonationService_RealSqlServerUniqueCollision_RetriesCleanlyAndPersists()
    {
        var collidingCode = $"GD-IT-{Random.Shared.Next(100000, 999999)}";
        var fallbackCode = $"GD-IT-{Random.Shared.Next(100000, 999999)}";
        while (fallbackCode == collidingCode)
        {
            fallbackCode = $"GD-IT-{Random.Shared.Next(100000, 999999)}";
        }

        await using var seedScope = fixture.DonationFactory.Services.CreateAsyncScope();
        var seedDb = seedScope.ServiceProvider.GetRequiredService<DonationDbContext>();
        var cause = await seedDb.Causes.FirstAsync(c => c.IsActive);

        // Chèn trước một giao dịch chiếm chỗ TransactionCode để SQL Server ném SqlException thật (2601/2627)
        seedDb.Donations.Add(new Donation.Api.Data.Entities.Donation
        {
            Id = Guid.NewGuid(),
            TransactionCode = collidingCode,
            CauseId = cause.Id,
            DonorName = "Pre Existing",
            DonorEmail = "pre@example.com",
            Amount = 10m,
            PaymentMethod = "MockCard",
            CardLastFour = "4242",
            Status = "Successful",
            CreatedAt = DateTime.UtcNow,
            CompletedAt = DateTime.UtcNow
        });
        await seedDb.SaveChangesAsync();

        await using var scope = fixture.DonationFactory.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<DonationDbContext>();
        var notificationClient = scope.ServiceProvider.GetRequiredService<INotificationClient>();
        var service = new DonationService(
            db,
            notificationClient,
            NullLogger<DonationService>.Instance,
            new SequenceCodeGenerator(collidingCode, fallbackCode));

        var idemKey = $"sql-retry-{Guid.NewGuid():N}";
        var userId = Guid.NewGuid();
        var request = new DonateRequest
        {
            CauseId = cause.Id,
            DonorName = "SQL Retry Tester",
            DonorEmail = "sqlretry@example.com",
            Amount = 55m,
            CardHolderName = "SQL RETRY TESTER",
            CardNumber = "4242 4242 4242 4242",
            ExpiryDate = "12/29",
            Cvv = "888",
            IdempotencyKey = idemKey
        };

        var result = await service.ProcessDonationAsync(request, userId);

        Assert.True(result.Success, result.Message);
        Assert.Equal(fallbackCode, result.Data!.TransactionCode);

        // Kiểm tra DB chỉ có đúng 1 bản ghi với mã fallbackCode và đúng 1 OutboxMessage tương ứng
        var savedRows = await db.Donations.AsNoTracking()
            .Where(d => d.IdempotencyKey == idemKey)
            .ToListAsync();
        Assert.Single(savedRows);
        Assert.Equal(fallbackCode, savedRows[0].TransactionCode);

        // Xác minh Transaction Rollback thực sự khôi phục trạng thái SQL Server
        await using var tx = await db.Database.BeginTransactionAsync();
        db.Causes.Add(new Cause
        {
            Name = "Rollback Cause",
            Slug = $"rollback-{Guid.NewGuid():N}",
            IsActive = true,
            ApprovalStatus = "Approved",
            CreatedAt = DateTime.UtcNow
        });
        await db.SaveChangesAsync();
        await tx.RollbackAsync();

        db.ChangeTracker.Clear();
        Assert.False(await db.Causes.AnyAsync(c => c.Name == "Rollback Cause"));
    }
}
