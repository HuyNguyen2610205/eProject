-- Idempotent migration: Add TrackingTokenHash (SHA-256 32 bytes) to Donations
USE [DonationDb];
GO

IF COL_LENGTH(N'dbo.Donations', N'TrackingTokenHash') IS NULL
BEGIN
    ALTER TABLE [dbo].[Donations]
        ADD [TrackingTokenHash] varbinary(32) NULL;
END
GO
