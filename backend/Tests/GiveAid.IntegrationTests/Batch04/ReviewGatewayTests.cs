using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using GiveAid.IntegrationTests.Fixtures;
using Identity.Api.Data.Entities;
using Microsoft.EntityFrameworkCore;

namespace GiveAid.IntegrationTests.Batch04;

[Collection("GiveAidIntegration")]
public class ReviewGatewayTests(GiveAidPlatformFixture platform) : GatewayCase(platform)
{
    private const string Form = "/api/users/philanthropist-request";
    private const string Mine = Form + "/my-status";
    private const string Queue = Form + "s";

    [Fact]
    public async Task FlowAudit_SupersededApplicationCannotGrantMembership()
    {
        var user = await Account();
        var old = await Pending(user);
        var admin = await Admin();
        await Data(Review(admin, old, "reject"));
        await Data((await Login(user)).PostAsJsonAsync(Form, new { bio = "Updated community work" }));
        await Status(HttpStatusCode.Conflict, Review(admin, old, "approve"));
        Assert.False(await InRole(user.Id, "Philanthropist"));
        Assert.Equal(1, await Db.PhilanthropistRequests.CountAsync(r => r.UserId == user.Id && r.Status == "Pending"));
        Assert.Equal(1, await Db.AuditLogs.CountAsync(a => a.TargetUserId == user.Id));
    }

    [Fact]
    public async Task FlowAudit_ParallelSubmissionsLeaveOnePendingApplication()
    {
        var user = await Account();
        var a = await Login(user);
        var b = await Login(user);
        var form = new { bio = "Community support" };
        using var pair = new ResponsePair(await Task.WhenAll(a.PostAsJsonAsync(Form, form), b.PostAsJsonAsync(Form, form)));
        Assert.Equal(new[] { HttpStatusCode.OK, HttpStatusCode.BadRequest }, pair.Items.Select(r => r.StatusCode).Order());
        Assert.Equal(1, await Db.PhilanthropistRequests.CountAsync(r => r.UserId == user.Id));
    }

    private async Task<Guid> Pending(ApplicationUser user)
    {
        var row = new PhilanthropistRequest { UserId = user.Id, Bio = "Community support" };
        Db.PhilanthropistRequests.Add(row);
        await Db.SaveChangesAsync();
        return row.Id;
    }

    private static Task<HttpResponseMessage> Review(HttpClient client, Guid id, string decision, string note = "Reviewed")
        => client.PutAsJsonAsync($"{Queue}/{id}/{decision}", new { adminNotes = note });

    [Fact]
    public Task B04_001_GuestSubmissionRequiresLogin() =>
        Status(HttpStatusCode.Unauthorized, Guest().PostAsJsonAsync(Form, new { bio = "Community support" }));

    [Fact]
    public Task B04_002_GuestCannotReadPersonalStatus() =>
        Status(HttpStatusCode.Unauthorized, Guest().GetAsync(Mine));

    [Fact]
    public async Task B04_003_MemberCannotBrowseReviewQueue()
    {
        var member = await Login(await Account());
        await Status(HttpStatusCode.Forbidden, member.GetAsync(Queue + "?status=Pending"));
    }

    [Fact]
    public async Task B04_004_VerifiedPhilanthropistCannotReviewAnotherApplicant()
    {
        var id = await Pending(await Account());
        var client = await Login(await Account("Philanthropist"));
        await Status(HttpStatusCode.Forbidden, Review(client, id, "reject"));
        Assert.Equal("Pending", (await Db.PhilanthropistRequests.AsNoTracking().SingleAsync(r => r.Id == id)).Status);
    }

    [Fact]
    public async Task B04_005_ApplicantCannotApproveOwnRequest()
    {
        var user = await Account();
        var id = await Pending(user);
        await Status(HttpStatusCode.Forbidden, Review(await Login(user), id, "approve"));
        Assert.False(await InRole(user.Id, "Philanthropist"));
        Assert.False(await Db.AuditLogs.AnyAsync(a => a.TargetUserId == user.Id));
    }

