using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Content.Api.Data.Entities;
using Microsoft.EntityFrameworkCore;

namespace GiveAid.IntegrationTests.Batch09;

public sealed partial class ContentTests
{
    private const string Tickets = "/api/content/queries";
    private const string Inbox = Tickets + "/admin/inbox";
    private const string All = Tickets + "/admin/all";

    private async Task<int> Ticket(string status = "Open", Guid? owner = null, string? email = null,
        string? message = null, DateTime? created = null)
    {
        var row = new Query
        {
            Subject = _key, UserId = owner, Email = email ?? "help@example.test", FullName = "Help Desk",
            Status = status, Message = message ?? "Need help", CreatedAt = created ?? DateTime.UtcNow,
            ResolvedAt = status == "Resolved" ? DateTime.UtcNow : null
        };
        Cms.Queries.Add(row);
        await Cms.SaveChangesAsync();
        return row.Id;
    }

    private Task<JsonElement> Search(HttpClient admin, string options) =>
        Data(admin.GetAsync($"{Inbox}?search={_key}&{options}"));

    [Fact]
    public async Task B09_021_UnknownTicketDetailReturnsNotFound()
    {
        await Status(HttpStatusCode.NotFound, (await Admin()).GetAsync(Tickets + "/2147483647"));
    }

    [Fact]
    public async Task B09_022_AccountCannotClaimGuestTicketByMatchingEmail()
    {
        var user = await Account();
        var id = await Ticket(email: user.Email);
        await Status(HttpStatusCode.Forbidden, (await Login(user)).GetAsync($"{Tickets}/{id}"));
    }

    [Fact]
    public async Task B09_023_PersonalInboxUsesOwnerRatherThanEmail()
    {
        var user = await Account();
        var id = await Ticket("Resolved", user.Id);
        await Ticket(owner: (await Account()).Id, email: user.Email);
        var result = await Data((await Login(user)).GetAsync(Tickets + "/my-queries"));
        Assert.Equal(new[] { id }, Ids(result));
    }

    [Fact]
    public async Task B09_024_PhilanthropistCannotSearchGlobalInbox()
    {
        await Status(HttpStatusCode.Forbidden, (await Login(await Account("Philanthropist"))).GetAsync(Inbox + "?status=pending"));
    }

    [Fact]
    public async Task B09_025_UnknownInboxBucketRejected()
    {
        await Status(HttpStatusCode.BadRequest, (await Admin()).GetAsync(Inbox + "?status=unknown"));
    }

    [Fact]
    public async Task B09_026_LegacyListRejectsBucketInsteadOfStatus()
    {
        await Status(HttpStatusCode.BadRequest, (await Admin()).GetAsync(All + "?status=pending"));
    }

    [Fact]
    public async Task B09_027_LegacyListNormalizesStatusCaseAndSpaces()
    {
        var id = await Ticket("InProgress");
        var items = await Data((await Admin()).GetAsync(All + "?status=%20inPROGRESS%20&pageSize=100"));
        Assert.Contains(id, Ids(items));
        Assert.All(items.EnumerateArray(), x => Assert.Equal("InProgress", x.GetProperty("status").GetString()));
    }

    [Fact]
    public async Task B09_028_LegacyListHandlesOffsetBeyondInt32()
    {
        await Ticket();
        using var response = await (await Admin()).GetAsync(All + "?page=30000000&pageSize=100");
        if (response.StatusCode == HttpStatusCode.BadRequest) return;
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var json = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Empty(Ids(json.GetProperty("data")));
    }

    [Fact]
    public async Task B09_029_PendingBucketExcludesClosedAndInProgress()
    {
        var id = await Ticket();
        await Ticket("Resolved");
        await Ticket("InProgress");
        var page = await Search(await Admin(), "status=pending");
        Assert.Equal(new[] { id }, Ids(page.GetProperty("items")));
        Assert.Equal(1, page.GetProperty("totalCount").GetInt32());
    }

    [Fact]
    public async Task B09_030_AnsweredIncludesInProgressAndLegacyAnswered()
    {
        var current = await Ticket("InProgress");
        var legacy = await Ticket("Answered");
        await Ticket();
        var page = await Search(await Admin(), "status=answered");
        Assert.Equal(new[] { current, legacy }, Ids(page.GetProperty("items")).Order().ToArray());
    }

    [Fact]
    public async Task B09_031_ResolvedFilterClampsOversizedPageAndPageSize()
    {
        var id = await Ticket("Resolved");
        await Ticket();
        var page = await Search(await Admin(), "status=resolved&page=2147483647&pageSize=101");
        Assert.Equal(1, page.GetProperty("page").GetInt32());
        Assert.Equal(100, page.GetProperty("pageSize").GetInt32());
        Assert.Equal(new[] { id }, Ids(page.GetProperty("items")));
    }

