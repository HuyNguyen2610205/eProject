using Donation.Api.Data;
using Donation.Api.Data.Entities;
using Donation.Api.DTOs.Requests;
using Donation.Api.Services.Implementations;
using Donation.Api.Services.Interfaces;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Moq;

namespace GiveAid.Tests;

public class DonationServiceTests
{
    private static DonationDbContext CreateInMemoryDb()
    {
        var options = new DbContextOptionsBuilder<DonationDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        return new DonationDbContext(options);
    }

    [Fact]
    public async Task ProcessDonationAsync_ValidRequest_SavesDonationAndQueuesNotification()
    {
        await using var db = CreateInMemoryDb();
        db.Causes.Add(new Cause
        {
            Id = 1,
            Name = "Clean Water",
            Slug = "clean-water",
            IsActive = true,
            ApprovalStatus = "Approved"
        });
        await db.SaveChangesAsync();

        var notificationMock = new Mock<INotificationClient>();
        var service = new DonationService(db, notificationMock.Object, NullLogger<DonationService>.Instance);

        var request = new DonateRequest
        {
            CauseId = 1,
            DonorName = "Nguyen Van A",
            DonorEmail = "donor@example.com",
            Amount = 50m,
            CardHolderName = "NGUYEN VAN A",
            CardNumber = "4242424242424242"
        };

        var result = await service.ProcessDonationAsync(request, Guid.NewGuid());

        Assert.True(result.Success);
        Assert.NotNull(result.Data);
        Assert.Equal("Successful", result.Data!.Status);
        Assert.Equal(50m, result.Data.Amount);
        Assert.StartsWith("GD-", result.Data.TransactionCode);
        Assert.Equal(1, await db.Donations.CountAsync());

        notificationMock.Verify(
            n => n.SendDonationThankYouEmailAsync(
                "donor@example.com",
                "Nguyen Van A",
                result.Data.TransactionCode,
                50m,
                "Clean Water"),
            Times.Once);
    }

    [Fact]
    public async Task ProcessDonationAsync_SimulatedCardFailure_SavesFailedAndSkipsEmail()
    {
        await using var db = CreateInMemoryDb();
        db.Causes.Add(new Cause { Id = 2, Name = "Education", Slug = "education", IsActive = true });
        await db.SaveChangesAsync();

        var notificationMock = new Mock<INotificationClient>();
        var service = new DonationService(db, notificationMock.Object, NullLogger<DonationService>.Instance);

        var request = new DonateRequest
        {
            CauseId = 2,
            DonorName = "Test Donor",
            DonorEmail = "fail@example.com",
            Amount = 25m,
            CardHolderName = "TEST DONOR",
            CardNumber = "4242424242420000"
        };

        var result = await service.ProcessDonationAsync(request);

        Assert.False(result.Success);
        var saved = await db.Donations.SingleAsync();
        Assert.Equal("Failed", saved.Status);

        notificationMock.Verify(
            n => n.SendDonationThankYouEmailAsync(
                It.IsAny<string>(), It.IsAny<string>(), It.IsAny<string>(), It.IsAny<decimal>(), It.IsAny<string>()),
            Times.Never);
    }

    [Fact]
    public async Task ProcessDonationAsync_InactiveCause_ReturnsFailure()
    {
        await using var db = CreateInMemoryDb();
        db.Causes.Add(new Cause { Id = 3, Name = "Paused", Slug = "paused", IsActive = false });
        await db.SaveChangesAsync();

        var notificationMock = new Mock<INotificationClient>();
        var service = new DonationService(db, notificationMock.Object, NullLogger<DonationService>.Instance);

        var result = await service.ProcessDonationAsync(new DonateRequest
        {
            CauseId = 3,
            DonorName = "Donor",
            DonorEmail = "a@b.com",
            Amount = 10m,
            CardHolderName = "DONOR",
            CardNumber = "4242424242424242"
        });

        Assert.False(result.Success);
        Assert.Equal(0, await db.Donations.CountAsync());
    }
}
