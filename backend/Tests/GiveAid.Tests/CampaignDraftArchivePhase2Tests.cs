using Donation.Api.Data;
using Donation.Api.Data.Entities;
using Donation.Api.DTOs.Requests;
using Donation.Api.Services.Implementations;
using Donation.Api.Services.Interfaces;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Moq;

namespace GiveAid.Tests;

public class CampaignDraftArchivePhase2Tests
{
    private static DonationDbContext CreateInMemoryDb()
    {
        var options = new DbContextOptionsBuilder<DonationDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        return new DonationDbContext(options);
    }

    [Fact]
    public async Task CreateCauseAsync_SaveAsDraft_SetsDraftAndInactive_HiddenFromPublic()
    {
        await using var db = CreateInMemoryDb();
        var service = new CauseService(db, NullLogger<CauseService>.Instance);

        var created = await service.CreateCauseAsync(new CreateCauseRequest
        {
            Name = "Draft Clean Water",
            Slug = "draft-clean-water",
            Description = "Draft description",
            FundingGoal = 15000m,
            SaveAsDraft = true,
            IsActive = true
        });

        Assert.True(created.Success);
        Assert.NotNull(created.Data);
        Assert.Equal("Draft", created.Data!.ApprovalStatus);
        Assert.False(created.Data.IsActive);

        var publicList = await service.GetAllCausesAsync(includeInactive: false);
        Assert.True(publicList.Success);
        Assert.Empty(publicList.Data!);

        var publicDetail = await service.GetCauseByIdOrSlugAsync("draft-clean-water");
        Assert.False(publicDetail.Success);

        var adminDetail = await service.GetCauseByIdOrSlugAsync("draft-clean-water", includeUnpublished: true);
        Assert.True(adminDetail.Success);
    }

    [Fact]
    public async Task UpdateCauseAsync_PublishFromDraft_TransitionsToApprovedAndActive()
    {
        await using var db = CreateInMemoryDb();
        db.Causes.Add(new Cause
        {
            Id = 100,
            Name = "Draft Campaign",
            Slug = "draft-campaign-100",
            ApprovalStatus = "Draft",
            IsActive = false,
            FundingGoal = 10000m
        });
        await db.SaveChangesAsync();

        var service = new CauseService(db, NullLogger<CauseService>.Instance);

        var published = await service.UpdateCauseAsync(100, new UpdateCauseRequest
        {
            Name = "Published Campaign",
            Slug = "draft-campaign-100",
            FundingGoal = 25000m,
            SaveAsDraft = false,
            IsActive = true
        }, allowPublishFromDraft: true);

        Assert.True(published.Success);
        Assert.Equal("Approved", published.Data!.ApprovalStatus);
        Assert.True(published.Data.IsActive);
        Assert.Equal(25000m, published.Data.FundingGoal);
    }

    [Fact]
    public async Task ArchiveCampaignAsync_ArchivesPreservesDonationsAndBlocksEditsAndDonations()
    {
        await using var db = CreateInMemoryDb();
        db.Causes.Add(new Cause
        {
            Id = 200,
            Name = "Active Campaign",
            Slug = "active-campaign-200",
            ApprovalStatus = "Approved",
            IsActive = true,
            FundingGoal = 5000m
        });
        db.Donations.Add(new Donation.Api.Data.Entities.Donation
        {
            Id = Guid.NewGuid(),
            CauseId = 200,
            UserId = Guid.NewGuid(),
            DonorName = "Existing Donor",
            DonorEmail = "donor@example.com",
            Amount = 50m,
            TotalCharged = 50m,
            TransactionCode = "TXN-ARCHIVE-1"
        });
        await db.SaveChangesAsync();

        var causeService = new CauseService(db, NullLogger<CauseService>.Instance);
        var archived = await causeService.ArchiveCampaignAsync(200);

        Assert.True(archived.Success);
        Assert.True(archived.Data);
        var archivedEntity = await db.Causes.FindAsync(200);
        Assert.NotNull(archivedEntity);
        Assert.True(archivedEntity!.IsArchived);
        Assert.False(archivedEntity.IsActive);

        // Hidden from public list & detail
        var publicList = await causeService.GetAllCausesAsync(includeInactive: false);
        Assert.Empty(publicList.Data!);
        Assert.False((await causeService.GetCauseByIdOrSlugAsync("active-campaign-200")).Success);

        // Existing donation row is preserved
        Assert.Single(db.Donations);

        // Further edits are blocked
        var editArchived = await causeService.UpdateCauseAsync(200, new UpdateCauseRequest
        {
            Name = "Should Fail",
            Slug = "active-campaign-200",
            IsActive = true
        }, allowPublishFromDraft: true);
        Assert.False(editArchived.Success);

        // Further donations are rejected
        var notificationMock = new Mock<INotificationClient>();
        var donationService = new DonationService(db, notificationMock.Object, NullLogger<DonationService>.Instance);
        var donateRes = await donationService.ProcessDonationAsync(new DonateRequest
        {
            CauseId = 200,
            DonorName = "New Donor",
            DonorEmail = "new@example.com",
            Amount = 20m,
            CardHolderName = "NEW DONOR",
            CardNumber = "4242424242424242",
            ExpiryDate = "12/29",
            Cvv = "123"
        }, Guid.NewGuid(), "user:new");
        Assert.False(donateRes.Success);
        Assert.Single(db.Donations);
    }

    [Fact]
    public async Task GetMyCausesAndSubmitForApproval_EnforcesOwnershipAndDraftStatus()
    {
        await using var db = CreateInMemoryDb();
        var ownerId = Guid.NewGuid();
        var otherId = Guid.NewGuid();

        db.Causes.AddRange(
            new Cause { Id = 301, Name = "Owner Draft", Slug = "owner-draft", CreatorUserId = ownerId, ApprovalStatus = "Draft", IsActive = false },
            new Cause { Id = 302, Name = "Owner Approved", Slug = "owner-approved", CreatorUserId = ownerId, ApprovalStatus = "Approved", IsActive = true },
            new Cause { Id = 303, Name = "Other Draft", Slug = "other-draft", CreatorUserId = otherId, ApprovalStatus = "Draft", IsActive = false }
        );
        await db.SaveChangesAsync();

        var service = new CauseService(db, NullLogger<CauseService>.Instance);

        var myList = await service.GetMyCausesAsync(ownerId);
        Assert.True(myList.Success);
        Assert.Equal(2, myList.Data!.Count);
        Assert.All(myList.Data, c => Assert.Equal(ownerId, c.CreatorUserId));

        // Non-owner cannot submit
        var otherSubmit = await service.SubmitForApprovalAsync(301, otherId);
        Assert.False(otherSubmit.Success);

        // Owner submits Draft -> PendingApproval
        var ownerSubmit = await service.SubmitForApprovalAsync(301, ownerId);
        Assert.True(ownerSubmit.Success);
        Assert.True(ownerSubmit.Data);
        var submittedEntity = await db.Causes.FindAsync(301);
        Assert.NotNull(submittedEntity);
        Assert.Equal("PendingApproval", submittedEntity!.ApprovalStatus);
        Assert.False(submittedEntity.IsActive);

        // Already Approved cannot be submitted
        var approvedSubmit = await service.SubmitForApprovalAsync(302, ownerId);
        Assert.False(approvedSubmit.Success);
    }
}