    [Fact]
    public async Task B09_032_EqualTimestampsHaveStablePageBoundaries()
    {
        var time = DateTime.UtcNow;
        var first = await Ticket(created: time);
        var last = await Ticket(created: time);
        var admin = await Admin();
        Assert.Equal(new[] { last }, Ids((await Search(admin, "page=0&pageSize=0")).GetProperty("items")));
        Assert.Equal(new[] { first }, Ids((await Search(admin, "page=2&pageSize=1")).GetProperty("items")));
    }

    [Fact]
    public async Task B09_033_SearchTreatsPercentAndUnderscoreAsLiteralText()
    {
        var id = await Ticket(message: "details " + _key + "%_");
        await Ticket(message: "details " + _key + "XX");
        var result = await Data((await Admin()).GetAsync($"{Inbox}?search=%20{_key}%25_%20"));
        Assert.Equal(new[] { id }, Ids(result.GetProperty("items")));
    }

    [Fact]
    public async Task B09_034_ReplyToMissingTicketDoesNotCreateOrphan()
    {
        await Status(HttpStatusCode.BadRequest, (await Admin()).PostAsJsonAsync(Tickets + "/2147483647/reply", new { replyMessage = _key }));
        Assert.False(await Cms.QueryReplies.AnyAsync(r => r.ReplyMessage == _key));
    }

    [Fact]
    public async Task B09_035_OwnerCannotSelfResolve()
    {
        var owner = await Account();
        var id = await Ticket(owner: owner.Id);
        await Status(HttpStatusCode.Forbidden, (await Login(owner)).PostAsJsonAsync($"{Tickets}/{id}/reply",
            new { replyMessage = _key, markAsResolved = true }));
        Assert.True(await Cms.Queries.AnyAsync(q => q.Id == id && q.Status == "Open" && !q.Replies.Any()));
    }

    [Fact]
    public async Task B09_036_BlankReplyDoesNotCloseTicket()
    {
        var id = await Ticket();
        await Status(HttpStatusCode.BadRequest, (await Admin()).PostAsJsonAsync($"{Tickets}/{id}/reply",
            new { replyMessage = "   ", markAsResolved = true }));
        Assert.False(await Cms.QueryReplies.AnyAsync(r => r.QueryId == id));
    }

    [Fact]
    public async Task B09_037_FollowUpReplyDoesNotDuplicateHistory()
    {
        var id = await Ticket("InProgress");
        var admin = await Account("Admin");
        await Data((await Login(admin)).PostAsJsonAsync($"{Tickets}/{id}/reply", new { replyMessage = _key }));
        var reply = await Cms.QueryReplies.SingleAsync(r => r.QueryId == id);
        Assert.Equal(admin.Id, reply.ResponderUserId);
        Assert.False(await Cms.QueryStatusHistories.AnyAsync(h => h.QueryId == id));
    }

    [Fact]
    public async Task B09_038_ReopenOpenTicketRejectedWithoutHistory()
    {
        var id = await Ticket();
        await Status(HttpStatusCode.BadRequest, (await Admin()).PutAsJsonAsync($"{Tickets}/{id}/reopen", new { reason = _key }));
        Assert.False(await Cms.QueryStatusHistories.AnyAsync(h => h.QueryId == id));
    }

    [Fact]
    public async Task B09_039_ReopenReasonOverLimitPreservesResolution()
    {
        var id = await Ticket("Resolved");
        await Status(HttpStatusCode.BadRequest, (await Admin()).PutAsJsonAsync($"{Tickets}/{id}/reopen", new { reason = new string('r', 501) }));
        Assert.True(await Cms.Queries.AnyAsync(q => q.Id == id && q.ResolvedAt != null && q.Status == "Resolved"));
    }

    [Fact]
    public async Task B09_040_SecondReopenCannotOverwriteAudit()
    {
        var id = await Ticket("Resolved");
        var admin = await Account("Admin");
        var client = await Login(admin);
        await Data(client.PutAsJsonAsync($"{Tickets}/{id}/reopen", new { reason = _key }));
        await Status(HttpStatusCode.BadRequest, client.PutAsJsonAsync($"{Tickets}/{id}/reopen", new { reason = "duplicate" }));
        var history = await Cms.QueryStatusHistories.SingleAsync(h => h.QueryId == id);
        Assert.Equal(admin.Id, history.ActorUserId);
        Assert.Equal(_key, history.Reason);
    }
}
