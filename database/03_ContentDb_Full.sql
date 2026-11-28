-- Auto-generated full idempotent init script for ContentDb
IF DB_ID(N'ContentDb') IS NULL
BEGIN
    CREATE DATABASE [ContentDb];
END
GO
USE [ContentDb];
GO

﻿CREATE TABLE [AboutPages] (
    [Id] int NOT NULL IDENTITY,
    [Slug] nvarchar(100) NOT NULL,
    [Title] nvarchar(200) NOT NULL,
    [Content] nvarchar(max) NOT NULL,
    [BannerUrl] nvarchar(500) NULL,
    [IsPublished] bit NOT NULL,
    [UpdatedAt] datetime2 NOT NULL,
    [UpdatedBy] uniqueidentifier NULL,
    CONSTRAINT [PK_AboutPages] PRIMARY KEY ([Id])
);
GO


CREATE TABLE [Causes] (
    [Id] int NOT NULL IDENTITY,
    [Name] nvarchar(150) NOT NULL,
    [Slug] nvarchar(150) NOT NULL,
    [Description] nvarchar(max) NULL,
    [IconUrl] nvarchar(max) NULL,
    [ImageUrl] nvarchar(max) NULL,
    [IsActive] bit NOT NULL,
    [DisplayOrder] int NOT NULL,
    CONSTRAINT [PK_Causes] PRIMARY KEY ([Id])
);
GO


CREATE TABLE [EmailInvitations] (
    [Id] int NOT NULL IDENTITY,
    [SenderUserId] uniqueidentifier NULL,
    [SenderName] nvarchar(150) NOT NULL,
    [SenderEmail] nvarchar(256) NOT NULL,
    [RecipientEmail] nvarchar(256) NOT NULL,
    [Message] nvarchar(1000) NULL,
    [Status] nvarchar(50) NOT NULL,
    [SentAt] datetime2 NOT NULL,
    CONSTRAINT [PK_EmailInvitations] PRIMARY KEY ([Id])
);
GO


CREATE TABLE [Ngos] (
    [Id] int NOT NULL IDENTITY,
    [Name] nvarchar(250) NOT NULL,
    [Description] nvarchar(max) NULL,
    [LogoUrl] nvarchar(500) NULL,
    [Website] nvarchar(250) NULL,
    [ContactEmail] nvarchar(256) NULL,
    [Phone] nvarchar(50) NULL,
    [Address] nvarchar(500) NULL,
    [IsActive] bit NOT NULL,
    [DisplayOrder] int NOT NULL,
    [CreatedAt] datetime2 NOT NULL,
    [UpdatedAt] datetime2 NULL,
    CONSTRAINT [PK_Ngos] PRIMARY KEY ([Id])
);
GO


CREATE TABLE [Partners] (
    [Id] int NOT NULL IDENTITY,
    [Name] nvarchar(200) NOT NULL,
    [LogoUrl] nvarchar(500) NOT NULL,
    [Website] nvarchar(250) NULL,
    [Description] nvarchar(500) NULL,
    [DisplayOrder] int NOT NULL,
    [IsActive] bit NOT NULL,
    [CreatedAt] datetime2 NOT NULL,
    CONSTRAINT [PK_Partners] PRIMARY KEY ([Id])
);
GO


CREATE TABLE [Queries] (
    [Id] int NOT NULL IDENTITY,
    [UserId] uniqueidentifier NULL,
    [FullName] nvarchar(150) NOT NULL,
    [Email] nvarchar(256) NOT NULL,
    [Phone] nvarchar(50) NULL,
    [Subject] nvarchar(250) NOT NULL,
    [Message] nvarchar(max) NOT NULL,
    [Status] nvarchar(50) NOT NULL,
    [CreatedAt] datetime2 NOT NULL,
    [ResolvedAt] datetime2 NULL,
    CONSTRAINT [PK_Queries] PRIMARY KEY ([Id])
);
GO


CREATE TABLE [NgoCauses] (
    [NgoId] int NOT NULL,
    [CauseId] int NOT NULL,
    [CreatedAt] datetime2 NOT NULL,
    CONSTRAINT [PK_NgoCauses] PRIMARY KEY ([NgoId], [CauseId]),
    CONSTRAINT [FK_NgoCauses_Causes_CauseId] FOREIGN KEY ([CauseId]) REFERENCES [Causes] ([Id]) ON DELETE CASCADE,
    CONSTRAINT [FK_NgoCauses_Ngos_NgoId] FOREIGN KEY ([NgoId]) REFERENCES [Ngos] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [Programmes] (
    [Id] int NOT NULL IDENTITY,
    [NgoId] int NOT NULL,
    [Title] nvarchar(250) NOT NULL,
    [Description] nvarchar(max) NULL,
    [Category] nvarchar(100) NULL,
    [Location] nvarchar(250) NULL,
    [StartDate] date NOT NULL,
    [EndDate] date NOT NULL,
    [ImageUrl] nvarchar(500) NULL,
    [Status] nvarchar(50) NOT NULL,
    [IsFeatured] bit NOT NULL,
    [CreatedAt] datetime2 NOT NULL,
    [UpdatedAt] datetime2 NULL,
    CONSTRAINT [PK_Programmes] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_Programmes_Ngos_NgoId] FOREIGN KEY ([NgoId]) REFERENCES [Ngos] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [QueryReplies] (
    [Id] int NOT NULL IDENTITY,
    [QueryId] int NOT NULL,
    [ResponderUserId] uniqueidentifier NOT NULL,
    [ReplyMessage] nvarchar(max) NOT NULL,
    [CreatedAt] datetime2 NOT NULL,
    CONSTRAINT [PK_QueryReplies] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_QueryReplies_Queries_QueryId] FOREIGN KEY ([QueryId]) REFERENCES [Queries] ([Id]) ON DELETE CASCADE
);
GO


