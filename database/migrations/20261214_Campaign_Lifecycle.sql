USE [DonationDb];
GO
SET XACT_ABORT ON;
BEGIN TRY
    BEGIN TRANSACTION;

    IF COL_LENGTH(N'dbo.Causes', N'LifecycleStatus') IS NULL
        ALTER TABLE dbo.Causes ADD LifecycleStatus nvarchar(12) NULL;
    IF COL_LENGTH(N'dbo.Causes', N'IsVisible') IS NULL
        ALTER TABLE dbo.Causes ADD IsVisible bit NULL;

    EXEC sys.sp_executesql N'
        UPDATE dbo.Causes
        SET LifecycleStatus = CASE
            WHEN IsArchived = 1 THEN ''ARCHIVED''
            WHEN COALESCE(ApprovalStatus, '''') <> ''Approved'' THEN ''DRAFT''
            WHEN IsActive = 1 AND CAST(EndDate AS date) < CAST(SYSUTCDATETIME() AS date) THEN ''COMPLETED''
            WHEN IsActive = 1 THEN ''ACTIVE''
            ELSE ''PAUSED'' END,
            IsVisible = CASE WHEN IsActive = 1 AND IsArchived = 0 AND ApprovalStatus = ''Approved'' THEN 1 ELSE 0 END,
            IsActive = CASE WHEN IsArchived = 0 AND IsActive = 1 AND ApprovalStatus = ''Approved''
                AND (EndDate IS NULL OR CAST(EndDate AS date) >= CAST(SYSUTCDATETIME() AS date)) THEN 1 ELSE 0 END
        WHERE LifecycleStatus IS NULL;

        IF OBJECT_ID(N''dbo.CK_Causes_LifecycleStatus'', N''C'') IS NULL
            ALTER TABLE dbo.Causes WITH CHECK ADD CONSTRAINT CK_Causes_LifecycleStatus
            CHECK (LifecycleStatus IN (''DRAFT'', ''ACTIVE'', ''PAUSED'', ''COMPLETED'', ''ARCHIVED''));
    ';

    IF OBJECT_ID(N'dbo.CampaignStatusHistory', N'U') IS NULL
    BEGIN
        -- Deliberately no campaign foreign key. A permitted draft deletion must retain its audit trail.
        CREATE TABLE dbo.CampaignStatusHistory
        (
            Id bigint IDENTITY PRIMARY KEY,
            CampaignId int NOT NULL,
            CampaignName nvarchar(150) NOT NULL,
            PreviousStatus nvarchar(12) NULL,
            NewStatus nvarchar(12) NULL,
            Action nvarchar(24) NOT NULL,
            ActorUserId uniqueidentifier NULL,
            ChangedAt datetime2 NOT NULL
        );
        CREATE INDEX IX_CampaignStatusHistory_CampaignId_ChangedAt
            ON dbo.CampaignStatusHistory(CampaignId, ChangedAt);
        EXEC sys.sp_executesql N'
            INSERT dbo.CampaignStatusHistory(CampaignId, CampaignName, NewStatus, Action, ChangedAt)
            SELECT Id, Name, LifecycleStatus, ''migration'', SYSUTCDATETIME() FROM dbo.Causes;
        ';
    END;

    COMMIT TRANSACTION;
END TRY
BEGIN CATCH
    IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
    THROW;
END CATCH;
GO
