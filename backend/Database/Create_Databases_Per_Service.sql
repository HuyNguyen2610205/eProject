-- ============================================================================
-- SCRIPT TÁCH BIỆT DATABASE VẬT LÝ CHO TỪNG MICROSERVICE (DATABASE-PER-SERVICE)
-- Give-AID Platform (Anno MMXXVI)
-- 1. IdentityDb  -> Quản lý bởi Identity.Api (:5131)
-- 2. DonationDb  -> Quản lý bởi Donation.Api (:5141)
-- 3. ContentDb   -> Quản lý bởi Content.Api  (:5151)
-- ============================================================================

USE [master];
GO

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

-- ============================================================================
-- PHẦN A: KHỞI TẠO VÀ DI CƯ SANG [DonationDb] (Donation.Api)
-- ============================================================================
IF NOT EXISTS (SELECT name FROM sys.databases WHERE name = N'DonationDb')
BEGIN
    CREATE DATABASE [DonationDb];
    PRINT N'[OK] Đã tạo mới Database vật lý [DonationDb].';
END
ELSE
BEGIN
    PRINT N'[SKIP] Database [DonationDb] đã tồn tại.';
END
GO

USE [DonationDb];
GO

-- 1. Bảng Causes trong DonationDb
IF NOT EXISTS (SELECT 1 FROM sys.objects WHERE object_id = OBJECT_ID(N'[dbo].[Causes]') AND type = 'U')
BEGIN
    CREATE TABLE [dbo].[Causes] (
        [Id] INT IDENTITY(1,1) NOT NULL,
        [Name] NVARCHAR(150) NOT NULL,
        [Slug] NVARCHAR(150) NOT NULL,
        [Description] NVARCHAR(1000) NULL,
        [IconUrl] NVARCHAR(500) NULL,
        [ImageUrl] NVARCHAR(500) NULL,
        [IsActive] BIT NOT NULL DEFAULT 1,
        [DisplayOrder] INT NOT NULL DEFAULT 0,
        [CreatedAt] DATETIME2(7) NOT NULL DEFAULT SYSUTCDATETIME(),
        [UpdatedAt] DATETIME2(7) NULL,
        CONSTRAINT [PK_Causes] PRIMARY KEY CLUSTERED ([Id] ASC)
    );

    CREATE UNIQUE NONCLUSTERED INDEX [IX_Causes_Slug] ON [dbo].[Causes] ([Slug] ASC);
    CREATE NONCLUSTERED INDEX [IX_Causes_IsActive_DisplayOrder] ON [dbo].[Causes] ([IsActive] ASC, [DisplayOrder] ASC);

    PRINT N'[OK] Đã tạo bảng [Causes] trong [DonationDb].';
END
GO

-- 2. Bảng Donations trong DonationDb
IF NOT EXISTS (SELECT 1 FROM sys.objects WHERE object_id = OBJECT_ID(N'[dbo].[Donations]') AND type = 'U')
BEGIN
    CREATE TABLE [dbo].[Donations] (
        [Id] UNIQUEIDENTIFIER NOT NULL DEFAULT NEWSEQUENTIALID(),
        [TransactionCode] NVARCHAR(50) NOT NULL,
        [CauseId] INT NOT NULL,
        [UserId] UNIQUEIDENTIFIER NULL,
        [DonorName] NVARCHAR(150) NOT NULL,
        [DonorEmail] NVARCHAR(256) NOT NULL,
        [DonorPhone] NVARCHAR(50) NULL,
        [Amount] DECIMAL(18,2) NOT NULL,
        [PaymentMethod] NVARCHAR(50) NOT NULL DEFAULT N'MockCard',
        [CardLastFour] NVARCHAR(10) NULL,
        [Status] NVARCHAR(50) NOT NULL DEFAULT N'Pending',
        [Notes] NVARCHAR(500) NULL,
        [CreatedAt] DATETIME2(7) NOT NULL DEFAULT SYSUTCDATETIME(),
        [CompletedAt] DATETIME2(7) NULL,
        CONSTRAINT [PK_Donations] PRIMARY KEY CLUSTERED ([Id] ASC),
        CONSTRAINT [FK_Donations_Causes_CauseId] FOREIGN KEY ([CauseId]) REFERENCES [dbo].[Causes] ([Id]),
        CONSTRAINT [CK_Donations_Amount] CHECK ([Amount] >= 1.00 AND [Amount] <= 100000000.00),
        CONSTRAINT [CK_Donations_Status] CHECK ([Status] IN (N'Pending', N'Successful', N'Failed', N'Cancelled'))
    );

    CREATE UNIQUE NONCLUSTERED INDEX [IX_Donations_TransactionCode] ON [dbo].[Donations] ([TransactionCode] ASC);
    CREATE NONCLUSTERED INDEX [IX_Donations_UserId_CreatedAt] ON [dbo].[Donations] ([UserId] ASC, [CreatedAt] DESC);
    CREATE NONCLUSTERED INDEX [IX_Donations_CauseId_Status] ON [dbo].[Donations] ([CauseId] ASC, [Status] ASC);
    CREATE NONCLUSTERED INDEX [IX_Donations_Status_CreatedAt] ON [dbo].[Donations] ([Status] ASC, [CreatedAt] DESC);

    PRINT N'[OK] Đã tạo bảng [Donations] trong [DonationDb].';
