using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;

namespace Donation.Api.Data;

internal static class CampaignTransaction
{
    public const int LockUnavailableError = 51041;

    public static async Task<IDbContextTransaction?> BeginAsync(DonationDbContext db, int campaignId, bool exclusive)
    {
        if (!db.Database.IsRelational())
            return null;

        var transaction = await db.Database.BeginTransactionAsync();
        try
        {
            if (db.Database.IsSqlServer())
            {
                var resource = $"DonationCampaign:{campaignId}";
                var mode = exclusive ? "Exclusive" : "Shared";
                await db.Database.ExecuteSqlInterpolatedAsync($"""
                    DECLARE @result int;
                    EXEC @result = sys.sp_getapplock @Resource = {resource}, @LockMode = {mode},
                        @LockOwner = 'Transaction', @LockTimeout = 10000;
                    IF @result < 0 THROW 51041, N'Chiến dịch đang được cập nhật. Vui lòng thử lại.', 1;
                    """);
            }
            return transaction;
        }
        catch
        {
            await transaction.DisposeAsync();
            throw;
        }
    }
}
