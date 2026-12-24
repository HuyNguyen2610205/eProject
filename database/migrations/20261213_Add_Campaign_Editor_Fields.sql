-- Preserve campaign editor fields independently. Existing rows retain legacy fallbacks.
USE [DonationDb];
GO
IF COL_LENGTH(N'dbo.Causes', N'Category') IS NULL
    ALTER TABLE [dbo].[Causes] ADD [Category] nvarchar(80) NULL;
GO
IF COL_LENGTH(N'dbo.Causes', N'ShortDescription') IS NULL
    ALTER TABLE [dbo].[Causes] ADD [ShortDescription] nvarchar(160) NULL;
GO
IF COL_LENGTH(N'dbo.Causes', N'MetaTitle') IS NULL
    ALTER TABLE [dbo].[Causes] ADD [MetaTitle] nvarchar(200) NULL;
GO
IF COL_LENGTH(N'dbo.Causes', N'NotifyEmail') IS NULL
    ALTER TABLE [dbo].[Causes] ADD [NotifyEmail] bit NULL;
GO
IF COL_LENGTH(N'dbo.Causes', N'NotifyFacebook') IS NULL
    ALTER TABLE [dbo].[Causes] ADD [NotifyFacebook] bit NULL;
GO