END
GO

-- 3. View Thống kê [vw_DonationStatistics] trong DonationDb
IF OBJECT_ID(N'[dbo].[vw_DonationStatistics]', N'V') IS NOT NULL
    DROP VIEW [dbo].[vw_DonationStatistics];
GO

CREATE VIEW [dbo].[vw_DonationStatistics]
AS
SELECT 
    c.[Id] AS CauseId,
    c.[Name] AS CauseName,
    c.[Slug] AS CauseSlug,
    COUNT(d.[Id]) AS TotalDonations,
    COUNT(CASE WHEN d.[Status] = N'Successful' THEN 1 END) AS SuccessfulDonations,
    ISNULL(SUM(CASE WHEN d.[Status] = N'Successful' THEN d.[Amount] ELSE 0 END), 0) AS TotalAmountRaised,
    MIN(CASE WHEN d.[Status] = N'Successful' THEN d.[Amount] END) AS MinDonationAmount,
    MAX(CASE WHEN d.[Status] = N'Successful' THEN d.[Amount] END) AS MaxDonationAmount
FROM [dbo].[Causes] c
LEFT JOIN [dbo].[Donations] d ON c.[Id] = d.[CauseId]
GROUP BY c.[Id], c.[Name], c.[Slug];
GO

-- 4. Đồng bộ dữ liệu hiện có từ IdentityDb sang DonationDb
IF EXISTS (SELECT 1 FROM sys.databases WHERE name = N'IdentityDb')
BEGIN
    -- Đồng bộ Causes
    IF NOT EXISTS (SELECT 1 FROM [DonationDb].[dbo].[Causes])
    BEGIN
        SET IDENTITY_INSERT [DonationDb].[dbo].[Causes] ON;
        INSERT INTO [DonationDb].[dbo].[Causes] ([Id], [Name], [Slug], [Description], [IconUrl], [ImageUrl], [IsActive], [DisplayOrder], [CreatedAt], [UpdatedAt])
        SELECT [Id], [Name], [Slug], [Description], [IconUrl], [ImageUrl], [IsActive], [DisplayOrder], [CreatedAt], [UpdatedAt]
        FROM [IdentityDb].[dbo].[Causes];
        SET IDENTITY_INSERT [DonationDb].[dbo].[Causes] OFF;
        PRINT N'[OK] Đã di cư dữ liệu [Causes] sang [DonationDb].';
    END

    -- Đồng bộ Donations
    IF NOT EXISTS (SELECT 1 FROM [DonationDb].[dbo].[Donations])
    BEGIN
        INSERT INTO [DonationDb].[dbo].[Donations] ([Id], [TransactionCode], [CauseId], [UserId], [DonorName], [DonorEmail], [DonorPhone], [Amount], [PaymentMethod], [CardLastFour], [Status], [Notes], [CreatedAt], [CompletedAt])
        SELECT [Id], [TransactionCode], [CauseId], [UserId], [DonorName], [DonorEmail], [DonorPhone], [Amount], [PaymentMethod], [CardLastFour], [Status], [Notes], [CreatedAt], [CompletedAt]
        FROM [IdentityDb].[dbo].[Donations];
        PRINT N'[OK] Đã di cư dữ liệu [Donations] sang [DonationDb].';
    END
END
GO


-- ============================================================================
-- PHẦN B: KHỞI TẠO VÀ DI CƯ SANG [ContentDb] (Content.Api)
-- ============================================================================
USE [master];
GO

