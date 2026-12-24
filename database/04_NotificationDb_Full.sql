-- Full idempotent init & migration script for NotificationDb (R-02 Durable Consumer Deduplication)
IF DB_ID(N'NotificationDb') IS NULL
BEGIN
    CREATE DATABASE [NotificationDb];
END
GO
USE [NotificationDb];
GO

IF OBJECT_ID(N'[__EFMigrationsHistory]', N'U') IS NULL
BEGIN
    CREATE TABLE [__EFMigrationsHistory] (
        [MigrationId] nvarchar(150) NOT NULL,
        [ProductVersion] nvarchar(32) NOT NULL,
        CONSTRAINT [PK___EFMigrationsHistory] PRIMARY KEY ([MigrationId])
    );
END;
GO

BEGIN TRANSACTION;
IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261201062740_InitialNotificationDb'
)
BEGIN
    IF OBJECT_ID(N'[dbo].[ProcessedMessages]', N'U') IS NULL
    BEGIN
        CREATE TABLE [dbo].[ProcessedMessages] (
            [Id] uniqueidentifier NOT NULL,
            [ConsumerName] nvarchar(128) NOT NULL,
            [MessageId] uniqueidentifier NOT NULL,
            [CorrelationId] uniqueidentifier NULL,
            [Status] nvarchar(32) NOT NULL,
            [AttemptCount] int NOT NULL,
            [LeaseId] uniqueidentifier NULL,
            [LeaseOwner] nvarchar(128) NULL,
            [CreatedAtUtc] datetime2 NOT NULL,
            [LastAttemptAtUtc] datetime2 NULL,
            [LockedUntilUtc] datetime2 NULL,
            [ProcessedAtUtc] datetime2 NULL,
            [ExpiresAtUtc] datetime2 NOT NULL,
            [LastErrorCode] nvarchar(128) NULL,
            [RowVersion] rowversion NOT NULL,
            CONSTRAINT [PK_ProcessedMessages] PRIMARY KEY ([Id]),
            CONSTRAINT [CK_ProcessedMessages_Status] CHECK ([Status] IN (N'Processing', N'Succeeded', N'Failed', N'DeadLettered'))
        );
    END

    IF NOT EXISTS (
        SELECT 1 FROM sys.indexes
        WHERE name = N'IX_ProcessedMessages_ExpiresAtUtc'
          AND object_id = OBJECT_ID(N'[dbo].[ProcessedMessages]')
    )
    BEGIN
        CREATE INDEX [IX_ProcessedMessages_ExpiresAtUtc] ON [dbo].[ProcessedMessages] ([ExpiresAtUtc]);
    END

    IF NOT EXISTS (
        SELECT 1 FROM sys.indexes
        WHERE name = N'IX_ProcessedMessages_Status_LockedUntilUtc'
          AND object_id = OBJECT_ID(N'[dbo].[ProcessedMessages]')
    )
    BEGIN
        CREATE INDEX [IX_ProcessedMessages_Status_LockedUntilUtc] ON [dbo].[ProcessedMessages] ([Status], [LockedUntilUtc]);
    END

    IF NOT EXISTS (
        SELECT 1 FROM sys.indexes
        WHERE name = N'UQ_ProcessedMessages_MessageId_ConsumerName'
          AND object_id = OBJECT_ID(N'[dbo].[ProcessedMessages]')
    )
    BEGIN
        CREATE UNIQUE INDEX [UQ_ProcessedMessages_MessageId_ConsumerName] ON [dbo].[ProcessedMessages] ([MessageId], [ConsumerName]);
    END

    INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
    VALUES (N'20261201062740_InitialNotificationDb', N'10.0.12');
END
COMMIT;
GO
