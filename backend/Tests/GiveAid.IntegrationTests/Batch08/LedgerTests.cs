using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;

namespace GiveAid.IntegrationTests.Batch08;

public sealed partial class DonationGatewayTests
{
    private static string Receipt(Guid id) => $"{Gifts}/admin/receipts/{id}";
    private static string DonorGifts(Guid id) => $"{Gifts}/admin/donors/{id}/gifts";
    private static Guid GiftId(JsonElement data) => data.GetProperty("id").GetGuid();

    [Fact]
    public Task B08_026_GuestCannotReadPersonalHistory() =>
        Status(HttpStatusCode.Unauthorized, Guest().GetAsync(History));

    [Fact]
    public async Task B08_027_NewMemberHasZeroSummaryEvenOnLaterPage()
    {
        var result = await Envelope(await Login(await Account()), History + "?page=3");
        Assert.Empty(result.GetProperty("data").EnumerateArray());
        var summary = result.GetProperty("summary");
        Assert.Equal(0, summary.GetProperty("totalCount").GetInt32());
        Assert.Equal(0, summary.GetProperty("campaignCount").GetInt32());
        Assert.Equal(0m, summary.GetProperty("totalAmount").GetDecimal());
    }

    [Fact]
    public async Task B08_028_HistorySummaryHandlesLegacyStatusAndOtherOwners()
    {
        var owner = await Account();
        var row = await Seed("COMPLETED");
        await Gift(row, owner.Id, "Completed", 20m);
        await Gift(row, owner.Id, amount: 5m);
        await Gift(await Seed(), owner.Id, "Failed", 80m);
        await Gift(row, Guid.NewGuid(), amount: 30m);
        var result = await Envelope(await Login(owner), History + "?page=4&pageSize=1");
        Assert.Empty(result.GetProperty("data").EnumerateArray());
        var summary = result.GetProperty("summary");
        Assert.Equal(3, summary.GetProperty("totalCount").GetInt32());
        Assert.Equal(2, summary.GetProperty("receiptCount").GetInt32());
        Assert.Equal(25m, summary.GetProperty("totalAmount").GetDecimal());
        Assert.Equal(1, summary.GetProperty("campaignCount").GetInt32());
    }

    [Fact]
    public async Task B08_029_NonPositivePagingDefaultsToFirstHistoryPage()
    {
        var user = await Account();
        var gift = await Gift(await Seed(), user.Id);
        var response = await Data((await Login(user)).GetAsync(History + "?page=-1&pageSize=0"));
        Assert.Equal(gift.Id, GiftId(Assert.Single(response.EnumerateArray())));
    }

    [Fact]
    public async Task B08_030_HistoryLargePageCannotWrapToNegativeOffset()
    {
        var user = await Account();
        await Gift(await Seed(), user.Id);
        using var result = await (await Login(user)).GetAsync(History + "?page=30000000&pageSize=100");
        if (result.StatusCode == HttpStatusCode.BadRequest) return;
        Assert.Equal(HttpStatusCode.OK, result.StatusCode);
        var json = await result.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Empty(json.GetProperty("data").EnumerateArray());
    }

    [Fact]
    public async Task B08_031_PhilanthropistCannotReadAdminLedgerForOwnCampaign()
    {
        var creator = await Account("Philanthropist");
        var row = await Seed(creator: creator.Id);
        await Gift(row);
        await Status(HttpStatusCode.Forbidden, (await Login(creator)).GetAsync($"{Ledger}?causeId={row.Id}"));
    }

    [Fact]
    public async Task B08_032_SuccessFilterIncludesLegacyRowsOnlyForSelectedCampaign()
    {
        var row = await Seed();
        var legacy = await Gift(row, status: "Completed", age: 10);
        var current = await Gift(row);
        await Gift(row, status: "Pending");
        await Gift(await Seed());
        var result = await Data((await Admin()).GetAsync($"{Ledger}?causeId={row.Id}&status=%20successful%20"));
        Assert.Equal(new[] { current.Id, legacy.Id }, result.EnumerateArray().Select(GiftId));
    }

