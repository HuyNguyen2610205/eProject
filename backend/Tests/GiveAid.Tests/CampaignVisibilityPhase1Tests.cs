using Donation.Api.Data;
using Donation.Api.Data.Entities;
using Donation.Api.DTOs.Requests;
using Donation.Api.Services.Implementations;
using Donation.Api.Services.Interfaces;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Moq;

namespace GiveAid.Tests;

public class CampaignVisibilityPhase1Tests
{
    private static DonationDbContext CreateInMemoryDb()
    {
        var options = new DbContextOptionsBuilder<DonationDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        return new DonationDbContext(options);
    }

    [Fact]
    public async Task GetAllCausesAsync_Public_ReturnsOnlyApprovedAndActiveCauses()
    {
        await using var db = CreateInMemoryDb();
        db.Causes.AddRange(
            new Cause { Id = 1, Name = "Public Ok", Slug = "public-ok", IsActive = true, ApprovalStatus = "Approved" },
            new Cause { Id = 2, Name = "Pending", Slug = "pending", IsActive = false, ApprovalStatus = "PendingApproval" },
            new Cause { Id = 3, Name = "Pending Buggy Active", Slug = "pending-active", IsActive = true, ApprovalStatus = "PendingApproval" },
            new Cause { Id = 4, Name = "Rejected", Slug = "rejected", IsActive = false, ApprovalStatus = "Rejected" },
            new Cause { Id = 5, Name = "Hidden Approved", Slug = "hidden", IsActive = false, ApprovalStatus = "Approved" }
        );
        await db.SaveChangesAsync();

        var service = new CauseService(db, NullLogger<CauseService>.Instance);

        var publicRes = await service.GetAllCausesAsync(includeInactive: false);
        Assert.True(publicRes.Success);
        Assert.Single(publicRes.Data!);
        Assert.Equal("public-ok", publicRes.Data![0].Slug);

        var adminRes = await service.GetAllCausesAsync(includeInactive: true);
        Assert.True(adminRes.Success);
        Assert.Equal(5, adminRes.Data!.Count);
    }

    [Fact]
    public async Task GetCauseByIdOrSlugAsync_Public_HidesNonPublic_AdminSeesAll()
    {
        await using var db = CreateInMemoryDb();
        db.Causes.AddRange(
            new Cause { Id = 10, Name = "Public", Slug = "public-cause", IsActive = true, ApprovalStatus = "Approved" },
            new Cause { Id = 11, Name = "Pending", Slug = "pending-cause", IsActive = false, ApprovalStatus = "PendingApproval" },
            new Cause { Id = 12, Name = "Inactive", Slug = "inactive-cause", IsActive = false, ApprovalStatus = "Approved" },
            new Cause { Id = 13, Name = "Rejected", Slug = "rejected-cause", IsActive = false, ApprovalStatus = "Rejected" }
        );
        await db.SaveChangesAsync();

        var service = new CauseService(db, NullLogger<CauseService>.Instance);

        Assert.True((await service.GetCauseByIdOrSlugAsync("public-cause")).Success);
        Assert.False((await service.GetCauseByIdOrSlugAsync("11")).Success);
        Assert.False((await service.GetCauseByIdOrSlugAsync("pending-cause")).Success);
        Assert.False((await service.GetCauseByIdOrSlugAsync("inactive-cause")).Success);
        Assert.False((await service.GetCauseByIdOrSlugAsync("rejected-cause")).Success);

        Assert.True((await service.GetCauseByIdOrSlugAsync("pending-cause", includeUnpublished: true)).Success);
        Assert.True((await service.GetCauseByIdOrSlugAsync("inactive-cause", includeUnpublished: true)).Success);
    }

    [Fact]
    public async Task ToggleAndUpdate_CannotActivateUnapprovedCampaign()
    {
        await using var db = CreateInMemoryDb();
        db.Causes.AddRange(
            new Cause { Id = 20, Name = "Pending", Slug = "pending-20", IsActive = false, ApprovalStatus = "PendingApproval" },
            new Cause { Id = 21, Name = "Rejected", Slug = "rejected-21", IsActive = false, ApprovalStatus = "Rejected" }
        );
        await db.SaveChangesAsync();

        var service = new CauseService(db, NullLogger<CauseService>.Instance);

        var togglePending = await service.ToggleCauseStatusAsync(20);
        Assert.False(togglePending.Success);

        var toggleRejected = await service.ToggleCauseStatusAsync(21);
        Assert.False(toggleRejected.Success);

        var updatePending = await service.UpdateCauseAsync(20, new UpdateCauseRequest
        {
            Name = "Pending Edited",
            Slug = "pending-20",
            IsActive = true
        });
        Assert.False(updatePending.Success);
        Assert.False((await db.Causes.FindAsync(20))!.IsActive);
    }

    [Fact]
    public async Task ApproveAndReject_EnforcePendingApprovalTransition()
    {
        await using var db = CreateInMemoryDb();
        db.Causes.AddRange(
            new Cause { Id = 30, Name = "Pending A", Slug = "pending-a", IsActive = false, ApprovalStatus = "PendingApproval" },
            new Cause { Id = 31, Name = "Pending B", Slug = "pending-b", IsActive = false, ApprovalStatus = "PendingApproval" }
        );
        await db.SaveChangesAsync();

        var service = new CauseService(db, NullLogger<CauseService>.Instance);

        var approveOk = await service.ApproveCampaignAsync(30);
        Assert.True(approveOk.Success);
        var c30 = await db.Causes.FindAsync(30);
        Assert.Equal("Approved", c30!.ApprovalStatus);
        Assert.True(c30.IsActive);

        // Không thể approve lại hoặc reject campaign đã Approved
        Assert.False((await service.ApproveCampaignAsync(30)).Success);
        Assert.False((await service.RejectCampaignAsync(30)).Success);

        var rejectOk = await service.RejectCampaignAsync(31);
        Assert.True(rejectOk.Success);
        var c31 = await db.Causes.FindAsync(31);
        Assert.Equal("Rejected", c31!.ApprovalStatus);
        Assert.False(c31.IsActive);

        // Không thể approve campaign đã Rejected
        Assert.False((await service.ApproveCampaignAsync(31)).Success);
    }

    [Fact]
    public async Task ProcessDonationAsync_RejectsPendingOrInactiveCampaign()
    {
        await using var db = CreateInMemoryDb();
        db.Causes.AddRange(
            new Cause { Id = 40, Name = "Pending Active Bug", Slug = "pending-bug", IsActive = true, ApprovalStatus = "PendingApproval" },
            new Cause { Id = 41, Name = "Inactive Approved", Slug = "inactive-ok", IsActive = false, ApprovalStatus = "Approved" }
        );
        await db.SaveChangesAsync();

        var notificationMock = new Mock<INotificationClient>();
        var donationService = new DonationService(db, notificationMock.Object, NullLogger<DonationService>.Instance);

        foreach (var causeId in new[] { 40, 41 })
        {
            var res = await donationService.ProcessDonationAsync(new DonateRequest
            {
                CauseId = causeId,
                DonorName = "Test User",
                DonorEmail = "test@example.com",
                Amount = 25m,
                CardHolderName = "TEST USER",
                CardNumber = "4242424242424242",
                ExpiryDate = "12/29",
                Cvv = "123"
            }, Guid.NewGuid(), "user:test");

            Assert.False(res.Success);
        }

        Assert.Empty(db.Donations);
    }
}
