-- Auto-generated full idempotent init script for DonationDb
IF DB_ID(N'DonationDb') IS NULL
BEGIN
    CREATE DATABASE [DonationDb];
END
GO
USE [DonationDb];
GO

CREATE TABLE [Causes] (
    [Id] int NOT NULL IDENTITY,
    [Name] nvarchar(150) NOT NULL,
    [Slug] nvarchar(150) NOT NULL,
    [Description] nvarchar(1000) NULL,
    [IconUrl] nvarchar(500) NULL,
    [ImageUrl] nvarchar(500) NULL,
    [IsActive] bit NOT NULL,
    [IsArchived] bit NOT NULL DEFAULT 0,
    [FundingGoal] decimal(18,2) NOT NULL DEFAULT 50000.00,
    [StartDate] datetime2 NULL,
    [EndDate] datetime2 NULL,
    [ApprovalStatus] nvarchar(50) NOT NULL,
    [CreatorUserId] uniqueidentifier NULL,
    [DisplayOrder] int NOT NULL,
    [CreatedAt] datetime2 NOT NULL,
    [UpdatedAt] datetime2 NULL,
    CONSTRAINT [PK_Causes] PRIMARY KEY ([Id])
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


CREATE TABLE [Donations] (
    [Id] uniqueidentifier NOT NULL,
    [TransactionCode] nvarchar(50) NOT NULL,
    [CauseId] int NOT NULL,
    [UserId] uniqueidentifier NULL,
    [DonorName] nvarchar(150) NOT NULL,
    [DonorEmail] nvarchar(256) NOT NULL,
    [DonorPhone] nvarchar(50) NULL,
    [Amount] decimal(18,2) NOT NULL,
    [ProcessingFee] decimal(18,2) NOT NULL CONSTRAINT [DF_Donations_ProcessingFee] DEFAULT 0,
    [TotalCharged] decimal(18,2) NOT NULL CONSTRAINT [DF_Donations_TotalCharged] DEFAULT 0,
    [IsAnonymous] bit NOT NULL CONSTRAINT [DF_Donations_IsAnonymous] DEFAULT 0,
    [Frequency] nvarchar(30) NOT NULL CONSTRAINT [DF_Donations_Frequency] DEFAULT N'OneTime',
    [PaymentMethod] nvarchar(50) NOT NULL,
    [CardLastFour] nvarchar(10) NULL,
    [Status] nvarchar(50) NOT NULL,
    [Notes] nvarchar(500) NULL,
    [TrackingTokenHash] varbinary(32) NULL,
    [IdempotencyKey] nvarchar(100) NULL,
    [IdempotencyScope] nvarchar(128) NOT NULL CONSTRAINT [DF_Donations_IdempotencyScope] DEFAULT N'legacy',
    [RequestFingerprint] nvarchar(64) NULL,
    [FingerprintKeyId] nvarchar(32) NULL,
    [CreatedAt] datetime2 NOT NULL,
    [CompletedAt] datetime2 NULL,
    [FailedAt] datetime2 NULL,
    CONSTRAINT [PK_Donations] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_Donations_Causes_CauseId] FOREIGN KEY ([CauseId]) REFERENCES [Causes] ([Id]) ON DELETE NO ACTION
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


CREATE INDEX [IX_Causes_IsActive_DisplayOrder] ON [Causes] ([IsActive], [DisplayOrder]);
GO


CREATE UNIQUE INDEX [IX_Causes_Slug] ON [Causes] ([Slug]);
GO


CREATE INDEX [IX_Donations_CauseId_Status] ON [Donations] ([CauseId], [Status]);
GO


CREATE INDEX [IX_Donations_Status_CreatedAt] ON [Donations] ([Status], [CreatedAt]);
GO


CREATE UNIQUE INDEX [IX_Donations_TransactionCode] ON [Donations] ([TransactionCode]);
GO

CREATE UNIQUE INDEX [IX_Donations_IdempotencyScope_IdempotencyKey] ON [Donations] ([IdempotencyScope], [IdempotencyKey]) WHERE [IdempotencyKey] IS NOT NULL;
GO


CREATE INDEX [IX_Donations_UserId_CreatedAt] ON [Donations] ([UserId], [CreatedAt]);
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



GO

IF OBJECT_ID(N'[dbo].[vw_DonationStatistics]', N'V') IS NULL
BEGIN
    EXEC(N'
    CREATE VIEW [dbo].[vw_DonationStatistics] AS
    SELECT
        c.[Id] AS CauseId,
        c.[Name] AS CauseName,
        c.[Slug] AS CauseSlug,
        COUNT(d.[Id]) AS TotalDonations,
        COUNT(CASE WHEN d.[Status] IN (N''Successful'', N''Completed'') THEN 1 END) AS SuccessfulDonations,
        ISNULL(SUM(CASE WHEN d.[Status] IN (N''Successful'', N''Completed'') THEN d.[Amount] ELSE 0 END), 0) AS TotalAmountRaised,
        MIN(CASE WHEN d.[Status] IN (N''Successful'', N''Completed'') THEN d.[Amount] END) AS MinDonationAmount,
        MAX(CASE WHEN d.[Status] IN (N''Successful'', N''Completed'') THEN d.[Amount] END) AS MaxDonationAmount
    FROM [dbo].[Causes] c
    LEFT JOIN [dbo].[Donations] d ON c.[Id] = d.[CauseId]
    GROUP BY c.[Id], c.[Name], c.[Slug]
    ');
END
GO

IF NOT EXISTS (SELECT 1 FROM [dbo].[Causes])
BEGIN
    INSERT INTO [dbo].[Causes] ([Name], [Slug], [Description], [IconUrl], [ImageUrl], [IsActive], [DisplayOrder], [CreatedAt], [ApprovalStatus])
    VALUES
    (N'A classroom for every child', N'a-classroom-for-every-child', N'Xây dựng trường lớp kiên cố, khang trang và trang bị thư viện chuẩn số cho học sinh vùng cao.', N'/icons/education.svg', N'/classroom-library.jpg', 1, 1, SYSUTCDATETIME(), N'Approved'),
    (N'Good food, strong futures', N'good-food-strong-futures', N'Cung cấp bữa ăn dinh dưỡng học đường và phát triển các vườn rau sạch tự cung tự cấp cho các điểm trường bán trú.', N'/icons/nutrition.svg', N'https://images.unsplash.com/photo-1594708767771-a7502209ff51?auto=format&fit=crop&w=1200&q=80', 1, 2, SYSUTCDATETIME(), N'Approved'),
    (N'A place to put down roots', N'a-place-to-put-down-roots', N'Đào tạo nghề truyền thống, hỗ trợ vốn vi mô và sinh kế bền vững cho đồng bào dân tộc thiểu số.', N'/icons/opportunity.svg', N'https://images.unsplash.com/photo-1532629345422-7515f3d16bb6?auto=format&fit=crop&w=1200&q=80', 1, 3, SYSUTCDATETIME(), N'Approved'),
    (N'Solar-Powered Clean Water Boreholes for Turkana', N'clean-water-turkana', N'Khoan giếng sâu năng lượng mặt trời cung cấp nguồn nước ngọt mát lành cho các bản làng khô hạn.', N'/icons/clean-water.svg', N'https://images.unsplash.com/photo-1509099836639-18ba1795216d?auto=format&fit=crop&w=1200&q=80', 1, 4, SYSUTCDATETIME(), N'Approved'),
    (N'Mobile Neonatal & Maternal Clinics for Remote Highlands', N'neonatal-clinics-oaxaca', N'Xe y tế lưu động chuyên dụng mang dịch vụ siêu âm, sàng lọc tim bẩm sinh và thuốc men đến tận các thôn bản vùng sâu.', N'/icons/healthcare.svg', N'https://images.unsplash.com/photo-1584515979956-d9f6e5d09982?auto=format&fit=crop&w=1200&q=80', 1, 5, SYSUTCDATETIME(), N'Approved'),
    (N'Indigenous Agroforestry & Rainforest Buffer Guardians', N'agroforestry-rainforest-guardians', N'Phục hồi vành đai rừng tự nhiên đầu nguồn bằng các giống cây bản địa và hỗ trợ đồng bào canh tác bền vững.', N'/icons/environment.svg', N'https://images.unsplash.com/photo-1511497584788-87676104235f?auto=format&fit=crop&w=1200&q=80', 1, 6, SYSUTCDATETIME(), N'Approved');
END
GO
