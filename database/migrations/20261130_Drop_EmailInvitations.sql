-- ============================================================================
-- Migration (Idempotent): Loại bỏ bảng EmailInvitations sau khi gỡ bỏ tính năng Invite Friend
-- ============================================================================
USE [ContentDb];
GO

IF OBJECT_ID(N'[dbo].[EmailInvitations]', N'U') IS NOT NULL
BEGIN
    DROP TABLE [dbo].[EmailInvitations];
    PRINT N'[OK] Đã xóa bảng [ContentDb].[dbo].[EmailInvitations].';
END
GO
