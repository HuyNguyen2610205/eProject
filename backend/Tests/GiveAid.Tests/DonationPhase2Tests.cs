using Donation.Api.Data;
using Donation.Api.Data.Entities;
using Donation.Api.DTOs.Requests;
using Donation.Api.Services.Implementations;
using Donation.Api.Services.Interfaces;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Moq;

namespace GiveAid.Tests;

public class DonationPhase2Tests
{
    private static DonationDbContext CreateInMemoryDb()
    {
        var options = new DbContextOptionsBuilder<DonationDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        return new DonationDbContext(options);
    }

    private static DonateRequest CreateValidRequest(Action<DonateRequest>? configure = null)
    {
        var req = new DonateRequest
        {
            CauseId = 1,
            DonorName = "Nguyen Van Real",
            DonorEmail = "real@example.com",
            Amount = 33.33m,
            CoverProcessingFee = false,
            IsAnonymous = false,
            Frequency = "OneTime",
            PaymentMethod = "MockCard",
            CardHolderName = "NGUYEN VAN REAL",
            CardNumber = "4242424242424242",
            ExpiryDate = "12/29",
            Cvv = "123"
        };
        configure?.Invoke(req);
        return req;
    }

    [Fact]
    public async Task ProcessDonationAsync_LegacyFeeFlag_DoesNotIncreaseTotalCharged()
    {
        await using var db = CreateInMemoryDb();
        db.Causes.Add(new Cause { Id = 1, Name = "Clean Water", Slug = "clean-water", IsActive = true, ApprovalStatus = "Approved" });
        await db.SaveChangesAsync();

        var notifMock = new Mock<INotificationClient>();
        notifMock.Setup(n => n.SendDonationThankYouEmailAsync(
                It.IsAny<string>(), It.IsAny<string>(), It.IsAny<string>(),
                It.IsAny<decimal>(), It.IsAny<decimal>(), It.IsAny<decimal>(), It.IsAny<string>(), It.IsAny<string?>(),
                It.IsAny<Guid?>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(true);

        var donationService = new DonationService(db, notifMock.Object, NullLogger<DonationService>.Instance);
        var causeService = new CauseService(db, NullLogger<CauseService>.Instance);

        var result = await donationService.ProcessDonationAsync(
            CreateValidRequest(r => r.CoverProcessingFee = true),
            Guid.NewGuid(),
            "user:fee");

        Assert.True(result.Success);
        Assert.NotNull(result.Data);
        Assert.Equal(33.33m, result.Data!.Amount);
        Assert.Equal(33.33m, result.Data.DonationAmount);
        Assert.Equal(0m, result.Data.ProcessingFee);
        Assert.Equal(33.33m, result.Data.TotalCharged);
        Assert.NotNull(result.Data.CompletedAt);
        Assert.Null(result.Data.FailedAt);
        var saved = await db.Donations.SingleAsync();
        Assert.Equal(0m, saved.ProcessingFee);
        Assert.Equal(33.33m, saved.TotalCharged);

        var causeRes = await causeService.GetCauseByIdOrSlugAsync("clean-water");
        Assert.True(causeRes.Success);
        Assert.Equal(33.33m, causeRes.Data!.TotalRaised);
    }

    [Fact]
    public async Task ProcessDonationAsync_MonthlyPledge_PersistsSinglePledgeRecord()
    {
        await using var db = CreateInMemoryDb();
        db.Causes.Add(new Cause { Id = 1, Name = "Education", Slug = "education", IsActive = true, ApprovalStatus = "Approved" });
        await db.SaveChangesAsync();

        var notifMock = new Mock<INotificationClient>();
        notifMock.Setup(n => n.SendDonationThankYouEmailAsync(
                It.IsAny<string>(), It.IsAny<string>(), It.IsAny<string>(),
                It.IsAny<decimal>(), It.IsAny<decimal>(), It.IsAny<decimal>(), It.IsAny<string>(), It.IsAny<string?>(),
                It.IsAny<Guid?>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(true);

        var donationService = new DonationService(db, notifMock.Object, NullLogger<DonationService>.Instance);
        var res = await donationService.ProcessDonationAsync(
            CreateValidRequest(r => r.Frequency = "MonthlyPledge"),
            Guid.NewGuid(),
            "user:pledge");

        Assert.True(res.Success);
        Assert.Equal("MonthlyPledge", res.Data!.Frequency);
        Assert.Single(db.Donations);
        Assert.Equal("MonthlyPledge", (await db.Donations.SingleAsync()).Frequency);
    }

    [Fact]
    public async Task ProcessDonationAsync_IsAnonymous_KeepsRealNameInDb_AndMasksPublicTracking()
    {
        await using var db = CreateInMemoryDb();
        db.Causes.Add(new Cause { Id = 1, Name = "Healthcare", Slug = "healthcare", IsActive = true, ApprovalStatus = "Approved" });
        await db.SaveChangesAsync();

        string? capturedToken = null;
        var notifMock = new Mock<INotificationClient>();
        notifMock.Setup(n => n.SendDonationThankYouEmailAsync(
                It.IsAny<string>(), It.IsAny<string>(), It.IsAny<string>(),
                It.IsAny<decimal>(), It.IsAny<decimal>(), It.IsAny<decimal>(), It.IsAny<string>(), It.IsAny<string?>(),
                It.IsAny<Guid?>(), It.IsAny<CancellationToken>()))
            .Callback<string, string, string, decimal, decimal, decimal, string, string?, Guid?, CancellationToken>(
                (_, _, _, _, _, _, _, tok, _, _) => capturedToken = tok)
            .ReturnsAsync(true);

        var ownerId = Guid.NewGuid();
        var donationService = new DonationService(db, notifMock.Object, NullLogger<DonationService>.Instance);

        var res = await donationService.ProcessDonationAsync(
            CreateValidRequest(r => r.IsAnonymous = true),
            ownerId,
            $"user:{ownerId:D}");

        Assert.True(res.Success);
        Assert.True(res.Data!.IsAnonymous);
        var saved = await db.Donations.SingleAsync();
        Assert.Equal("Nguyen Van Real", saved.DonorName);
        Assert.True(saved.IsAnonymous);

        // Public caller with valid tracking token gets masked display name
        var publicTrack = await donationService.TrackDonationAsync(saved.TransactionCode, capturedToken, null, isAdmin: false);
        Assert.True(publicTrack.Success);
        Assert.Equal("Anonymous Supporter", publicTrack.Data!.DonorDisplayName);

        // Owner & Admin still see real name
        var ownerTrack = await donationService.TrackDonationAsync(saved.TransactionCode, null, ownerId, isAdmin: false);
        Assert.Equal("Nguyen Van Real", ownerTrack.Data!.DonorDisplayName);

        var adminTrack = await donationService.TrackDonationAsync(saved.TransactionCode, null, Guid.NewGuid(), isAdmin: true);
        Assert.Equal("Nguyen Van Real", adminTrack.Data!.DonorDisplayName);
    }

    [Fact]
    public async Task ProcessDonationAsync_FailedSimulation_SetsFailedAt_ClearsCompletedAt_AndExcludesTotalRaised()
    {
        await using var db = CreateInMemoryDb();
        db.Causes.Add(new Cause { Id = 1, Name = "Relief", Slug = "relief", IsActive = true, ApprovalStatus = "Approved" });
        await db.SaveChangesAsync();

        var notifMock = new Mock<INotificationClient>();
        var donationService = new DonationService(db, notifMock.Object, NullLogger<DonationService>.Instance);
        var causeService = new CauseService(db, NullLogger<CauseService>.Instance);

        var res = await donationService.ProcessDonationAsync(
            CreateValidRequest(r =>
            {
                r.Amount = 100m;
                r.SimulateFailure = true;
            }),
            Guid.NewGuid(),
            "user:fail");

        Assert.False(res.Success);
        Assert.NotNull(res.Data);
        Assert.Equal("Failed", res.Data!.Status);
        Assert.Null(res.Data.CompletedAt);
        Assert.NotNull(res.Data.FailedAt);

        var saved = await db.Donations.SingleAsync();
        Assert.Equal("Failed", saved.Status);
        Assert.Null(saved.CompletedAt);
        Assert.NotNull(saved.FailedAt);

        var causeRes = await causeService.GetCauseByIdOrSlugAsync("relief");
        Assert.Equal(0m, causeRes.Data!.TotalRaised);
    }

    [Fact]
    public async Task ProcessDonationAsync_RejectsUnsupportedPaymentMethodAndFrequency()
    {
        await using var db = CreateInMemoryDb();
        db.Causes.Add(new Cause { Id = 1, Name = "Relief", Slug = "relief", IsActive = true, ApprovalStatus = "Approved" });
        await db.SaveChangesAsync();

        var notifMock = new Mock<INotificationClient>();
        var donationService = new DonationService(db, notifMock.Object, NullLogger<DonationService>.Instance);

        var badMethod = await donationService.ProcessDonationAsync(
            CreateValidRequest(r => r.PaymentMethod = "PayPal"),
            Guid.NewGuid(),
            "user:badmethod");
        Assert.False(badMethod.Success);

        var badFreq = await donationService.ProcessDonationAsync(
            CreateValidRequest(r => r.Frequency = "WeeklyAuto"),
            Guid.NewGuid(),
            "user:badfreq");
        Assert.False(badFreq.Success);

        Assert.Empty(db.Donations);
    }
}
