USE [DonationDb];
GO
CREATE OR ALTER VIEW [dbo].[vw_DonationStatistics] AS
SELECT
    c.[Id] AS CauseId,
    c.[Name] AS CauseName,
    c.[Slug] AS CauseSlug,
    COUNT(d.[Id]) AS TotalDonations,
    COUNT(CASE WHEN d.[Status] IN (N'Successful', N'Completed') THEN 1 END) AS SuccessfulDonations,
    ISNULL(SUM(CASE WHEN d.[Status] IN (N'Successful', N'Completed') THEN d.[Amount] ELSE 0 END), 0) AS TotalAmountRaised,
    MIN(CASE WHEN d.[Status] IN (N'Successful', N'Completed') THEN d.[Amount] END) AS MinDonationAmount,
    MAX(CASE WHEN d.[Status] IN (N'Successful', N'Completed') THEN d.[Amount] END) AS MaxDonationAmount
FROM [dbo].[Causes] c
LEFT JOIN [dbo].[Donations] d ON c.[Id] = d.[CauseId]
GROUP BY c.[Id], c.[Name], c.[Slug];
GO
