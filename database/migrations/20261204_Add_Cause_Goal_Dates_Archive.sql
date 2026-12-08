-- BIZ-F02 / BIZ-F03: Add FundingGoal, StartDate, EndDate, IsArchived to DonationDb.Causes
USE [DonationDb];
GO

IF COL_LENGTH(N'dbo.Causes', N'FundingGoal') IS NULL
BEGIN
    ALTER TABLE [dbo].[Causes]
        ADD [FundingGoal] decimal(18,2) NOT NULL CONSTRAINT [DF_Causes_FundingGoal] DEFAULT (50000.00);
END
GO

IF COL_LENGTH(N'dbo.Causes', N'StartDate') IS NULL
BEGIN
    ALTER TABLE [dbo].[Causes]
        ADD [StartDate] datetime2 NULL;
END
GO

IF COL_LENGTH(N'dbo.Causes', N'EndDate') IS NULL
BEGIN
    ALTER TABLE [dbo].[Causes]
        ADD [EndDate] datetime2 NULL;
END
GO

IF COL_LENGTH(N'dbo.Causes', N'IsArchived') IS NULL
BEGIN
    ALTER TABLE [dbo].[Causes]
        ADD [IsArchived] bit NOT NULL CONSTRAINT [DF_Causes_IsArchived] DEFAULT (0);
END
GO