IF NOT EXISTS (SELECT name FROM sys.databases WHERE name = N'ContentDb')
BEGIN
    CREATE DATABASE [ContentDb];
    PRINT N'[OK] Đã tạo mới Database vật lý [ContentDb].';
END
ELSE
BEGIN
    PRINT N'[SKIP] Database [ContentDb] đã tồn tại.';
END
GO

USE [ContentDb];
GO

-- 1. Bảng Causes (Bảng tham chiếu nội dung) trong ContentDb
IF NOT EXISTS (SELECT 1 FROM sys.objects WHERE object_id = OBJECT_ID(N'[dbo].[Causes]') AND type = 'U')
BEGIN
    CREATE TABLE [dbo].[Causes] (
        [Id] INT IDENTITY(1,1) NOT NULL,
        [Name] NVARCHAR(150) NOT NULL,
        [Slug] NVARCHAR(150) NOT NULL,
        [Description] NVARCHAR(1000) NULL,
        [IconUrl] NVARCHAR(500) NULL,
        [ImageUrl] NVARCHAR(500) NULL,
        [IsActive] BIT NOT NULL DEFAULT 1,
        [DisplayOrder] INT NOT NULL DEFAULT 0,
        [CreatedAt] DATETIME2(7) NOT NULL DEFAULT SYSUTCDATETIME(),
        [UpdatedAt] DATETIME2(7) NULL,
        CONSTRAINT [PK_Causes] PRIMARY KEY CLUSTERED ([Id] ASC)
    );
    CREATE UNIQUE NONCLUSTERED INDEX [IX_Causes_Slug] ON [dbo].[Causes] ([Slug] ASC);
    PRINT N'[OK] Đã tạo bảng [Causes] trong [ContentDb].';
END
GO

-- 2. Bảng Ngos
IF NOT EXISTS (SELECT 1 FROM sys.objects WHERE object_id = OBJECT_ID(N'[dbo].[Ngos]') AND type = 'U')
BEGIN
    CREATE TABLE [dbo].[Ngos] (
        [Id] INT IDENTITY(1,1) NOT NULL,
        [Name] NVARCHAR(250) NOT NULL,
        [Description] NVARCHAR(MAX) NULL,
        [LogoUrl] NVARCHAR(500) NULL,
        [Website] NVARCHAR(250) NULL,
        [ContactEmail] NVARCHAR(256) NULL,
        [Phone] NVARCHAR(50) NULL,
        [Address] NVARCHAR(500) NULL,
        [IsActive] BIT NOT NULL DEFAULT 1,
        [DisplayOrder] INT NOT NULL DEFAULT 0,
        [CreatedAt] DATETIME2(7) NOT NULL DEFAULT SYSUTCDATETIME(),
        [UpdatedAt] DATETIME2(7) NULL,
        CONSTRAINT [PK_Ngos] PRIMARY KEY CLUSTERED ([Id] ASC)
    );
    CREATE NONCLUSTERED INDEX [IX_Ngos_IsActive_DisplayOrder] ON [dbo].[Ngos] ([IsActive] ASC, [DisplayOrder] ASC);
    PRINT N'[OK] Đã tạo bảng [Ngos] trong [ContentDb].';
END
GO

-- 3. Bảng NgoCauses
IF NOT EXISTS (SELECT 1 FROM sys.objects WHERE object_id = OBJECT_ID(N'[dbo].[NgoCauses]') AND type = 'U')
BEGIN
    CREATE TABLE [dbo].[NgoCauses] (
        [NgoId] INT NOT NULL,
        [CauseId] INT NOT NULL,
        [CreatedAt] DATETIME2(7) NOT NULL DEFAULT SYSUTCDATETIME(),
        CONSTRAINT [PK_NgoCauses] PRIMARY KEY CLUSTERED ([NgoId] ASC, [CauseId] ASC),
        CONSTRAINT [FK_NgoCauses_Ngos_NgoId] FOREIGN KEY ([NgoId]) REFERENCES [dbo].[Ngos] ([Id]) ON DELETE CASCADE,
        CONSTRAINT [FK_NgoCauses_Causes_CauseId] FOREIGN KEY ([CauseId]) REFERENCES [dbo].[Causes] ([Id]) ON DELETE CASCADE
    );
    CREATE NONCLUSTERED INDEX [IX_NgoCauses_CauseId] ON [dbo].[NgoCauses] ([CauseId] ASC);
    PRINT N'[OK] Đã tạo bảng [NgoCauses] trong [ContentDb].';
