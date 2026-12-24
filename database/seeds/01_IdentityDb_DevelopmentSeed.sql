-- ============================================================================
-- DEVELOPMENT / TESTING SEED ONLY — DO NOT EXECUTE IN STAGING OR PRODUCTION!
-- Script idempotent khởi tạo tài khoản Admin mẫu cho môi trường Development cục bộ.
-- ============================================================================

USE [IdentityDb];
GO

DECLARE @DevAdminId UNIQUEIDENTIFIER = (
    SELECT TOP 1 [Id] FROM [dbo].[AspNetUsers] WHERE [NormalizedEmail] = N'ADMIN@EPROJECT.COM'
);
DECLARE @AdminRoleId UNIQUEIDENTIFIER = (
    SELECT TOP 1 [Id] FROM [dbo].[AspNetRoles] WHERE [NormalizedName] = N'ADMIN'
);

IF @DevAdminId IS NULL
BEGIN
    SET @DevAdminId = NEWID();

    INSERT INTO [dbo].[AspNetUsers] (
        [Id], [UserName], [NormalizedUserName], [Email], [NormalizedEmail], [EmailConfirmed],
        [PasswordHash], [SecurityStamp], [ConcurrencyStamp], [PhoneNumberConfirmed],
        [TwoFactorEnabled], [LockoutEnabled], [AccessFailedCount], [FullName], [IsActive], [CreatedAt]
    ) VALUES (
        @DevAdminId, N'admin@eproject.com', N'ADMIN@EPROJECT.COM', N'admin@eproject.com', N'ADMIN@EPROJECT.COM', 1,
        N'AQAAAAIAAYagAAAAEOdIJ3/JKGehpxvsSERkeCxwe7s68TOATyTaejHBinOeu4ohGu4iAf0M48MJYAyhoA==',
        N'EUNLJWEGDFVBBFWDAWHCW5MDSFTR3MCE', NEWID(), 0, 0, 1, 0, N'System Administrator', 1, SYSUTCDATETIME()
    );
END

IF @AdminRoleId IS NOT NULL AND @DevAdminId IS NOT NULL
    AND NOT EXISTS (
        SELECT 1 FROM [dbo].[AspNetUserRoles]
        WHERE [UserId] = @DevAdminId AND [RoleId] = @AdminRoleId
    )
BEGIN
    INSERT INTO [dbo].[AspNetUserRoles] ([UserId], [RoleId])
    VALUES (@DevAdminId, @AdminRoleId);
END
GO
