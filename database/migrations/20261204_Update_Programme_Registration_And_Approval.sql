-- Idempotent forward migration: Volunteer Approval columns + Restrict FK on ProgrammeRegistrations + Unique Index (ProgrammeId, UserId)
USE [ContentDb];
GO

IF COL_LENGTH(N'dbo.ProgrammeRegistrations', N'ReviewedBy') IS NULL
BEGIN
    ALTER TABLE [dbo].[ProgrammeRegistrations]
        ADD [ReviewedBy] uniqueidentifier NULL;
END
GO

IF COL_LENGTH(N'dbo.ProgrammeRegistrations', N'ReviewedAt') IS NULL
BEGIN
    ALTER TABLE [dbo].[ProgrammeRegistrations]
        ADD [ReviewedAt] datetime2 NULL;
END
GO

IF COL_LENGTH(N'dbo.ProgrammeRegistrations', N'RejectionReason') IS NULL
BEGIN
    ALTER TABLE [dbo].[ProgrammeRegistrations]
        ADD [RejectionReason] nvarchar(500) NULL;
END
GO

-- Đảm bảo Unique Index (ProgrammeId, UserId) tồn tại (lọc UserId IS NOT NULL để tương thích dữ liệu cũ)
IF NOT EXISTS (
    SELECT 1 FROM sys.indexes
    WHERE name = N'IX_ProgrammeRegistrations_ProgrammeId_UserId'
      AND object_id = OBJECT_ID(N'dbo.ProgrammeRegistrations')
)
BEGIN
    CREATE UNIQUE INDEX [IX_ProgrammeRegistrations_ProgrammeId_UserId]
        ON [dbo].[ProgrammeRegistrations] ([ProgrammeId], [UserId])
        WHERE [UserId] IS NOT NULL;
END
GO

-- Đổi FK ProgrammeRegistrations -> Programmes sang NO ACTION để tránh vô tình cascade xóa lịch sử đăng ký
IF EXISTS (
    SELECT 1
    FROM sys.foreign_keys
    WHERE name = N'FK_ProgrammeRegistrations_Programmes_ProgrammeId'
      AND parent_object_id = OBJECT_ID(N'dbo.ProgrammeRegistrations')
      AND delete_referential_action = 1 -- CASCADE
)
BEGIN
    ALTER TABLE [dbo].[ProgrammeRegistrations]
        DROP CONSTRAINT [FK_ProgrammeRegistrations_Programmes_ProgrammeId];

    ALTER TABLE [dbo].[ProgrammeRegistrations]
        ADD CONSTRAINT [FK_ProgrammeRegistrations_Programmes_ProgrammeId]
        FOREIGN KEY ([ProgrammeId]) REFERENCES [dbo].[Programmes] ([Id]) ON DELETE NO ACTION;
END
GO