END
GO

-- 4. Bảng Programmes
IF NOT EXISTS (SELECT 1 FROM sys.objects WHERE object_id = OBJECT_ID(N'[dbo].[Programmes]') AND type = 'U')
BEGIN
    CREATE TABLE [dbo].[Programmes] (
        [Id] INT IDENTITY(1,1) NOT NULL,
        [NgoId] INT NOT NULL,
        [Title] NVARCHAR(250) NOT NULL,
        [Description] NVARCHAR(MAX) NULL,
        [Category] NVARCHAR(100) NULL,
        [Location] NVARCHAR(250) NULL,
        [StartDate] DATE NOT NULL,
        [EndDate] DATE NOT NULL,
        [ImageUrl] NVARCHAR(500) NULL,
        [Status] NVARCHAR(50) NOT NULL DEFAULT N'Upcoming',
        [IsFeatured] BIT NOT NULL DEFAULT 0,
        [CreatedAt] DATETIME2(7) NOT NULL DEFAULT SYSUTCDATETIME(),
        [UpdatedAt] DATETIME2(7) NULL,
        CONSTRAINT [PK_Programmes] PRIMARY KEY CLUSTERED ([Id] ASC),
        CONSTRAINT [FK_Programmes_Ngos_NgoId] FOREIGN KEY ([NgoId]) REFERENCES [dbo].[Ngos] ([Id]) ON DELETE CASCADE,
        CONSTRAINT [CK_Programmes_Dates] CHECK ([EndDate] >= [StartDate]),
        CONSTRAINT [CK_Programmes_Status] CHECK ([Status] IN (N'Upcoming', N'Ongoing', N'Completed', N'Cancelled'))
    );
    CREATE NONCLUSTERED INDEX [IX_Programmes_NgoId] ON [dbo].[Programmes] ([NgoId] ASC);
    CREATE NONCLUSTERED INDEX [IX_Programmes_Status_StartDate] ON [dbo].[Programmes] ([Status] ASC, [StartDate] ASC);
    PRINT N'[OK] Đã tạo bảng [Programmes] trong [ContentDb].';
END
GO

-- 5. Bảng ProgrammeRegistrations
IF NOT EXISTS (SELECT 1 FROM sys.objects WHERE object_id = OBJECT_ID(N'[dbo].[ProgrammeRegistrations]') AND type = 'U')
BEGIN
    CREATE TABLE [dbo].[ProgrammeRegistrations] (
        [Id] INT IDENTITY(1,1) NOT NULL,
        [ProgrammeId] INT NOT NULL,
        [UserId] UNIQUEIDENTIFIER NULL,
        [FullName] NVARCHAR(150) NOT NULL,
        [Email] NVARCHAR(256) NOT NULL,
        [Phone] NVARCHAR(50) NULL,
        [Motivation] NVARCHAR(1000) NULL,
        [Status] NVARCHAR(50) NOT NULL DEFAULT N'Pending',
        [RegisteredAt] DATETIME2(7) NOT NULL DEFAULT SYSUTCDATETIME(),
        CONSTRAINT [PK_ProgrammeRegistrations] PRIMARY KEY CLUSTERED ([Id] ASC),
        CONSTRAINT [FK_ProgrammeRegistrations_Programmes_ProgrammeId] FOREIGN KEY ([ProgrammeId]) REFERENCES [dbo].[Programmes] ([Id]) ON DELETE CASCADE,
        CONSTRAINT [CK_ProgrammeRegistrations_Status] CHECK ([Status] IN (N'Pending', N'Approved', N'Rejected', N'Attended'))
    );
    CREATE UNIQUE NONCLUSTERED INDEX [IX_ProgrammeRegistrations_UserUnique] 
    ON [dbo].[ProgrammeRegistrations] ([ProgrammeId] ASC, [UserId] ASC) 
    WHERE [UserId] IS NOT NULL;
    CREATE NONCLUSTERED INDEX [IX_ProgrammeRegistrations_Programme_Email] 
    ON [dbo].[ProgrammeRegistrations] ([ProgrammeId] ASC, [Email] ASC);
    PRINT N'[OK] Đã tạo bảng [ProgrammeRegistrations] trong [ContentDb].';
END
GO