CREATE TABLE [Galleries] (
    [Id] int NOT NULL IDENTITY,
    [ProgrammeId] int NULL,
    [Title] nvarchar(200) NOT NULL,
    [ImageUrl] nvarchar(500) NOT NULL,
    [Caption] nvarchar(500) NULL,
    [DisplayOrder] int NOT NULL,
    [CreatedAt] datetime2 NOT NULL,
    CONSTRAINT [PK_Galleries] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_Galleries_Programmes_ProgrammeId] FOREIGN KEY ([ProgrammeId]) REFERENCES [Programmes] ([Id]) ON DELETE SET NULL
);
GO


CREATE TABLE [ProgrammeRegistrations] (
    [Id] int NOT NULL IDENTITY,
    [ProgrammeId] int NOT NULL,
    [UserId] uniqueidentifier NULL,
    [FullName] nvarchar(150) NOT NULL,
    [Email] nvarchar(256) NOT NULL,
    [Phone] nvarchar(50) NULL,
    [Motivation] nvarchar(1000) NULL,
    [Status] nvarchar(50) NOT NULL,
    [RegisteredAt] datetime2 NOT NULL,
    CONSTRAINT [PK_ProgrammeRegistrations] PRIMARY KEY ([Id]),
    CONSTRAINT [FK_ProgrammeRegistrations_Programmes_ProgrammeId] FOREIGN KEY ([ProgrammeId]) REFERENCES [Programmes] ([Id]) ON DELETE CASCADE
);
GO


CREATE UNIQUE INDEX [IX_AboutPages_Slug] ON [AboutPages] ([Slug]);
GO


CREATE INDEX [IX_EmailInvitations_SenderUserId] ON [EmailInvitations] ([SenderUserId]);
GO


CREATE INDEX [IX_Galleries_ProgrammeId] ON [Galleries] ([ProgrammeId]);
GO


CREATE INDEX [IX_NgoCauses_CauseId] ON [NgoCauses] ([CauseId]);
GO


CREATE INDEX [IX_Partners_IsActive_DisplayOrder] ON [Partners] ([IsActive], [DisplayOrder]);
GO


CREATE INDEX [IX_ProgrammeRegistrations_ProgrammeId_Email] ON [ProgrammeRegistrations] ([ProgrammeId], [Email]);
GO


CREATE UNIQUE INDEX [IX_ProgrammeRegistrations_ProgrammeId_UserId] ON [ProgrammeRegistrations] ([ProgrammeId], [UserId]) WHERE [UserId] IS NOT NULL;
GO


CREATE INDEX [IX_Programmes_NgoId] ON [Programmes] ([NgoId]);
GO


CREATE INDEX [IX_Programmes_Status_StartDate] ON [Programmes] ([Status], [StartDate]);
GO


CREATE INDEX [IX_Queries_Status_CreatedAt] ON [Queries] ([Status], [CreatedAt]);
GO


CREATE INDEX [IX_Queries_UserId] ON [Queries] ([UserId]);
GO


CREATE INDEX [IX_QueryReplies_QueryId] ON [QueryReplies] ([QueryId]);
GO



GO

-- MassTransit Transactional Outbox tables (idempotent)
IF OBJECT_ID(N'[dbo].[InboxState]', N'U') IS NULL
BEGIN
    CREATE TABLE [dbo].[InboxState] (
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
    CREATE INDEX [IX_InboxState_Delivered] ON [dbo].[InboxState] ([Delivered]);
END
GO

IF OBJECT_ID(N'[dbo].[OutboxState]', N'U') IS NULL
BEGIN
    CREATE TABLE [dbo].[OutboxState] (
        [OutboxId] uniqueidentifier NOT NULL,
        [LockId] uniqueidentifier NOT NULL,
        [RowVersion] rowversion NULL,
        [Created] datetime2 NOT NULL,
        [Delivered] datetime2 NULL,
        [LastSequenceNumber] bigint NULL,
        CONSTRAINT [PK_OutboxState] PRIMARY KEY ([OutboxId])
    );
    CREATE INDEX [IX_OutboxState_Created] ON [dbo].[OutboxState] ([Created]);
END
GO

IF OBJECT_ID(N'[dbo].[OutboxMessage]', N'U') IS NULL
BEGIN
    CREATE TABLE [dbo].[OutboxMessage] (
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
        CONSTRAINT [FK_OutboxMessage_InboxState_InboxMessageId_InboxConsumerId] FOREIGN KEY ([InboxMessageId], [InboxConsumerId]) REFERENCES [dbo].[InboxState] ([MessageId], [ConsumerId]),
        CONSTRAINT [FK_OutboxMessage_OutboxState_OutboxId] FOREIGN KEY ([OutboxId]) REFERENCES [dbo].[OutboxState] ([OutboxId])
    );
    CREATE INDEX [IX_OutboxMessage_EnqueueTime] ON [dbo].[OutboxMessage] ([EnqueueTime]);
    CREATE INDEX [IX_OutboxMessage_ExpirationTime] ON [dbo].[OutboxMessage] ([ExpirationTime]);
    CREATE UNIQUE INDEX [IX_OutboxMessage_InboxMessageId_InboxConsumerId_SequenceNumber] ON [dbo].[OutboxMessage] ([InboxMessageId], [InboxConsumerId], [SequenceNumber]) WHERE [InboxMessageId] IS NOT NULL AND [InboxConsumerId] IS NOT NULL;
    CREATE UNIQUE INDEX [IX_OutboxMessage_OutboxId_SequenceNumber] ON [dbo].[OutboxMessage] ([OutboxId], [SequenceNumber]) WHERE [OutboxId] IS NOT NULL;
END
GO
