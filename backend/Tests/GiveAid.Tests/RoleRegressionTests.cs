using System.ComponentModel.DataAnnotations;
using Donation.Api.Data;
using Donation.Api.DTOs.Requests;
using Donation.Api.DTOs.Responses;
using Donation.Api.Services.Implementations;
using Donation.Api.Services.Interfaces;
using Identity.Api.DTOs.Requests;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Moq;
namespace GiveAid.Tests;

public class RoleRegressionTests
{
    [Theory]
    [InlineData("1-------", false)]
    [InlineData("1-2-3-4-5", false)]
    [InlineData("+84 908 123 456", true)]
    [InlineData("0908123456", true)]
    [InlineData("", true)]
    [InlineData("1234567890123456", false)]
    public void ProfilePhoneCountsDigits(string phone, bool valid)
    {
        var dto = new UpdateProfileRequest { FullName = "Test member", PhoneNumber = phone };
        Assert.Equal(valid, Validator.TryValidateObject(dto, new ValidationContext(dto), [], true));
    }

    [Fact]
    public async Task CampaignFieldsSurviveCreateUpdateAndEveryRead()
    {
        await using var db = new DonationDbContext(new DbContextOptionsBuilder<DonationDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options);
        var service = new CauseService(db, NullLogger<CauseService>.Instance);
        var owner = Guid.NewGuid();
        var saved = await service.CreateCauseAsync(new CreateCauseRequest {
            Name="Test campaign", Category="Nourishment", ShortDescription="Short summary",
            Description="Separate full story", MetaTitle="Custom title", NotifyEmail=false, NotifyFacebook=true
        }, creatorUserId: owner);
        var id = saved.Data!.Id;
        var updated = await service.UpdateCauseAsync(id, new UpdateCauseRequest { Name="Renamed", Description="Separate full story" });
        var all = await service.GetAllCausesAsync(true);
        var mine = await service.GetMyCausesAsync(owner);
        var detail = await service.GetCauseByIdOrSlugAsync(id.ToString(), true);
        foreach (var row in new[] { saved.Data, updated.Data, all.Data!.Single(), mine.Data!.Single(), detail.Data })
        {
            Assert.NotNull(row);
            Assert.Equal("Nourishment", row.Category);
            Assert.Equal("Short summary", row.ShortDescription);
            Assert.Equal("Separate full story", row.Description);
            Assert.Equal("Custom title", row.MetaTitle);
            Assert.False(row.NotifyEmail);
            Assert.True(row.NotifyFacebook);
        }
    }

    [Theory]
    [InlineData(14, false)]
    [InlineData(15, false)]
    [InlineData(16, true)]
    public async Task LedgerDetectsNextPageFromAnExtraRow(int count, bool hasNext)
    {
        await using var db = new DonationDbContext(new DbContextOptionsBuilder<DonationDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options);
        db.Causes.Add(new() { Id=1, Name="Test", Slug="test" });
        db.Donations.AddRange(Enumerable.Range(0,count).Select(i=>new Donation.Api.Data.Entities.Donation {
            CauseId=1, Status="Failed", TransactionCode="failed-"+i, DonorName="Test", DonorEmail="test@example.com" }));
        await db.SaveChangesAsync();
        var service = new DonationService(db, Mock.Of<INotificationClient>(), NullLogger<DonationService>.Instance);
        var first = Assert.IsType<DonationLedgerResponse>(await service.GetAllDonationsAsync("Failed", pageSize:15));
        Assert.Equal(hasNext, first.HasNextPage);
        Assert.Equal(Math.Min(15,count), first.Data!.Count);
        var next = Assert.IsType<DonationLedgerResponse>(await service.GetAllDonationsAsync("Failed", page:2, pageSize:15));
        Assert.False(next.HasNextPage);
        Assert.Equal(Math.Max(count-15,0),next.Data!.Count);
    }
}
