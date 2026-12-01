-- Auto-generated full idempotent init script for IdentityDb
IF DB_ID(N'IdentityDb') IS NULL
BEGIN
    CREATE DATABASE [IdentityDb];
END
GO
USE [IdentityDb];
GO

﻿CREATE TABLE [AspNetRoles] (
    [Id] uniqueidentifier NOT NULL,
    [Description] nvarchar(500) NULL,
    [Name] nvarchar(256) NULL,
    [NormalizedName] nvarchar(256) NULL,
    [ConcurrencyStamp] nvarchar(max) NULL,
    CONSTRAINT [PK_AspNetRoles] PRIMARY KEY ([Id])
);
GO


CREATE TABLE [AspNetUsers] (
    [Id] uniqueidentifier NOT NULL,
    [FullName] nvarchar(150) NULL,
    [AvatarUrl] nvarchar(500) NULL,
    [Occupation] nvarchar(200) NULL,
    [IsActive] bit NOT NULL,
    [CreatedAt] datetime2 NOT NULL,
    [UpdatedAt] datetime2 NULL,
    [UserName] nvarchar(256) NULL,
    [NormalizedUserName] nvarchar(256) NULL,
    [Email] nvarchar(256) NULL,
    [NormalizedEmail] nvarchar(256) NULL,
    [EmailConfirmed] bit NOT NULL,
    [PasswordHash] nvarchar(max) NULL,
    [SecurityStamp] nvarchar(max) NULL,
    [ConcurrencyStamp] nvarchar(max) NULL,
    [PhoneNumber] nvarchar(max) NULL,
    [PhoneNumberConfirmed] bit NOT NULL,
    [TwoFactorEnabled] bit NOT NULL,
    [LockoutEnd] datetimeoffset NULL,
    [LockoutEnabled] bit NOT NULL,
    [AccessFailedCount] int NOT NULL,
    CONSTRAINT [PK_AspNetUsers] PRIMARY KEY ([Id])
);
GO


CREATE TABLE [InboxState] (
    [Id] bigint NOT NULL IDENTITY,
    [MessageId] uniqueidentifier NOT NULL,
    [ConsumerId] uniqueidentifier NOT NULL,
    [LockId] uniqueidentifier NOT NULL,
    [RowVersion] rowversion NULL,
    [Received] datetime2 NOT NULL,
    [ReceiveCount] int NOT NULL,
    [ExpirationTime] datetime2 NULL,
    [Consumed] datetime2 NULL,
    [Delivered] datetime2 NULL,
    [LastSequenceNumber] bigint NULL,
    CONSTRAINT [PK_InboxState] PRIMARY KEY ([Id]),
    CONSTRAINT [AK_InboxState_MessageId_ConsumerId] UNIQUE ([MessageId], [ConsumerId])
);
GO


CREATE TABLE [OutboxState] (
    [OutboxId] uniqueidentifier NOT NULL,
    [LockId] uniqueidentifier NOT NULL,
    [RowVersion] rowversion NULL,
    [Created] datetime2 NOT NULL,
    [Delivered] datetime2 NULL,
    [LastSequenceNumber] bigint NULL,
    CONSTRAINT [PK_OutboxState] PRIMARY KEY ([OutboxId])
);
GO


CREATE TABLE [Permissions] (
    [Id] uniqueidentifier NOT NULL,
    [Code] nvarchar(100) NOT NULL,
    [Name] nvarchar(200) NOT NULL,
    [GroupName] nvarchar(100) NOT NULL,
    [Description] nvarchar(500) NULL,
    [CreatedAt] datetime2 NOT NULL DEFAULT SYSUTCDATETIME(),
    CONSTRAINT [PK_Permissions] PRIMARY KEY ([Id])
);
GO


