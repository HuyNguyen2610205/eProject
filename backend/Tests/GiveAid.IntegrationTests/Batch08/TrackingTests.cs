using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;

namespace GiveAid.IntegrationTests.Batch08;

public sealed partial class DonationGatewayTests
{
    private static string Track(string code) => $"{Gifts}/track/{code}";
    private static string Rotate(string code) => Track(code) + "/rotate-token";

    [Fact]
    public async Task B08_041_OwnerCanTrackAnonymousGiftWithLowercaseCode()
    {
        var user = await Account();
        var gift = await Gift(await Seed(), user.Id, anonymous: true);
        var result = await Data((await Login(user)).GetAsync(Track(gift.TransactionCode.ToLowerInvariant())));
        Assert.Equal(gift.DonorName, result.GetProperty("donorDisplayName").GetString());
        Assert.Equal(gift.TransactionCode, result.GetProperty("transactionCode").GetString());
    }

    [Fact]
    public async Task B08_042_AdminCanTrackUnlinkedLegacyGift()
    {
        var gift = await Gift(await Seed("ARCHIVED"));
        gift.TotalCharged = 0;
        gift.ProcessingFee = 1.5m;
        await Store.SaveChangesAsync();
        var result = await Data((await Admin()).GetAsync(Track(gift.TransactionCode)));
        Assert.Equal(26.5m, result.GetProperty("totalCharged").GetDecimal());
        Assert.Equal(gift.DonorName, result.GetProperty("donorDisplayName").GetString());
    }

    [Fact]
    public async Task B08_043_OtherMemberCannotViewUnsharedReceipt()
    {
        var gift = await Gift(await Seed(), Guid.NewGuid());
        await Status(HttpStatusCode.NotFound, (await Login(await Account())).GetAsync(Track(gift.TransactionCode)));
    }

    [Fact]
    public async Task B08_044_GuestCannotRequestReplacementLink()
    {
        var gift = await Gift(await Seed());
        await Status(HttpStatusCode.Unauthorized, Guest().PostAsync(Rotate(gift.TransactionCode), null));
    }

    [Fact]
    public async Task B08_045_CampaignCreatorCannotRotateSomeoneElsesLink()
    {
        var creator = await Account("Philanthropist");
        var gift = await Gift(await Seed(creator: creator.Id), Guid.NewGuid());
        await Status(HttpStatusCode.Forbidden, (await Login(creator)).PostAsync(Rotate(gift.TransactionCode), null));
        Assert.True(await Store.Donations.AnyAsync(d => d.Id == gift.Id && d.TrackingTokenHash == null));
    }

    [Fact]
    public async Task B08_046_MissingTransactionRotationReturns404() =>
        await Status(HttpStatusCode.NotFound, (await Admin()).PostAsync(Rotate(_key), null));

    [Fact]
    public async Task B08_047_AdminCanIssueFirstTrackingLinkForLegacyGift()
    {
        var gift = await Gift(await Seed());
        var result = await Data((await Admin()).PostAsync(Rotate(gift.TransactionCode), null));
        Assert.True(result.GetProperty("requestAccepted").GetBoolean());
        Assert.False(result.TryGetProperty("trackingToken", out _));
        Assert.True(await Store.Donations.AnyAsync(d => d.Id == gift.Id && d.TrackingTokenHash != null));
    }

    private async Task<HttpResponseMessage> Checkout(HttpClient client, int campaignId, string header, decimal amount = 15m)
    {
        using var request = new HttpRequestMessage(HttpMethod.Post, Gifts)
        {
            Content = JsonContent.Create(new
            {
                campaignId, donorEmail = _key + "@example.test", donorName = "Fixture Member", amount,
                paymentMethod = "MockCard", cardHolderName = "FIXTURE MEMBER", cardNumber = "4242424242424242",
                expiryDate = DateTime.UtcNow.AddYears(2).ToString("MM'/'yy"), cvv = "123"
            })
        };
        request.Headers.Add("Idempotency-Key", header);
        return await client.SendAsync(request);
    }

    [Fact]
    public async Task B08_048_HeaderBasedRetryResolvesToOriginalGift()
    {
        var row = await Seed();
        var client = await Login(await Account());
        var first = await Data(Checkout(client, row.Id, _key));
        var retry = await Data(Checkout(client, row.Id, _key));
        Assert.Equal(first.GetProperty("transactionCode").GetString(), retry.GetProperty("transactionCode").GetString());
        var saved = await Store.Donations.SingleAsync(d => d.CauseId == row.Id);
        Assert.Equal(_key, saved.IdempotencyKey);
    }

    [Fact]
    public async Task B08_049_ReusingHeaderForDifferentCampaignCannotRedirectGift()
    {
        var original = await Seed();
        var other = await Seed();
        var client = await Login(await Account());
        await Data(Checkout(client, original.Id, _key));
        await Status(HttpStatusCode.Conflict, Checkout(client, other.Id, _key));
        Assert.False(await Store.Donations.AnyAsync(d => d.CauseId == other.Id));
    }

    [Fact]
    public async Task B08_050_HeaderKeyOverStorageLimitRejectedBeforePayment()
    {
        var row = await Seed();
        var client = await Login(await Account());
        using var response = await Checkout(client, row.Id, new string('x', 101));
        var saved = await Store.Donations.AnyAsync(d => d.CauseId == row.Id);
        Assert.True(response.StatusCode == HttpStatusCode.BadRequest && !saved,
            $"HTTP {(int)response.StatusCode}, saved={saved}");
    }
}