    [Fact]
    public async Task B04_006_BlankBiographyRejectedByApiValidation()
    {
        var user = await Account();
        var client = await Login(user);
        await Status(HttpStatusCode.BadRequest, client.PostAsJsonAsync(Form, new { bio = "   " }));
        Assert.False(await Db.PhilanthropistRequests.AnyAsync(r => r.UserId == user.Id));
    }

    [Fact]
    public async Task B04_007_Utf16BiographyLimitRoundTripsVietnameseText()
    {
        var client = await Login(await Account());
        var bio = new string('Đ', 2000);
        var submitted = await Data(client.PostAsJsonAsync(Form, new { bio }));
        var mine = await Data(client.GetAsync(Mine));
        Assert.Equal(submitted.GetProperty("id").GetGuid(), mine.GetProperty("id").GetGuid());
        Assert.Equal(bio, mine.GetProperty("bio").GetString());
    }

    [Fact]
    public async Task B04_008_OverlongIdentityNumberIsNotSilentlyTruncated()
    {
        var user = await Account();
        var client = await Login(user);
        await Status(HttpStatusCode.BadRequest, client.PostAsJsonAsync(Form,
            new { bio = "Aid", taxIdOrIdentityNumber = new string('0', 101) }));
        Assert.False(await Db.PhilanthropistRequests.AnyAsync(r => r.UserId == user.Id));
    }

    [Fact]
    public async Task B04_009_ApplicantAndReviewStateComeFromSessionAndServer()
    {
        var user = await Account();
        var other = await Account();
        var client = await Login(user);
        await Data(client.PostAsJsonAsync(Form, new { bio = "Aid", userId = other.Id, status = "Approved", adminNotes = "test" }));
        var row = await Db.PhilanthropistRequests.AsNoTracking().SingleAsync(r => r.UserId == user.Id);
        Assert.Equal("Pending", row.Status);
        Assert.Null(row.AdminNotes);
        Assert.False(await Db.PhilanthropistRequests.AnyAsync(r => r.UserId == other.Id));
    }

    [Fact]
    public async Task B04_010_OtherMembersPendingRequestDoesNotPreventSubmission()
    {
        await Pending(await Account());
        var user = await Account();
        var client = await Login(user);
        var result = await Data(client.PostAsJsonAsync(Form, new { bio = "Independent" }));
        Assert.Equal(user.Id, result.GetProperty("userId").GetGuid());
    }

    [Fact]
    public async Task B04_011_AdminQueueFiltersByStatusWithoutDroppingApplicantEmail()
    {
        var admin = await Admin();
        var a = await Account();
        var id = await Pending(a);
        var otherId = await Pending(await Account());
        await Data(Review(admin, id, "reject"));
        var list = (await Data(admin.GetAsync(Queue + "?status=Rejected"))).EnumerateArray().ToList();
        Assert.DoesNotContain(list, r => r.GetProperty("id").GetGuid() == otherId);
        var row = Assert.Single(list, r => r.GetProperty("id").GetGuid() == id);
        Assert.Equal(a.Email, row.GetProperty("userEmail").GetString());
    }

    [Fact]
    public async Task B04_012_InvalidReviewNotesDoNotCommitPartialWrites()
    {
        var user = await Account();
        var id = await Pending(user);
        await Status(HttpStatusCode.BadRequest, Review(await Admin(), id, "approve", new string('x', 1001)));
        Assert.False(await InRole(user.Id, "Philanthropist"));
        Assert.False(await Db.AuditLogs.AnyAsync(a => a.TargetUserId == user.Id));
    }

    [Fact]
    public async Task B04_013_ApprovalSurvivesNewLoginAndPreservesPreviousMembership()
    {
        var user = await Account();
        var id = await Pending(user);
        await Data(Review(await Admin(), id, "approve"));
        var profile = await Data((await Login(user)).GetAsync("/api/auth/profile"));
        var roles = profile.GetProperty("roles").EnumerateArray().Select(r => r.GetString()).ToList();
        Assert.Contains("User", roles);
        Assert.Contains("Philanthropist", roles);
    }

    [Fact]
    public async Task B04_014_ApprovalRevokesBothApplicantSessionsButNotReviewerSession()
    {
        var user = await Account();
        var reviewer = await Account("Admin");
        var admin = await Login(reviewer);
        await Login(user);
        await Login(user);
        Assert.True(await Db.RefreshTokens.CountAsync(r => r.UserId == user.Id) >= 2);
        await Data(Review(admin, await Pending(user), "approve"));
        Assert.False(await Db.RefreshTokens.AnyAsync(r => r.UserId == user.Id));
        Assert.True(await Db.RefreshTokens.AnyAsync(r => r.UserId == reviewer.Id));
    }

