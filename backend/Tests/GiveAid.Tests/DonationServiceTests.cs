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
    public async Task ProcessDonationAsync_ValidRequest_SavesDonationHashAndQueuesNotification()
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

        string? capturedTrackingToken = null;
        var notificationMock = new Mock<INotificationClient>();
        notificationMock
            .Setup(n => n.SendDonationThankYouEmailAsync(
                It.IsAny<string>(),
                It.IsAny<string>(),
                It.IsAny<string>(),
                It.IsAny<decimal>(), It.IsAny<decimal>(), It.IsAny<decimal>(),
                It.IsAny<string>(),
                It.IsAny<string?>(),
                It.IsAny<Guid?>(),
                It.IsAny<CancellationToken>()))
            .Callback<string, string, string, decimal, decimal, decimal, string, string?, Guid?, CancellationToken>(
                (_, _, _, _, _, _, _, tok, _, _) => capturedTrackingToken = tok)
            .ReturnsAsync(true);
        var service = new DonationService(db, notificationMock.Object, NullLogger<DonationService>.Instance);

        var request = new DonateRequest
        {
            CauseId = 1,
            DonorName = "Nguyen Van A",
            DonorEmail = "donor@example.com",
            Amount = 50m,
            CardHolderName = "NGUYEN VAN A",
            CardNumber = "4242424242424242",
            ExpiryDate = "12/28",
            Cvv = "888"
        };

        var result = await service.ProcessDonationAsync(request, Guid.NewGuid());

        Assert.True(result.Success);
        Assert.NotNull(result.Data);
        Assert.Equal("Successful", result.Data!.Status);
        Assert.Equal(50m, result.Data.Amount);
        Assert.StartsWith("GD-", result.Data.TransactionCode);
        // R-01 / FIX-01: raw TrackingToken property is removed from HTTP DTOs
        Assert.Null(typeof(Donation.Api.DTOs.Responses.DonationReceiptResponse).GetProperty("TrackingToken"));
        var receiptJson = System.Text.Json.JsonSerializer.Serialize(result.Data);
        Assert.DoesNotContain("trackingToken", receiptJson, StringComparison.OrdinalIgnoreCase);
        Assert.False(string.IsNullOrWhiteSpace(capturedTrackingToken));
        Assert.DoesNotContain(capturedTrackingToken, receiptJson);

        var saved = await db.Donations.SingleAsync();
        Assert.NotNull(saved.TrackingTokenHash);
        Assert.Equal(32, saved.TrackingTokenHash!.Length);

        notificationMock.Verify(
            n => n.SendDonationThankYouEmailAsync(
                "donor@example.com",
                "Nguyen Van A",
                result.Data.TransactionCode,
                50m, 0m, 50m,
                "Clean Water",
                capturedTrackingToken,
                saved.Id,
                It.IsAny<CancellationToken>()),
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
            CardNumber = "4242424242420000",
            ExpiryDate = "12/28",
            Cvv = "888"
        };

        var result = await service.ProcessDonationAsync(request);

        Assert.False(result.Success);
        var saved = await db.Donations.SingleAsync();
        Assert.Equal("Failed", saved.Status);

        notificationMock.Verify(
            n => n.SendDonationThankYouEmailAsync(
                It.IsAny<string>(),
                It.IsAny<string>(),
                It.IsAny<string>(),
                It.IsAny<decimal>(), It.IsAny<decimal>(), It.IsAny<decimal>(),
                It.IsAny<string>(),
                It.IsAny<string?>(),
                It.IsAny<Guid?>(),
                It.IsAny<CancellationToken>()),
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
            CardNumber = "4242424242424242",
            ExpiryDate = "12/28",
            Cvv = "888"
        });

        Assert.False(result.Success);
        Assert.Equal(0, await db.Donations.CountAsync());
    }

    [Fact]
    public async Task TrackDonationAsync_EnforcesTokenAndOmitsPii()
    {
        await using var db = CreateInMemoryDb();
        db.Causes.Add(new Cause { Id = 4, Name = "Health Care", Slug = "health-care", IsActive = true });
        await db.SaveChangesAsync();

        string? capturedToken = null;
        string? rotatedToken = null;
        var notificationMock = new Mock<INotificationClient>();
        notificationMock
            .Setup(n => n.SendDonationThankYouEmailAsync(
                It.IsAny<string>(), It.IsAny<string>(), It.IsAny<string>(), It.IsAny<decimal>(), It.IsAny<decimal>(), It.IsAny<decimal>(),
                It.IsAny<string>(), It.IsAny<string?>(), It.IsAny<Guid?>(), It.IsAny<CancellationToken>()))
            .Callback<string, string, string, decimal, decimal, decimal, string, string?, Guid?, CancellationToken>(
                (_, _, _, _, _, _, _, tok, _, _) => capturedToken = tok)
            .ReturnsAsync(true);
        notificationMock
            .Setup(n => n.SendTrackingLinkRotatedEmailAsync(
                It.IsAny<string>(), It.IsAny<string>(), It.IsAny<string>(), It.IsAny<decimal>(), It.IsAny<decimal>(), It.IsAny<decimal>(),
                It.IsAny<string>(), It.IsAny<string>(), It.IsAny<Guid?>(), It.IsAny<CancellationToken>()))
            .Callback<string, string, string, decimal, decimal, decimal, string, string, Guid?, CancellationToken>(
                (_, _, _, _, _, _, _, tok, _, _) => rotatedToken = tok)
            .ReturnsAsync(true);
        var service = new DonationService(db, notificationMock.Object, NullLogger<DonationService>.Instance);
        var ownerId = Guid.NewGuid();

        var created = await service.ProcessDonationAsync(new DonateRequest
        {
            CauseId = 4,
            DonorName = "Secret Donor",
            DonorEmail = "secret@example.com",
            DonorPhone = "0901234567",
            Amount = 120m,
            Notes = "Private note",
            CardHolderName = "SECRET DONOR",
            CardNumber = "4242424242424242",
            ExpiryDate = "12/28",
            Cvv = "888"
        }, ownerId);

        Assert.True(created.Success);
        Assert.Null(typeof(Donation.Api.DTOs.Responses.DonationReceiptResponse).GetProperty("TrackingToken"));
        var code = created.Data!.TransactionCode;
        var token = capturedToken!;

        // 1. Anonymous without token -> rejected
        var missingTokenRes = await service.TrackDonationAsync(code, null);
        Assert.False(missingTokenRes.Success);

        // 2. Anonymous with wrong token -> rejected
        var wrongTokenRes = await service.TrackDonationAsync(code, "wrong-token-value");
        Assert.False(wrongTokenRes.Success);

        // 3. Another authenticated user without token -> rejected
        var otherUserRes = await service.TrackDonationAsync(code, null, Guid.NewGuid(), isAdmin: false);
        Assert.False(otherUserRes.Success);

        // 4. Anonymous with valid token -> succeeds with public fields only
        var validTokenRes = await service.TrackDonationAsync(code, token);
        Assert.True(validTokenRes.Success);
        Assert.NotNull(validTokenRes.Data);
        Assert.Equal(code, validTokenRes.Data!.TransactionCode);
        Assert.Equal("Health Care", validTokenRes.Data.CauseName);
        Assert.Equal(120m, validTokenRes.Data.Amount);

        var publicProps = validTokenRes.Data.GetType().GetProperties().Select(p => p.Name).ToHashSet();
        Assert.DoesNotContain("DonorName", publicProps);
        Assert.DoesNotContain("DonorEmail", publicProps);
        Assert.DoesNotContain("DonorPhone", publicProps);
        Assert.DoesNotContain("UserId", publicProps);
        Assert.DoesNotContain("Notes", publicProps);
        Assert.DoesNotContain("CardLastFour", publicProps);

        // 5. Owner or Admin without token -> allowed
        var ownerRes = await service.TrackDonationAsync(code, null, ownerId, isAdmin: false);
        Assert.True(ownerRes.Success);

        var adminRes = await service.TrackDonationAsync(code, null, Guid.NewGuid(), isAdmin: true);
        Assert.True(adminRes.Success);

        // 6. Rotate token invalidates old token and delivers new token only via email (never in HTTP DTO)
        var rotated = await service.RotateTrackingTokenAsync(code, ownerId);
        Assert.True(rotated.Success);
        Assert.NotNull(rotated.Data);
        Assert.True(rotated.Data!.RequestAccepted);
        Assert.True(rotated.Data.TrackingLinkRequested);
        Assert.Null(typeof(Donation.Api.DTOs.Responses.TrackingTokenRotateResponse).GetProperty("TrackingToken"));
        Assert.False(string.IsNullOrWhiteSpace(rotatedToken));

        var rotatedJson = System.Text.Json.JsonSerializer.Serialize(rotated.Data);
        Assert.DoesNotContain("trackingToken", rotatedJson, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain(rotatedToken!, rotatedJson);

        var oldTokenAfterRotate = await service.TrackDonationAsync(code, token);
        Assert.False(oldTokenAfterRotate.Success);
        var newTokenAfterRotate = await service.TrackDonationAsync(code, rotatedToken!);
        Assert.True(newTokenAfterRotate.Success);
    }
}