    [Fact]
    public async Task B08_033_FailedFilterExcludesSuccessfulRows()
    {
        var row = await Seed();
        var failed = await Gift(row, status: "Failed");
        await Gift(row);
        var data = await Data((await Admin()).GetAsync($"{Ledger}?causeId={row.Id}&status=Failed"));
        var item = Assert.Single(data.EnumerateArray());
        Assert.Equal(failed.Id, GiftId(item));
        Assert.Equal(JsonValueKind.String, item.GetProperty("failedAt").ValueKind);
    }

    [Fact]
    public async Task B08_034_LedgerBreaksTimestampTiesWithoutRepeatingRows()
    {
        var row = await Seed();
        var first = await Gift(row);
        var second = await Gift(row);
        second.CreatedAt = first.CreatedAt;
        await Store.SaveChangesAsync();
        var admin = await Admin();
        var path = $"{Ledger}?causeId={row.Id}&pageSize=1&page=";
        var a = await Envelope(admin, path + "1");
        var b = await Envelope(admin, path + "2");
        Assert.True(a.GetProperty("hasNextPage").GetBoolean());
        Assert.False(b.GetProperty("hasNextPage").GetBoolean());
        var actual = new[] { a, b }.Select(page => GiftId(Assert.Single(page.GetProperty("data").EnumerateArray())));
        Assert.Equal(new[] { first.Id, second.Id }.Order(), actual.Order());
    }

    [Fact]
    public async Task B08_035_AdminReceiptAllowsLegacyCompletedGiftAndReconstructsCharge()
    {
        var gift = await Gift(await Seed(), status: "Completed");
        gift.ProcessingFee = 2m;
        gift.TotalCharged = 0m;
        await Store.SaveChangesAsync();
        var receipt = await Data((await Admin()).GetAsync(Receipt(gift.Id)));
        Assert.Equal(gift.Id, GiftId(receipt));
        Assert.Equal(27m, receipt.GetProperty("totalCharged").GetDecimal());
    }

    [Fact]
    public async Task B08_036_FailedTransactionHasNoReceipt()
    {
        var gift = await Gift(await Seed(), status: "Failed");
        await Status(HttpStatusCode.NotFound, (await Admin()).GetAsync(Receipt(gift.Id)));
    }

    [Fact]
    public async Task B08_037_DonorCannotAccessAdminReceiptEvenForOwnGift()
    {
        var owner = await Account();
        var gift = await Gift(await Seed(), owner.Id);
        await Status(HttpStatusCode.Forbidden, (await Login(owner)).GetAsync(Receipt(gift.Id)));
    }

    [Fact]
    public async Task B08_038_UnknownTrendTimeZoneReturnsValidationError()
    {
        using var response = await (await Admin()).GetAsync(Gifts + "/admin/trends?timeZone=Unknown%2FTestCity");
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var json = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.False(json.GetProperty("success").GetBoolean());
    }

    [Fact]
    public async Task B08_039_PendingGiftCannotIdentifyADonor()
    {
        var gift = await Gift(await Seed(), status: "Pending");
        await Status(HttpStatusCode.NotFound, (await Admin()).GetAsync(DonorGifts(gift.Id)));
    }

    [Fact]
    public async Task B08_040_DonorGiftPageClampsPageSizeAndRespectsSecondPage()
    {
        var row = await Seed();
        var gift = await Gift(row);
        var admin = await Admin();
        var page = await Data(admin.GetAsync(DonorGifts(gift.Id) + "?page=2&pageSize=101"));
        Assert.Equal(100, page.GetProperty("pageSize").GetInt32());
        Assert.Equal(1, page.GetProperty("totalCount").GetInt32());
        Assert.Empty(page.GetProperty("items").EnumerateArray());
    }
}