-- 6. Bảng Partners
IF NOT EXISTS (SELECT 1 FROM sys.objects WHERE object_id = OBJECT_ID(N'[dbo].[Partners]') AND type = 'U')
BEGIN
    CREATE TABLE [dbo].[Partners] (
        [Id] INT IDENTITY(1,1) NOT NULL,
        [Name] NVARCHAR(200) NOT NULL,
        [LogoUrl] NVARCHAR(500) NOT NULL,
        [Website] NVARCHAR(250) NULL,
        [Description] NVARCHAR(500) NULL,
        [DisplayOrder] INT NOT NULL DEFAULT 0,
        [IsActive] BIT NOT NULL DEFAULT 1,
        [CreatedAt] DATETIME2(7) NOT NULL DEFAULT SYSUTCDATETIME(),
        CONSTRAINT [PK_Partners] PRIMARY KEY CLUSTERED ([Id] ASC)
    );
    CREATE NONCLUSTERED INDEX [IX_Partners_IsActive_DisplayOrder] ON [dbo].[Partners] ([IsActive] ASC, [DisplayOrder] ASC);
    PRINT N'[OK] Đã tạo bảng [Partners] trong [ContentDb].';
END
GO

-- 7. Bảng AboutPages
IF NOT EXISTS (SELECT 1 FROM sys.objects WHERE object_id = OBJECT_ID(N'[dbo].[AboutPages]') AND type = 'U')
BEGIN
    CREATE TABLE [dbo].[AboutPages] (
        [Id] INT IDENTITY(1,1) NOT NULL,
        [Slug] NVARCHAR(100) NOT NULL,
        [Title] NVARCHAR(200) NOT NULL,
        [Content] NVARCHAR(MAX) NOT NULL,
        [BannerUrl] NVARCHAR(500) NULL,
        [IsPublished] BIT NOT NULL DEFAULT 1,
        [UpdatedAt] DATETIME2(7) NOT NULL DEFAULT SYSUTCDATETIME(),
        [UpdatedBy] UNIQUEIDENTIFIER NULL,
        CONSTRAINT [PK_AboutPages] PRIMARY KEY CLUSTERED ([Id] ASC)
    );
    CREATE UNIQUE NONCLUSTERED INDEX [IX_AboutPages_Slug] ON [dbo].[AboutPages] ([Slug] ASC);
    PRINT N'[OK] Đã tạo bảng [AboutPages] trong [ContentDb].';
END
GO

-- 8. Bảng Galleries
IF NOT EXISTS (SELECT 1 FROM sys.objects WHERE object_id = OBJECT_ID(N'[dbo].[Galleries]') AND type = 'U')
BEGIN
    CREATE TABLE [dbo].[Galleries] (
        [Id] INT IDENTITY(1,1) NOT NULL,
        [ProgrammeId] INT NULL,
        [Title] NVARCHAR(200) NOT NULL,
        [ImageUrl] NVARCHAR(500) NOT NULL,
        [Caption] NVARCHAR(500) NULL,
        [DisplayOrder] INT NOT NULL DEFAULT 0,
        [CreatedAt] DATETIME2(7) NOT NULL DEFAULT SYSUTCDATETIME(),
        CONSTRAINT [PK_Galleries] PRIMARY KEY CLUSTERED ([Id] ASC),
        CONSTRAINT [FK_Galleries_Programmes_ProgrammeId] FOREIGN KEY ([ProgrammeId]) REFERENCES [dbo].[Programmes] ([Id]) ON DELETE SET NULL
    );
    CREATE NONCLUSTERED INDEX [IX_Galleries_ProgrammeId] ON [dbo].[Galleries] ([ProgrammeId] ASC);
    PRINT N'[OK] Đã tạo bảng [Galleries] trong [ContentDb].';
END
GO

