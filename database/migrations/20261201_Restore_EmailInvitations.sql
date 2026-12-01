-- ============================================================================
-- Migration (Idempotent, Forward-Only): Khôi phục bảng EmailInvitations (R-06)
-- và đảm bảo seed NGO/Programme mặc định (R-04) trên database ContentDb.
-- Lưu ý: Giữ nguyên migration lịch sử 20261130_Drop_EmailInvitations.sql.
-- ============================================================================
USE [ContentDb];
GO

IF OBJECT_ID(N'[dbo].[EmailInvitations]', N'U') IS NULL
BEGIN
    CREATE TABLE [dbo].[EmailInvitations] (
        [Id] int NOT NULL IDENTITY,
        [SenderUserId] uniqueidentifier NULL,
        [SenderName] nvarchar(150) NOT NULL,
        [SenderEmail] nvarchar(256) NOT NULL,
        [RecipientEmail] nvarchar(256) NOT NULL,
        [Message] nvarchar(1000) NULL,
        [Status] nvarchar(50) NOT NULL,
        [SentAt] datetime2 NOT NULL,
        CONSTRAINT [PK_EmailInvitations] PRIMARY KEY ([Id]),
        CONSTRAINT [CK_EmailInvitations_Status] CHECK ([Status] IN (N'Queued', N'Sent', N'Failed'))
    );
    CREATE INDEX [IX_EmailInvitations_SenderUserId] ON [dbo].[EmailInvitations] ([SenderUserId]);
    PRINT N'[OK] Đã khôi phục bảng [ContentDb].[dbo].[EmailInvitations].';
END
GO

IF OBJECT_ID(N'[dbo].[EmailInvitations]', N'U') IS NOT NULL
   AND OBJECT_ID(N'[dbo].[CK_EmailInvitations_Status]', N'C') IS NULL
BEGIN
    ALTER TABLE [dbo].[EmailInvitations]
    ADD CONSTRAINT [CK_EmailInvitations_Status] CHECK ([Status] IN (N'Queued', N'Sent', N'Failed'));
END
GO

IF NOT EXISTS (SELECT 1 FROM [dbo].[Ngos])
BEGIN
    INSERT INTO [dbo].[Ngos] (
        [Name], [Description], [LogoUrl], [Website], [ContactEmail], [Phone], [Address], [IsActive], [DisplayOrder], [CreatedAt]
    )
    VALUES (
        N'Rooted Together Vietnam Foundation',
        N'Tổ chức điều phối các dự án nước sạch, giáo dục và cứu trợ khẩn cấp tại Việt Nam.',
        N'https://images.unsplash.com/photo-1559027615-cd4628902d4a?auto=format&fit=crop&w=400&q=80',
        N'https://giveaid.example.org',
        N'contact@giveaid.example.org',
        N'+84 24 0000 0001',
        N'Hà Nội, Việt Nam',
        1,
        1,
        SYSUTCDATETIME()
    );
END
GO

IF NOT EXISTS (SELECT 1 FROM [dbo].[Programmes])
BEGIN
    DECLARE @SeedNgoId int = (SELECT TOP 1 [Id] FROM [dbo].[Ngos] ORDER BY [Id]);
    IF @SeedNgoId IS NOT NULL
    BEGIN
        INSERT INTO [dbo].[Programmes] (
            [NgoId], [Title], [Description], [Category], [Location], [StartDate], [EndDate], [ImageUrl], [Status], [IsFeatured], [CreatedAt]
        )
        VALUES (
            @SeedNgoId,
            N'Clean Water & Community Resilience 2026',
            N'Chương trình tình nguyện lắp đặt hệ thống lọc nước sạch và tập huấn ứng phó biến đổi khí hậu cho cộng đồng địa phương.',
            N'Clean Water',
            N'Ninh Thuận & Quảng Bình',
            '2026-06-01',
            '2027-06-01',
            N'https://images.unsplash.com/photo-1541976590-713941681591?auto=format&fit=crop&w=800&q=80',
            N'Active',
            1,
            SYSUTCDATETIME()
        );
    END
END
GO
