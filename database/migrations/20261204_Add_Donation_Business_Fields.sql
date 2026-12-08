-- Idempotent forward migration: Add ProcessingFee, TotalCharged, IsAnonymous, Frequency, FailedAt on Donations
USE [DonationDb];
GO

IF COL_LENGTH(N'dbo.Donations', N'ProcessingFee') IS NULL
BEGIN
    ALTER TABLE [dbo].[Donations]
        ADD [ProcessingFee] decimal(18,2) NOT NULL CONSTRAINT [DF_Donations_ProcessingFee] DEFAULT 0;
END
GO

IF COL_LENGTH(N'dbo.Donations', N'TotalCharged') IS NULL
BEGIN
    ALTER TABLE [dbo].[Donations]
        ADD [TotalCharged] decimal(18,2) NULL;
END
GO

IF COL_LENGTH(N'dbo.Donations', N'IsAnonymous') IS NULL
BEGIN
    ALTER TABLE [dbo].[Donations]
        ADD [IsAnonymous] bit NOT NULL CONSTRAINT [DF_Donations_IsAnonymous] DEFAULT 0;
END
GO

IF COL_LENGTH(N'dbo.Donations', N'Frequency') IS NULL
BEGIN
    ALTER TABLE [dbo].[Donations]
        ADD [Frequency] nvarchar(30) NOT NULL CONSTRAINT [DF_Donations_Frequency] DEFAULT N'OneTime';
END
GO

IF COL_LENGTH(N'dbo.Donations', N'FailedAt') IS NULL
BEGIN
    ALTER TABLE [dbo].[Donations]
        ADD [FailedAt] datetime2 NULL;
END
GO

-- Backfill TotalCharged = Amount + ProcessingFee cho dữ liệu cũ
IF COL_LENGTH(N'dbo.Donations', N'TotalCharged') IS NOT NULL
BEGIN
    EXEC(N'
        UPDATE [dbo].[Donations]
        SET [TotalCharged] = [Amount] + ISNULL([ProcessingFee], 0)
        WHERE [TotalCharged] IS NULL OR [TotalCharged] = 0;
    ');
END
GO

IF EXISTS (
    SELECT 1 FROM sys.columns
    WHERE object_id = OBJECT_ID(N'dbo.Donations')
      AND name = N'TotalCharged'
      AND is_nullable = 1
)
BEGIN
    ALTER TABLE [dbo].[Donations]
        ALTER COLUMN [TotalCharged] decimal(18,2) NOT NULL;
END
GO

-- Chuẩn hóa Failed donations cũ: chuyển CompletedAt sang FailedAt và xóa CompletedAt
IF COL_LENGTH(N'dbo.Donations', N'FailedAt') IS NOT NULL
BEGIN
    EXEC(N'
        UPDATE [dbo].[Donations]
        SET [FailedAt] = ISNULL([FailedAt], ISNULL([CompletedAt], [CreatedAt])),
            [CompletedAt] = NULL
        WHERE [Status] = N''Failed'' AND [CompletedAt] IS NOT NULL;
    ');
END
GO
