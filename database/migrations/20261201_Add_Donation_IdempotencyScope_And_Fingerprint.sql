-- Idempotent forward migration: Add IdempotencyScope (NOT NULL), RequestFingerprint & FingerprintKeyId on Donations
USE [DonationDb];
GO

IF COL_LENGTH(N'dbo.Donations', N'IdempotencyScope') IS NULL
BEGIN
    ALTER TABLE [dbo].[Donations]
        ADD [IdempotencyScope] nvarchar(128) NULL;
END
GO

IF COL_LENGTH(N'dbo.Donations', N'RequestFingerprint') IS NULL
BEGIN
    ALTER TABLE [dbo].[Donations]
        ADD [RequestFingerprint] nvarchar(64) NULL;
END
GO

IF COL_LENGTH(N'dbo.Donations', N'FingerprintKeyId') IS NULL
BEGIN
    ALTER TABLE [dbo].[Donations]
        ADD [FingerprintKeyId] nvarchar(32) NULL;
END
GO

-- Backfill non-null IdempotencyScope cho toàn bộ bản ghi hiện hữu (user:<Guid> hoặc legacy:<Id>)
IF COL_LENGTH(N'dbo.Donations', N'IdempotencyScope') IS NOT NULL
BEGIN
    EXEC(N'
        UPDATE [dbo].[Donations]
        SET [IdempotencyScope] = CASE
            WHEN [UserId] IS NOT NULL THEN N''user:'' + LOWER(CONVERT(nvarchar(36), [UserId]))
            ELSE N''legacy:'' + LOWER(CONVERT(nvarchar(36), [Id]))
        END
        WHERE [IdempotencyScope] IS NULL OR [IdempotencyScope] = N'''';
    ');
END
GO

-- Ép NOT NULL và bỏ index cũ dựa trên UserId (nullable)
IF EXISTS (
    SELECT 1 FROM sys.columns
    WHERE object_id = OBJECT_ID(N'dbo.Donations')
      AND name = N'IdempotencyScope'
      AND is_nullable = 1
)
BEGIN
    ALTER TABLE [dbo].[Donations]
        ALTER COLUMN [IdempotencyScope] nvarchar(128) NOT NULL;
END
GO

IF EXISTS (
    SELECT 1 FROM sys.indexes
    WHERE name = N'IX_Donations_UserId_IdempotencyKey'
      AND object_id = OBJECT_ID(N'dbo.Donations')
)
BEGIN
    DROP INDEX [IX_Donations_UserId_IdempotencyKey] ON [dbo].[Donations];
END
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.indexes
    WHERE name = N'IX_Donations_IdempotencyScope_IdempotencyKey'
      AND object_id = OBJECT_ID(N'dbo.Donations')
)
BEGIN
    CREATE UNIQUE INDEX [IX_Donations_IdempotencyScope_IdempotencyKey]
        ON [dbo].[Donations] ([IdempotencyScope], [IdempotencyKey])
        WHERE [IdempotencyKey] IS NOT NULL;
END
GO