CREATE TABLE [AspNetRoleClaims] (
    [Id] int NOT NULL IDENTITY,
    [RoleId] uniqueidentifier NOT NULL,
    [ClaimType] nvarchar(max) NULL,
    [ClaimValue] nvarchar(max) NULL,
    CONSTRAINT [PK_AspNetRoleClaims] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_AspNetRoleClaims_AspNetRoles_RoleId] FOREIGN KEY ([RoleId]) REFERENCES [AspNetRoles] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [AspNetUserClaims] (
    [Id] int NOT NULL IDENTITY,
    [UserId] uniqueidentifier NOT NULL,
    [ClaimType] nvarchar(max) NULL,
    [ClaimValue] nvarchar(max) NULL,
    CONSTRAINT [PK_AspNetUserClaims] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_AspNetUserClaims_AspNetUsers_UserId] FOREIGN KEY ([UserId]) REFERENCES [AspNetUsers] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [AspNetUserLogins] (
    [LoginProvider] nvarchar(450) NOT NULL,
    [ProviderKey] nvarchar(450) NOT NULL,
    [ProviderDisplayName] nvarchar(max) NULL,
    [UserId] uniqueidentifier NOT NULL,
    CONSTRAINT [PK_AspNetUserLogins] PRIMARY KEY ([LoginProvider], [ProviderKey]),
    CONSTRAINT [FK_AspNetUserLogins_AspNetUsers_UserId] FOREIGN KEY ([UserId]) REFERENCES [AspNetUsers] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [AspNetUserRoles] (
    [UserId] uniqueidentifier NOT NULL,
    [RoleId] uniqueidentifier NOT NULL,
    CONSTRAINT [PK_AspNetUserRoles] PRIMARY KEY ([UserId], [RoleId]),
    CONSTRAINT [FK_AspNetUserRoles_AspNetRoles_RoleId] FOREIGN KEY ([RoleId]) REFERENCES [AspNetRoles] ([Id]) ON DELETE CASCADE,
    CONSTRAINT [FK_AspNetUserRoles_AspNetUsers_UserId] FOREIGN KEY ([UserId]) REFERENCES [AspNetUsers] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [AspNetUserTokens] (
    [UserId] uniqueidentifier NOT NULL,
    [LoginProvider] nvarchar(450) NOT NULL,
    [Name] nvarchar(450) NOT NULL,
    [Value] nvarchar(max) NULL,
    CONSTRAINT [PK_AspNetUserTokens] PRIMARY KEY ([UserId], [LoginProvider], [Name]),
    CONSTRAINT [FK_AspNetUserTokens_AspNetUsers_UserId] FOREIGN KEY ([UserId]) REFERENCES [AspNetUsers] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [AuditLogs] (
    [Id] uniqueidentifier NOT NULL,
    [ActorId] uniqueidentifier NULL,
    [ActorEmail] nvarchar(256) NULL,
    [TargetUserId] uniqueidentifier NOT NULL,
    [Action] nvarchar(100) NOT NULL,
    [OldValue] nvarchar(1000) NULL,
    [NewValue] nvarchar(1000) NULL,
    [IpAddress] nvarchar(50) NULL,
    [CreatedAt] datetime2 NOT NULL,
    CONSTRAINT [PK_AuditLogs] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_AuditLogs_AspNetUsers_TargetUserId] FOREIGN KEY ([TargetUserId]) REFERENCES [AspNetUsers] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [PhilanthropistRequests] (
    [Id] uniqueidentifier NOT NULL,
    [UserId] uniqueidentifier NOT NULL,
    [OrganizationName] nvarchar(200) NULL,
    [TaxIdOrIdentityNumber] nvarchar(100) NULL,
    [Bio] nvarchar(2000) NOT NULL,
    [WebsiteOrSocialUrl] nvarchar(500) NULL,
    [Status] nvarchar(50) NOT NULL,
    [AdminNotes] nvarchar(1000) NULL,
    [ReviewedBy] uniqueidentifier NULL,
    [ReviewedAt] datetime2 NULL,
    [CreatedAt] datetime2 NOT NULL,
    CONSTRAINT [PK_PhilanthropistRequests] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_PhilanthropistRequests_AspNetUsers_UserId] FOREIGN KEY ([UserId]) REFERENCES [AspNetUsers] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [RefreshTokens] (
    [Id] uniqueidentifier NOT NULL,
    [UserId] uniqueidentifier NOT NULL,
    [Token] nvarchar(256) NOT NULL,
    [JwtId] nvarchar(128) NOT NULL,
    [IsUsed] bit NOT NULL,
    [IsRevoked] bit NOT NULL,
    [ExpiryDate] datetime2 NOT NULL,
    [CreatedAt] datetime2 NOT NULL,
    [CreatedByIp] nvarchar(50) NULL,
    [RevokedAt] datetime2 NULL,
    [ReplacedByToken] nvarchar(256) NULL,
    CONSTRAINT [PK_RefreshTokens] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_RefreshTokens_AspNetUsers_UserId] FOREIGN KEY ([UserId]) REFERENCES [AspNetUsers] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [OutboxMessage] (
    [SequenceNumber] bigint NOT NULL IDENTITY,
    [EnqueueTime] datetime2 NULL,
    [SentTime] datetime2 NOT NULL,
    [Headers] nvarchar(max) NULL,
    [Properties] nvarchar(max) NULL,
    [InboxMessageId] uniqueidentifier NULL,
    [InboxConsumerId] uniqueidentifier NULL,
    [OutboxId] uniqueidentifier NULL,
    [MessageId] uniqueidentifier NOT NULL,
    [ContentType] nvarchar(256) NOT NULL,
    [MessageType] nvarchar(max) NOT NULL,
    [Body] nvarchar(max) NOT NULL,
    [ConversationId] uniqueidentifier NULL,
    [CorrelationId] uniqueidentifier NULL,
    [InitiatorId] uniqueidentifier NULL,
    [RequestId] uniqueidentifier NULL,
    [SourceAddress] nvarchar(256) NULL,
    [DestinationAddress] nvarchar(256) NULL,
    [ResponseAddress] nvarchar(256) NULL,
    [FaultAddress] nvarchar(256) NULL,
    [ExpirationTime] datetime2 NULL,
    CONSTRAINT [PK_OutboxMessage] PRIMARY KEY ([SequenceNumber]),
    CONSTRAINT [FK_OutboxMessage_InboxState_InboxMessageId_InboxConsumerId] FOREIGN KEY ([InboxMessageId], [InboxConsumerId]) REFERENCES [InboxState] ([MessageId], [ConsumerId]),
    CONSTRAINT [FK_OutboxMessage_OutboxState_OutboxId] FOREIGN KEY ([OutboxId]) REFERENCES [OutboxState] ([OutboxId])
);
GO


CREATE TABLE [RolePermissions] (
    [RoleId] uniqueidentifier NOT NULL,
    [PermissionId] uniqueidentifier NOT NULL,
    [CreatedAt] datetime2 NOT NULL DEFAULT SYSUTCDATETIME(),
    CONSTRAINT [PK_RolePermissions] PRIMARY KEY ([RoleId], [PermissionId]),
    CONSTRAINT [FK_RolePermissions_AspNetRoles_RoleId] FOREIGN KEY ([RoleId]) REFERENCES [AspNetRoles] ([Id]) ON DELETE CASCADE,
    CONSTRAINT [FK_RolePermissions_Permissions_PermissionId] FOREIGN KEY ([PermissionId]) REFERENCES [Permissions] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [UserPermissions] (
    [UserId] uniqueidentifier NOT NULL,
    [PermissionId] uniqueidentifier NOT NULL,
    [IsGranted] bit NOT NULL,
    [CreatedAt] datetime2 NOT NULL DEFAULT SYSUTCDATETIME(),
    CONSTRAINT [PK_UserPermissions] PRIMARY KEY ([UserId], [PermissionId]),
    CONSTRAINT [FK_UserPermissions_AspNetUsers_UserId] FOREIGN KEY ([UserId]) REFERENCES [AspNetUsers] ([Id]) ON DELETE CASCADE,
    CONSTRAINT [FK_UserPermissions_Permissions_PermissionId] FOREIGN KEY ([PermissionId]) REFERENCES [Permissions] ([Id]) ON DELETE CASCADE
);
GO


CREATE INDEX [IX_AspNetRoleClaims_RoleId] ON [AspNetRoleClaims] ([RoleId]);
GO


CREATE UNIQUE INDEX [RoleNameIndex] ON [AspNetRoles] ([NormalizedName]) WHERE [NormalizedName] IS NOT NULL;
GO


CREATE INDEX [IX_AspNetUserClaims_UserId] ON [AspNetUserClaims] ([UserId]);
GO


CREATE INDEX [IX_AspNetUserLogins_UserId] ON [AspNetUserLogins] ([UserId]);
GO


CREATE INDEX [IX_AspNetUserRoles_RoleId] ON [AspNetUserRoles] ([RoleId]);
GO


CREATE INDEX [EmailIndex] ON [AspNetUsers] ([NormalizedEmail]);
GO


CREATE UNIQUE INDEX [UserNameIndex] ON [AspNetUsers] ([NormalizedUserName]) WHERE [NormalizedUserName] IS NOT NULL;
GO


CREATE INDEX [IX_AuditLogs_TargetUserId] ON [AuditLogs] ([TargetUserId]);
GO


CREATE INDEX [IX_InboxState_Delivered] ON [InboxState] ([Delivered]);
GO


CREATE INDEX [IX_OutboxMessage_EnqueueTime] ON [OutboxMessage] ([EnqueueTime]);
GO


CREATE INDEX [IX_OutboxMessage_ExpirationTime] ON [OutboxMessage] ([ExpirationTime]);
GO


CREATE UNIQUE INDEX [IX_OutboxMessage_InboxMessageId_InboxConsumerId_SequenceNumber] ON [OutboxMessage] ([InboxMessageId], [InboxConsumerId], [SequenceNumber]) WHERE [InboxMessageId] IS NOT NULL AND [InboxConsumerId] IS NOT NULL;
GO


CREATE UNIQUE INDEX [IX_OutboxMessage_OutboxId_SequenceNumber] ON [OutboxMessage] ([OutboxId], [SequenceNumber]) WHERE [OutboxId] IS NOT NULL;
GO


CREATE INDEX [IX_OutboxState_Created] ON [OutboxState] ([Created]);
GO


CREATE UNIQUE INDEX [IX_Permissions_Code] ON [Permissions] ([Code]);
GO


CREATE INDEX [IX_Permissions_GroupName] ON [Permissions] ([GroupName]);
GO


CREATE INDEX [IX_PhilanthropistRequests_UserId] ON [PhilanthropistRequests] ([UserId]);
GO


CREATE UNIQUE INDEX [IX_RefreshTokens_Token] ON [RefreshTokens] ([Token]);
GO


CREATE INDEX [IX_RefreshTokens_UserId] ON [RefreshTokens] ([UserId]);
GO


CREATE INDEX [IX_RolePermissions_PermissionId] ON [RolePermissions] ([PermissionId]);
GO


CREATE INDEX [IX_UserPermissions_PermissionId] ON [UserPermissions] ([PermissionId]);
GO



GO

-- Seed 3 Roles: Admin, User, Philanthropist
IF NOT EXISTS (SELECT 1 FROM [dbo].[AspNetRoles] WHERE [NormalizedName] = N'ADMIN')
    INSERT INTO [dbo].[AspNetRoles] ([Id], [Name], [NormalizedName], [ConcurrencyStamp], [Description])
    VALUES (NEWID(), N'Admin', N'ADMIN', NEWID(), N'Quản trị viên hệ thống');

IF NOT EXISTS (SELECT 1 FROM [dbo].[AspNetRoles] WHERE [NormalizedName] = N'USER')
    INSERT INTO [dbo].[AspNetRoles] ([Id], [Name], [NormalizedName], [ConcurrencyStamp], [Description])
    VALUES (NEWID(), N'User', N'USER', NEWID(), N'Thành viên / Người quyên góp');

IF NOT EXISTS (SELECT 1 FROM [dbo].[AspNetRoles] WHERE [NormalizedName] = N'PHILANTHROPIST')
    INSERT INTO [dbo].[AspNetRoles] ([Id], [Name], [NormalizedName], [ConcurrencyStamp], [Description])
    VALUES (NEWID(), N'Philanthropist', N'PHILANTHROPIST', NEWID(), N'Nhà từ thiện đồng hành đã xác minh');
GO

-- DEVELOPMENT/TESTING SEED ONLY: Do NOT use default demo credentials in Staging/Production!
-- Seed Default Admin User for Local Dev (EmailConfirmed = 1)
IF NOT EXISTS (SELECT 1 FROM [dbo].[AspNetUsers] WHERE [NormalizedEmail] = N'ADMIN@EPROJECT.COM')
BEGIN
    DECLARE @AdminId UNIQUEIDENTIFIER = NEWID();
    DECLARE @AdminRoleId UNIQUEIDENTIFIER = (SELECT TOP 1 [Id] FROM [dbo].[AspNetRoles] WHERE [NormalizedName] = N'ADMIN');

    INSERT INTO [dbo].[AspNetUsers] (
        [Id], [UserName], [NormalizedUserName], [Email], [NormalizedEmail], [EmailConfirmed],
        [PasswordHash], [SecurityStamp], [ConcurrencyStamp], [PhoneNumberConfirmed],
        [TwoFactorEnabled], [LockoutEnabled], [AccessFailedCount], [FullName], [IsActive], [CreatedAt]
    ) VALUES (
        @AdminId, N'admin@eproject.com', N'ADMIN@EPROJECT.COM', N'admin@eproject.com', N'ADMIN@EPROJECT.COM', 1,
        N'AQAAAAIAAYagAAAAEOdIJ3/JKGehpxvsSERkeCxwe7s68TOATyTaejHBinOeu4ohGu4iAf0M48MJYAyhoA==',
        N'EUNLJWEGDFVBBFWDAWHCW5MDSFTR3MCE', NEWID(), 0, 0, 1, 0, N'System Administrator', 1, SYSUTCDATETIME()
    );

    IF @AdminRoleId IS NOT NULL
        INSERT INTO [dbo].[AspNetUserRoles] ([UserId], [RoleId]) VALUES (@AdminId, @AdminRoleId);
END
GO

-- 4. SEED DỮ LIỆU DANH MỤC QUYỀN HẠN (Permissions)
-- Sử dụng MERGE để có thể chạy nhiều lần mà không bị trùng lặp dữ liệu
-- ============================================================================
PRINT N'Seeding default permissions...';

DECLARE @PermissionsData TABLE (
    [Code] NVARCHAR(100),
    [Name] NVARCHAR(200),
    [GroupName] NVARCHAR(100),
    [Description] NVARCHAR(500)
);

INSERT INTO @PermissionsData ([Code], [Name], [GroupName], [Description]) VALUES
-- Nhóm: Quản lý Người dùng
('Users.View', N'Xem danh sách tài khoản', N'Quản lý Người dùng', N'Cho phép xem danh sách và thông tin chi tiết người dùng'),
('Users.Create', N'Tạo tài khoản mới', N'Quản lý Người dùng', N'Cho phép thêm mới người dùng vào hệ thống'),
('Users.Edit', N'Chỉnh sửa tài khoản', N'Quản lý Người dùng', N'Cho phép cập nhật thông tin cá nhân và trạng thái tài khoản'),
('Users.Delete', N'Xóa / Khóa tài khoản', N'Quản lý Người dùng', N'Cho phép xóa hoặc khóa/mở khóa tài khoản người dùng'),
('Users.AssignRole', N'Gán vai trò tài khoản', N'Quản lý Người dùng', N'Cho phép thay đổi vai trò (Role) của người dùng'),

-- Nhóm: Quản lý Phân quyền
('Roles.View', N'Xem danh sách vai trò', N'Quản lý Phân quyền', N'Cho phép xem danh sách vai trò và quyền hạn hiện có'),
('Roles.Create', N'Tạo vai trò mới', N'Quản lý Phân quyền', N'Cho phép tạo vai trò chức năng mới trong hệ thống'),
('Roles.Edit', N'Cập nhật vai trò & quyền', N'Quản lý Phân quyền', N'Cho phép đổi tên và cấu hình ma trận quyền cho vai trò'),
('Roles.Delete', N'Xóa vai trò', N'Quản lý Phân quyền', N'Cho phép xóa vai trò (chỉ khi không có user nào đang dùng)'),

-- Nhóm: Hàng hóa & Danh mục
('Catalog.Products.View', N'Xem sản phẩm', N'Hàng hóa & Danh mục', N'Cho phép xem danh sách và chi tiết sản phẩm'),
('Catalog.Products.Create', N'Thêm mới sản phẩm', N'Hàng hóa & Danh mục', N'Cho phép thêm mới sản phẩm vào hệ thống'),
('Catalog.Products.Edit', N'Chỉnh sửa sản phẩm', N'Hàng hóa & Danh mục', N'Cho phép chỉnh sửa thông tin, giá, tồn kho sản phẩm'),
('Catalog.Products.Delete', N'Xóa sản phẩm', N'Hàng hóa & Danh mục', N'Cho phép xóa hoặc ẩn sản phẩm khỏi hệ thống'),
('Catalog.Categories.Manage', N'Quản lý danh mục hàng hóa', N'Hàng hóa & Danh mục', N'Cho phép tạo, sửa, xóa danh mục sản phẩm'),

-- Nhóm: Quản lý Đơn hàng
('Orders.View', N'Xem danh sách đơn hàng', N'Quản lý Đơn hàng', N'Cho phép xem thông tin và lịch sử đơn hàng'),
('Orders.Create', N'Tạo đơn hàng mới', N'Quản lý Đơn hàng', N'Cho phép lập đơn hàng mới'),
('Orders.Edit', N'Chỉnh sửa đơn hàng', N'Quản lý Đơn hàng', N'Cho phép cập nhật trạng thái và chi tiết đơn hàng'),
('Orders.Cancel', N'Hủy đơn hàng', N'Quản lý Đơn hàng', N'Cho phép hủy đơn hàng theo quy định'),
('Orders.Approve', N'Duyệt đơn hàng', N'Quản lý Đơn hàng', N'Cho phép phê duyệt và xác nhận xử lý đơn hàng'),

-- Nhóm: Báo cáo & Thống kê
('Reports.View', N'Xem báo cáo & thống kê', N'Báo cáo & Thống kê', N'Cho phép xem các biểu đồ thống kê doanh số, số lượng'),
('Reports.Export', N'Xuất báo cáo', N'Báo cáo & Thống kê', N'Cho phép xuất dữ liệu báo cáo ra file Excel hoặc PDF'),

-- Nhóm: Quản trị Hệ thống
('System.Settings.View', N'Xem cấu hình hệ thống', N'Quản trị Hệ thống', N'Cho phép xem các tham số và cấu hình hệ thống'),
('System.Settings.Manage', N'Cập nhật cấu hình hệ thống', N'Quản trị Hệ thống', N'Cho phép chỉnh sửa các thiết lập và tham số vận hành'),
('System.AuditLog.View', N'Xem nhật ký hoạt động', N'Quản trị Hệ thống', N'Cho phép tra cứu lịch sử thao tác của các tài khoản');

MERGE [dbo].[Permissions] AS Target
USING @PermissionsData AS Source
ON (Target.[Code] = Source.[Code])
WHEN MATCHED THEN
    UPDATE SET 
        Target.[Name] = Source.[Name],
        Target.[GroupName] = Source.[GroupName],
        Target.[Description] = Source.[Description]
WHEN NOT MATCHED BY TARGET THEN
    INSERT ([Id], [Code], [Name], [GroupName], [Description])
    VALUES (NEWID(), Source.[Code], Source.[Name], Source.[GroupName], Source.[Description]);

PRINT N'Permissions seeded successfully.';
GO

-- ============================================================================
-- 5. SEED GÁN QUYỀN MẶC ĐỊNH CHO CÁC VAI TRÒ (ADMIN, MANAGER, USER)
-- ============================================================================
PRINT N'Seeding Role-Permissions mappings...';

DECLARE @AdminRoleId UNIQUEIDENTIFIER = (SELECT [Id] FROM [dbo].[AspNetRoles] WHERE [NormalizedName] = 'ADMIN');
DECLARE @ManagerRoleId UNIQUEIDENTIFIER = (SELECT [Id] FROM [dbo].[AspNetRoles] WHERE [NormalizedName] = 'MANAGER');
DECLARE @UserRoleId UNIQUEIDENTIFIER = (SELECT [Id] FROM [dbo].[AspNetRoles] WHERE [NormalizedName] = 'USER');

-- 5.1 Gán TẤT CẢ quyền cho Role ADMIN
IF @AdminRoleId IS NOT NULL
BEGIN
    INSERT INTO [dbo].[RolePermissions] ([RoleId], [PermissionId])
    SELECT @AdminRoleId, p.[Id]
    FROM [dbo].[Permissions] p
    WHERE NOT EXISTS (
        SELECT 1 FROM [dbo].[RolePermissions] rp 
        WHERE rp.[RoleId] = @AdminRoleId AND rp.[PermissionId] = p.[Id]
    );
    PRINT N'All permissions granted to [Admin].';
END

-- 5.2 Gán quyền quản lý nghiệp vụ cho Role MANAGER
IF @ManagerRoleId IS NOT NULL
BEGIN
    INSERT INTO [dbo].[RolePermissions] ([RoleId], [PermissionId])
    SELECT @ManagerRoleId, p.[Id]
    FROM [dbo].[Permissions] p
    WHERE p.[Code] IN (
        'Users.View',
        'Catalog.Products.View', 'Catalog.Products.Create', 'Catalog.Products.Edit', 'Catalog.Categories.Manage',
        'Orders.View', 'Orders.Create', 'Orders.Edit', 'Orders.Approve',
        'Reports.View', 'Reports.Export',
        'System.Settings.View'
    )
    AND NOT EXISTS (
        SELECT 1 FROM [dbo].[RolePermissions] rp 
        WHERE rp.[RoleId] = @ManagerRoleId AND rp.[PermissionId] = p.[Id]
    );
    PRINT N'Business permissions granted to [Manager].';
END

-- 5.3 Gán quyền cơ bản cho Role USER
IF @UserRoleId IS NOT NULL
BEGIN
    INSERT INTO [dbo].[RolePermissions] ([RoleId], [PermissionId])
    SELECT @UserRoleId, p.[Id]
    FROM [dbo].[Permissions] p
    WHERE p.[Code] IN (
        'Catalog.Products.View',
        'Orders.View',
        'Orders.Create'
    )
    AND NOT EXISTS (
        SELECT 1 FROM [dbo].[RolePermissions] rp 
        WHERE rp.[RoleId] = @UserRoleId AND rp.[PermissionId] = p.[Id]
    );
    PRINT N'Basic permissions granted to [User].';
END
GO

PRINT N'============================================================================';
PRINT N'SUCCESS: Permissions tables and seed data created successfully!';
PRINT N'============================================================================';
GO

GO