-- 9. Bảng Queries
IF NOT EXISTS (SELECT 1 FROM sys.objects WHERE object_id = OBJECT_ID(N'[dbo].[Queries]') AND type = 'U')
BEGIN
    CREATE TABLE [dbo].[Queries] (
        [Id] INT IDENTITY(1,1) NOT NULL,
        [UserId] UNIQUEIDENTIFIER NULL,
        [FullName] NVARCHAR(150) NOT NULL,
        [Email] NVARCHAR(256) NOT NULL,
        [Phone] NVARCHAR(50) NULL,
        [Subject] NVARCHAR(250) NOT NULL,
        [Message] NVARCHAR(MAX) NOT NULL,
        [Status] NVARCHAR(50) NOT NULL DEFAULT N'Open',
        [CreatedAt] DATETIME2(7) NOT NULL DEFAULT SYSUTCDATETIME(),
        [ResolvedAt] DATETIME2(7) NULL,
        CONSTRAINT [PK_Queries] PRIMARY KEY CLUSTERED ([Id] ASC),
        CONSTRAINT [CK_Queries_Status] CHECK ([Status] IN (N'Open', N'InProgress', N'Resolved'))
    );
    CREATE NONCLUSTERED INDEX [IX_Queries_Status_CreatedAt] ON [dbo].[Queries] ([Status] ASC, [CreatedAt] DESC);
    CREATE NONCLUSTERED INDEX [IX_Queries_UserId] ON [dbo].[Queries] ([UserId] ASC);
    PRINT N'[OK] Đã tạo bảng [Queries] trong [ContentDb].';
END
GO

-- 10. Bảng QueryReplies
IF NOT EXISTS (SELECT 1 FROM sys.objects WHERE object_id = OBJECT_ID(N'[dbo].[QueryReplies]') AND type = 'U')
BEGIN
    CREATE TABLE [dbo].[QueryReplies] (
        [Id] INT IDENTITY(1,1) NOT NULL,
        [QueryId] INT NOT NULL,
        [ResponderUserId] UNIQUEIDENTIFIER NOT NULL,
        [ReplyMessage] NVARCHAR(MAX) NOT NULL,
        [CreatedAt] DATETIME2(7) NOT NULL DEFAULT SYSUTCDATETIME(),
        CONSTRAINT [PK_QueryReplies] PRIMARY KEY CLUSTERED ([Id] ASC),
        CONSTRAINT [FK_QueryReplies_Queries_QueryId] FOREIGN KEY ([QueryId]) REFERENCES [dbo].[Queries] ([Id]) ON DELETE CASCADE
    );
    CREATE NONCLUSTERED INDEX [IX_QueryReplies_QueryId] ON [dbo].[QueryReplies] ([QueryId] ASC);
    PRINT N'[OK] Đã tạo bảng [QueryReplies] trong [ContentDb].';
END
GO

-- 11. Bảng EmailInvitations
IF NOT EXISTS (SELECT 1 FROM sys.objects WHERE object_id = OBJECT_ID(N'[dbo].[EmailInvitations]') AND type = 'U')
BEGIN
    CREATE TABLE [dbo].[EmailInvitations] (
        [Id] INT IDENTITY(1,1) NOT NULL,
        [SenderUserId] UNIQUEIDENTIFIER NULL,
        [SenderName] NVARCHAR(150) NOT NULL,
        [SenderEmail] NVARCHAR(256) NOT NULL,
        [RecipientEmail] NVARCHAR(256) NOT NULL,
        [Message] NVARCHAR(1000) NULL,
        [Status] NVARCHAR(50) NOT NULL DEFAULT N'Sent',
        [SentAt] DATETIME2(7) NOT NULL DEFAULT SYSUTCDATETIME(),
        CONSTRAINT [PK_EmailInvitations] PRIMARY KEY CLUSTERED ([Id] ASC),
        CONSTRAINT [CK_EmailInvitations_Status] CHECK ([Status] IN (N'Sent', N'Failed'))
    );
    CREATE NONCLUSTERED INDEX [IX_EmailInvitations_SenderUserId] ON [dbo].[EmailInvitations] ([SenderUserId] ASC);
    PRINT N'[OK] Đã tạo bảng [EmailInvitations] trong [ContentDb].';
END
GO

