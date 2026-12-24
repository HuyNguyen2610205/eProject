USE [ContentDb];
GO

-- Phase 4 (BW-15): Add QueryStatusHistories table for tracking Query lifecycle transitions
IF OBJECT_ID(N'[dbo].[QueryStatusHistories]', N'U') IS NULL
BEGIN
    CREATE TABLE [dbo].[QueryStatusHistories] (
        [Id] INT IDENTITY(1,1) NOT NULL,
        [QueryId] INT NOT NULL,
        [FromStatus] NVARCHAR(50) NULL,
        [ToStatus] NVARCHAR(50) NOT NULL,
        [ActorUserId] UNIQUEIDENTIFIER NULL,
        [Reason] NVARCHAR(500) NULL,
        [CreatedAt] DATETIME2 NOT NULL CONSTRAINT [DF_QueryStatusHistories_CreatedAt] DEFAULT (GETUTCDATE()),
        CONSTRAINT [PK_QueryStatusHistories] PRIMARY KEY ([Id]),
        CONSTRAINT [FK_QueryStatusHistories_Queries_QueryId]
            FOREIGN KEY ([QueryId]) REFERENCES [dbo].[Queries] ([Id]) ON DELETE CASCADE
    );

    CREATE INDEX [IX_QueryStatusHistories_QueryId_CreatedAt]
        ON [dbo].[QueryStatusHistories] ([QueryId], [CreatedAt]);
END
GO
