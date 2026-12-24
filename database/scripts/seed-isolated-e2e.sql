-- Synthetic data only. Invoker must opt in on a disposable SQL connection.
IF COALESCE(TRY_CAST(SESSION_CONTEXT(N'e2e_disposable') AS int), 0) <> 1
    THROW 51000, 'Refusing seed outside an explicitly disposable E2E connection.', 1;
GO
USE DonationDb;
SET XACT_ABORT ON;
BEGIN TRANSACTION;
IF NOT EXISTS (SELECT 1 FROM Causes WHERE Slug=N'e2e-isolated-ledger')
BEGIN
    INSERT INTO Causes(Name,Slug,IsActive,ApprovalStatus,DisplayOrder,CreatedAt,LifecycleStatus,IsVisible)
    VALUES(N'E2E isolated ledger',N'e2e-isolated-ledger',1,N'Approved',999,SYSUTCDATETIME(),N'ACTIVE',1);
    DECLARE @cause int=SCOPE_IDENTITY(), @i int=1;
    WHILE @i<=227
    BEGIN
        INSERT INTO Donations(Id,TransactionCode,CauseId,DonorName,DonorEmail,Amount,TotalCharged,PaymentMethod,Status,CreatedAt,CompletedAt)
        VALUES(NEWID(),CONCAT(N'E2E-FIXTURE-',@i),@cause,N'E2E fixture donor',N'fixture.e2e@example.com',3,3,N'MockCard',
            CASE WHEN @i<=225 THEN N'Successful' WHEN @i=226 THEN N'Pending' ELSE N'Failed' END,
            DATEADD(hour,1,CAST(CAST(SYSUTCDATETIME() AS date) AS datetime2)),
            CASE WHEN @i<=225 THEN SYSUTCDATETIME() ELSE NULL END);
        SET @i+=1;
    END;
END;
COMMIT;
GO
USE ContentDb;
SET XACT_ABORT ON;
BEGIN TRANSACTION;
IF NOT EXISTS (SELECT 1 FROM Queries WHERE Email=N'fixture.e2e@example.com')
BEGIN
    DECLARE @i int=1;
    WHILE @i<=24
    BEGIN
        INSERT INTO Queries(FullName,Email,Subject,Message,Status,CreatedAt)
        VALUES(N'E2E fixture guest',N'fixture.e2e@example.com',CONCAT(N'E2E isolated request ',@i),
            N'Synthetic Help Desk pagination fixture',N'Open',DATEADD(minute,@i-30,SYSUTCDATETIME()));
        SET @i+=1;
    END;
END;
COMMIT;