-- 12. Di cư dữ liệu từ IdentityDb sang ContentDb
IF EXISTS (SELECT 1 FROM sys.databases WHERE name = N'IdentityDb')
BEGIN
    -- Causes
    IF NOT EXISTS (SELECT 1 FROM [ContentDb].[dbo].[Causes])
    BEGIN
        SET IDENTITY_INSERT [ContentDb].[dbo].[Causes] ON;
        INSERT INTO [ContentDb].[dbo].[Causes] ([Id], [Name], [Slug], [Description], [IconUrl], [ImageUrl], [IsActive], [DisplayOrder], [CreatedAt], [UpdatedAt])
        SELECT [Id], [Name], [Slug], [Description], [IconUrl], [ImageUrl], [IsActive], [DisplayOrder], [CreatedAt], [UpdatedAt]
        FROM [IdentityDb].[dbo].[Causes];
        SET IDENTITY_INSERT [ContentDb].[dbo].[Causes] OFF;
        PRINT N'[OK] Đã di cư dữ liệu [Causes] sang [ContentDb].';
    END

    -- Ngos
    IF NOT EXISTS (SELECT 1 FROM [ContentDb].[dbo].[Ngos])
    BEGIN
        SET IDENTITY_INSERT [ContentDb].[dbo].[Ngos] ON;
        INSERT INTO [ContentDb].[dbo].[Ngos] ([Id], [Name], [Description], [LogoUrl], [Website], [ContactEmail], [Phone], [Address], [IsActive], [DisplayOrder], [CreatedAt], [UpdatedAt])
        SELECT [Id], [Name], [Description], [LogoUrl], [Website], [ContactEmail], [Phone], [Address], [IsActive], [DisplayOrder], [CreatedAt], [UpdatedAt]
        FROM [IdentityDb].[dbo].[Ngos];
        SET IDENTITY_INSERT [ContentDb].[dbo].[Ngos] OFF;
        PRINT N'[OK] Đã di cư dữ liệu [Ngos] sang [ContentDb].';
    END

    -- NgoCauses
    IF NOT EXISTS (SELECT 1 FROM [ContentDb].[dbo].[NgoCauses])
    BEGIN
        INSERT INTO [ContentDb].[dbo].[NgoCauses] ([NgoId], [CauseId], [CreatedAt])
        SELECT [NgoId], [CauseId], [CreatedAt]
        FROM [IdentityDb].[dbo].[NgoCauses];
        PRINT N'[OK] Đã di cư dữ liệu [NgoCauses] sang [ContentDb].';
    END

    -- Programmes
    IF NOT EXISTS (SELECT 1 FROM [ContentDb].[dbo].[Programmes])
    BEGIN
        SET IDENTITY_INSERT [ContentDb].[dbo].[Programmes] ON;
        INSERT INTO [ContentDb].[dbo].[Programmes] ([Id], [NgoId], [Title], [Description], [Category], [Location], [StartDate], [EndDate], [ImageUrl], [Status], [IsFeatured], [CreatedAt], [UpdatedAt])
        SELECT [Id], [NgoId], [Title], [Description], [Category], [Location], [StartDate], [EndDate], [ImageUrl], [Status], [IsFeatured], [CreatedAt], [UpdatedAt]
        FROM [IdentityDb].[dbo].[Programmes];
        SET IDENTITY_INSERT [ContentDb].[dbo].[Programmes] OFF;
        PRINT N'[OK] Đã di cư dữ liệu [Programmes] sang [ContentDb].';
    END

    -- ProgrammeRegistrations
    IF NOT EXISTS (SELECT 1 FROM [ContentDb].[dbo].[ProgrammeRegistrations])
    BEGIN
        SET IDENTITY_INSERT [ContentDb].[dbo].[ProgrammeRegistrations] ON;
        INSERT INTO [ContentDb].[dbo].[ProgrammeRegistrations] ([Id], [ProgrammeId], [UserId], [FullName], [Email], [Phone], [Motivation], [Status], [RegisteredAt])
        SELECT [Id], [ProgrammeId], [UserId], [FullName], [Email], [Phone], [Motivation], [Status], [RegisteredAt]
        FROM [IdentityDb].[dbo].[ProgrammeRegistrations];
        SET IDENTITY_INSERT [ContentDb].[dbo].[ProgrammeRegistrations] OFF;
        PRINT N'[OK] Đã di cư dữ liệu [ProgrammeRegistrations] sang [ContentDb].';
    END

    -- Partners
    IF NOT EXISTS (SELECT 1 FROM [ContentDb].[dbo].[Partners])
    BEGIN
        SET IDENTITY_INSERT [ContentDb].[dbo].[Partners] ON;
        INSERT INTO [ContentDb].[dbo].[Partners] ([Id], [Name], [LogoUrl], [Website], [Description], [DisplayOrder], [IsActive], [CreatedAt])
        SELECT [Id], [Name], [LogoUrl], [Website], [Description], [DisplayOrder], [IsActive], [CreatedAt]
        FROM [IdentityDb].[dbo].[Partners];
        SET IDENTITY_INSERT [ContentDb].[dbo].[Partners] OFF;
        PRINT N'[OK] Đã di cư dữ liệu [Partners] sang [ContentDb].';
    END

    -- AboutPages
    IF NOT EXISTS (SELECT 1 FROM [ContentDb].[dbo].[AboutPages])
    BEGIN
        SET IDENTITY_INSERT [ContentDb].[dbo].[AboutPages] ON;
        INSERT INTO [ContentDb].[dbo].[AboutPages] ([Id], [Slug], [Title], [Content], [BannerUrl], [IsPublished], [UpdatedAt], [UpdatedBy])
        SELECT [Id], [Slug], [Title], [Content], [BannerUrl], [IsPublished], [UpdatedAt], [UpdatedBy]
        FROM [IdentityDb].[dbo].[AboutPages];
        SET IDENTITY_INSERT [ContentDb].[dbo].[AboutPages] OFF;
        PRINT N'[OK] Đã di cư dữ liệu [AboutPages] sang [ContentDb].';
    END

    -- Galleries
    IF NOT EXISTS (SELECT 1 FROM [ContentDb].[dbo].[Galleries])
    BEGIN
        SET IDENTITY_INSERT [ContentDb].[dbo].[Galleries] ON;
        INSERT INTO [ContentDb].[dbo].[Galleries] ([Id], [ProgrammeId], [Title], [ImageUrl], [Caption], [DisplayOrder], [CreatedAt])
        SELECT [Id], [ProgrammeId], [Title], [ImageUrl], [Caption], [DisplayOrder], [CreatedAt]
        FROM [IdentityDb].[dbo].[Galleries];
        SET IDENTITY_INSERT [ContentDb].[dbo].[Galleries] OFF;
        PRINT N'[OK] Đã di cư dữ liệu [Galleries] sang [ContentDb].';
    END

    -- Queries
    IF NOT EXISTS (SELECT 1 FROM [ContentDb].[dbo].[Queries])
    BEGIN
        SET IDENTITY_INSERT [ContentDb].[dbo].[Queries] ON;
        INSERT INTO [ContentDb].[dbo].[Queries] ([Id], [UserId], [FullName], [Email], [Phone], [Subject], [Message], [Status], [CreatedAt], [ResolvedAt])
        SELECT [Id], [UserId], [FullName], [Email], [Phone], [Subject], [Message], [Status], [CreatedAt], [ResolvedAt]
        FROM [IdentityDb].[dbo].[Queries];
        SET IDENTITY_INSERT [ContentDb].[dbo].[Queries] OFF;
        PRINT N'[OK] Đã di cư dữ liệu [Queries] sang [ContentDb].';
    END

    -- QueryReplies
    IF NOT EXISTS (SELECT 1 FROM [ContentDb].[dbo].[QueryReplies])
    BEGIN
        SET IDENTITY_INSERT [ContentDb].[dbo].[QueryReplies] ON;
        INSERT INTO [ContentDb].[dbo].[QueryReplies] ([Id], [QueryId], [ResponderUserId], [ReplyMessage], [CreatedAt])
        SELECT [Id], [QueryId], [ResponderUserId], [ReplyMessage], [CreatedAt]
        FROM [IdentityDb].[dbo].[QueryReplies];
        SET IDENTITY_INSERT [ContentDb].[dbo].[QueryReplies] OFF;
        PRINT N'[OK] Đã di cư dữ liệu [QueryReplies] sang [ContentDb].';
    END

    -- EmailInvitations
    IF NOT EXISTS (SELECT 1 FROM [ContentDb].[dbo].[EmailInvitations])
    BEGIN
        SET IDENTITY_INSERT [ContentDb].[dbo].[EmailInvitations] ON;
        INSERT INTO [ContentDb].[dbo].[EmailInvitations] ([Id], [SenderUserId], [SenderName], [SenderEmail], [RecipientEmail], [Message], [Status], [SentAt])
        SELECT [Id], [SenderUserId], [SenderName], [SenderEmail], [RecipientEmail], [Message], [Status], [SentAt]
        FROM [IdentityDb].[dbo].[EmailInvitations];
        SET IDENTITY_INSERT [ContentDb].[dbo].[EmailInvitations] OFF;
        PRINT N'[OK] Đã di cư dữ liệu [EmailInvitations] sang [ContentDb].';
    END
END
GO

PRINT N'============================================================================';
PRINT N'>>> HOÀN THÀNH TÁCH BIỆT DATABASE VẬT LÝ CHO DONATIONDB VÀ CONTENTDB! <<<';
PRINT N'============================================================================';
GO
