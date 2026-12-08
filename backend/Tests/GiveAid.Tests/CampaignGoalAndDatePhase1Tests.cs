using Donation.Api.Data;
using Donation.Api.Data.Entities;
using Donation.Api.DTOs.Requests;
using Donation.Api.Services.Implementations;
using Donation.Api.Services.Interfaces;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging.Abstractions;
using Moq;

namespace GiveAid.Tests;

public class CampaignGoalAndDatePhase1Tests
{
    private static DonationDbContext CreateDb() =>
        new(new DbContextOptionsBuilder<DonationDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options);

    [Fact]
    public async Task CreateAndUpdateCause_PersistsFundingGoalAndDates_AndRejectsInvalidRanges()
    {
        await using var db = CreateDb();
        var service = new CauseService(db, NullLogger<CauseService>.Instance);

        var invalidGoal = await service.CreateCauseAsync(new CreateCauseRequest
        {
            Name = "Invalid Goal",
            FundingGoal = 0
        });
        Assert.False(invalidGoal.Success);

        var invalidDates = await service.CreateCauseAsync(new CreateCauseRequest
        {
            Name = "Invalid Dates",
            FundingGoal = 25000m,
            StartDate = DateTime.UtcNow.AddDays(10),
            EndDate = DateTime.UtcNow.AddDays(5)
        });
        Assert.False(invalidDates.Success);

        var start = DateTime.UtcNow.Date;
        var end = DateTime.UtcNow.Date.AddDays(30);
        var created = await service.CreateCauseAsync(new CreateCauseRequest
        {
            Name = "Solar Borehole",
            FundingGoal = 75000m,
            StartDate = start,
            EndDate = end,
            IsActive = true
        });

        Assert.True(created.Success);
        Assert.Equal(75000m, created.Data!.FundingGoal);
        Assert.Equal(start, created.Data.StartDate);
        Assert.Equal(end, created.Data.EndDate);
        Assert.False(created.Data.IsArchived);

        var updated = await service.UpdateCauseAsync(created.Data.Id, new UpdateCauseRequest
        {
            Name = "Solar Borehole Updated",
            FundingGoal = 90000m,
            StartDate = start,
            EndDate = end.AddDays(15),
            IsActive = true
        });
        Assert.True(updated.Success);
        Assert.Equal(90000m, updated.Data!.FundingGoal);
    }

    [Fact]
    public async Task PublicListAndDonate_HideArchived_AndBlockBeforeStartOrAfterEnd()
    {
        await using var db = CreateDb();
        db.Causes.AddRange(
            new Cause
            {
                Id = 1,
                Name = "Not Started",
                Slug = "not-started",
                IsActive = true,
                IsArchived = false,
                ApprovalStatus = "Approved",
                FundingGoal = 10000m,
                StartDate = DateTime.UtcNow.Date.AddDays(3),
                EndDate = DateTime.UtcNow.Date.AddDays(30)
            },
            new Cause
            {
                Id = 2,
                Name = "Expired",
                Slug = "expired",
                IsActive = true,
                IsArchived = false,
                ApprovalStatus = "Approved",
                FundingGoal = 10000m,
                StartDate = DateTime.UtcNow.Date.AddDays(-20),
                EndDate = DateTime.UtcNow.Date.AddDays(-2)
            },
            new Cause
            {
                Id = 3,
                Name = "Archived",
                Slug = "archived",
                IsActive = true,
                IsArchived = true,
                ApprovalStatus = "Approved",
                FundingGoal = 10000m
            });
        await db.SaveChangesAsync();

        var causeService = new CauseService(db, NullLogger<CauseService>.Instance);
        var pubList = await causeService.GetAllCausesAsync(includeInactive: false);
        Assert.True(pubList.Success);
        Assert.DoesNotContain(pubList.Data!, c => c.Id == 3);

        var donationService = new DonationService(
            db,
            Mock.Of<INotificationClient>(),
            NullLogger<DonationService>.Instance);

        var makeReq = (int causeId) => new DonateRequest
        {
            CauseId = causeId,
            DonorName = "Tester",
            DonorEmail = "tester@example.com",
            Amount = 25m,
            CardHolderName = "TESTER",
            CardNumber = "4242424242424242",
            ExpiryDate = "12/29",
            Cvv = "888"
        };

        var beforeStart = await donationService.ProcessDonationAsync(makeReq(1), Guid.NewGuid(), "user:1");
        Assert.False(beforeStart.Success);

        var expired = await donationService.ProcessDonationAsync(makeReq(2), Guid.NewGuid(), "user:1");
        Assert.False(expired.Success);

        var archived = await donationService.ProcessDonationAsync(makeReq(3), Guid.NewGuid(), "user:1");
        Assert.False(archived.Success);
    }
}