    [Fact]
    public async Task B04_015_ReconsiderationRetainsBothReviewerIdentities()
    {
        var user = await Account();
        var id = await Pending(user);
        var first = await Account("Admin");
        var second = await Account("Admin");
        await Data(Review(await Login(first), id, "reject", "Missing details"));
        await Data(Review(await Login(second), id, "approve", "Verified"));
        var audit = await Db.AuditLogs.Where(a => a.TargetUserId == user.Id).ToListAsync();
        Assert.Equal(2, audit.Count);
        Assert.Contains(audit, a => a.ActorId == first.Id && a.Action == "RejectPhilanthropist");
        Assert.Contains(audit, a => a.ActorId == second.Id && a.Action == "ApprovePhilanthropist");
        Assert.Equal(second.Id, (await Db.PhilanthropistRequests.AsNoTracking().SingleAsync(r => r.Id == id)).ReviewedBy);
    }

    [Fact]
    public async Task B04_016_StaleRejectionReturnsConflictAndRetainsOriginalSqlDecision()
    {
        var user = await Account();
        var id = await Pending(user);
        await Data(Review(await Admin(), id, "approve", "First decision"));
        await Status(HttpStatusCode.Conflict, Review(await Admin(), id, "reject", "Late decision"));
        var row = await Db.PhilanthropistRequests.AsNoTracking().SingleAsync(r => r.Id == id);
        Assert.Equal(("Approved", "First decision"), (row.Status, row.AdminNotes));
        Assert.True(await InRole(user.Id, "Philanthropist"));
        Assert.Equal(1, await Db.AuditLogs.CountAsync(a => a.TargetUserId == user.Id));
    }

    [Fact]
    public async Task B04_017_TwoConcurrentApprovalsCommitExactlyOneGrantAndAudit()
    {
        var user = await Account();
        var id = await Pending(user);
        var first = await Admin();
        var second = await Admin();
        using var responses = new ResponsePair(await Task.WhenAll(Review(first, id, "approve"), Review(second, id, "approve")));
        Assert.Equal(1, await Db.AuditLogs.CountAsync(a => a.TargetUserId == user.Id));
        Assert.True(await InRole(user.Id, "Philanthropist"));
        Assert.Single(responses.Items, r => r.StatusCode == HttpStatusCode.OK);
        Assert.Single(responses.Items, r => r.StatusCode is HttpStatusCode.BadRequest or HttpStatusCode.Conflict);
    }

    [Fact]
    public async Task B04_018_ConcurrentApproveAndRejectLeaveConsistentRoleAndAudit()
    {
        var user = await Account();
        var id = await Pending(user);
        var first = await Admin();
        var second = await Admin();
        using var responses = new ResponsePair(await Task.WhenAll(Review(first, id, "approve"), Review(second, id, "reject")));
        var row = await Db.PhilanthropistRequests.AsNoTracking().SingleAsync(r => r.Id == id);
        Assert.Contains(row.Status, new[] { "Approved", "Rejected" });
        Assert.Equal(row.Status == "Approved", await InRole(user.Id, "Philanthropist"));
        var audit = await Db.AuditLogs.Where(a => a.TargetUserId == user.Id).OrderByDescending(a => a.CreatedAt).ToListAsync();
        Assert.Equal(responses.Items.Count(r => r.IsSuccessStatusCode), audit.Count);
        Assert.Contains(audit, a => a.ActorId == row.ReviewedBy && a.Action == (row.Status == "Approved" ? "ApprovePhilanthropist" : "RejectPhilanthropist"));
        Assert.All(responses.Items, r => Assert.True(r.IsSuccessStatusCode || r.StatusCode == HttpStatusCode.Conflict));
    }

    private sealed class ResponsePair(HttpResponseMessage[] items) : IDisposable
    {
        public HttpResponseMessage[] Items => items;
        public void Dispose() { foreach (var response in items) response.Dispose(); }
    }
}
