-- Idempotent migration: Add IdempotencyKey + unique filtered index on Donations
USE [DonationDb];
GO

IF COL_LENGTH(N'dbo.Donations', N'IdempotencyKey') IS NULL
BEGIN
    ALTER TABLE [dbo].[Donations]
        ADD [IdempotencyKey] nvarchar(100) NULL;
END
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.indexes
    WHERE name = N'IX_Donations_UserId_IdempotencyKey'
      AND object_id = OBJECT_ID(N'dbo.Donations')
)
BEGIN
    CREATE UNIQUE INDEX [IX_Donations_UserId_IdempotencyKey]
        ON [dbo].[Donations] ([UserId], [IdempotencyKey])
        WHERE [IdempotencyKey] IS NOT NULL;
END
GO
