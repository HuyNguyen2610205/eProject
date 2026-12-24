using System.Net;
using System.Net.Http.Json;
using Content.Api.Data.Entities;
using Microsoft.EntityFrameworkCore;

namespace GiveAid.IntegrationTests.Batch07;

public sealed partial class ProgrammeTests
{
    private static string Join(int id) => $"{Url}/{id}/register";
    private static string Decide(int id, string action) => $"{Url}/registrations/{id}/{action}";

    [Theory]
    [InlineData("Completed", true, 7)]
    [InlineData("Archived", true, 7)]
    [InlineData("Cancelled", true, 7)]
    [InlineData("Ongoing", false, 7)]
    [InlineData("Ongoing", true, -1)]
    public async Task FlowAudit_ClosedProgrammeCannotApprovePendingVolunteer(string status, bool active, int days)
    {
        var programme = await Seed(status, await Host(active), days);
        var row = await RequestRow(programme.Id);
        var admin = await Admin();
        await Status(HttpStatusCode.BadRequest, admin.PutAsync(Decide(row.Id, "approve"), null));
        Assert.True(await Cms.ProgrammeRegistrations.AnyAsync(r => r.Id == row.Id && r.Status == "Pending" && r.ReviewedAt == null));
        await Data(admin.PutAsJsonAsync(Decide(row.Id, "reject"), new { rejectionReason = "Closed" }));
    }

    [Fact]
    public async Task FlowAudit_ParallelVolunteerDecisionsCommitOnlyOneResult()
    {
        var row = await RequestRow((await Seed(days: 0)).Id);
        var a = await Admin();
        var b = await Admin();
        var results = await Task.WhenAll(a.PutAsync(Decide(row.Id, "approve"), null),
            b.PutAsJsonAsync(Decide(row.Id, "reject"), new { rejectionReason = "Full" }));
        using var approve = results[0];
        using var reject = results[1];
        Assert.Equal(new[] { HttpStatusCode.OK, HttpStatusCode.BadRequest }, results.Select(r => r.StatusCode).Order());
        var saved = await Cms.ProgrammeRegistrations.AsNoTracking().SingleAsync(r => r.Id == row.Id);
        Assert.Equal(approve.IsSuccessStatusCode ? "Approved" : "Rejected", saved.Status);
        Assert.Equal(approve.IsSuccessStatusCode ? null : "Full", saved.RejectionReason);
    }
    private static object Volunteer() => new { fullName = "  Trần An  ", motivation = "  Hỗ trợ trẻ em  " };

    private async Task<ProgrammeRegistration> RequestRow(int programmeId, string status = "Pending", Guid? owner = null)
    {
        var row = new ProgrammeRegistration
        {
            ProgrammeId = programmeId, UserId = owner ?? Guid.NewGuid(), FullName = "Fixture",
            Email = $"{Guid.NewGuid():N}@example.test", Status = status
        };
        Cms.ProgrammeRegistrations.Add(row);
        await Cms.SaveChangesAsync();
        return row;
    }

    [Fact]
    public async Task B07_019_RegistrationClosesWhenHostIsHidden()
    {
        var row = await Seed();
        await Cms.Ngos.Where(n => n.Id == row.NgoId).ExecuteUpdateAsync(s => s.SetProperty(n => n.IsActive, false));
        var client = await Login(await Account());
        await Status(HttpStatusCode.BadRequest, client.PostAsJsonAsync(Join(row.Id), Volunteer()));
        Assert.False(await Cms.ProgrammeRegistrations.AnyAsync(r => r.ProgrammeId == row.Id));
    }

    [Fact]
    public async Task B07_020_ClosingDayAcceptsPhilanthropistAndTrimsForm()
    {
        var row = await Seed("Ongoing", days: 0);
        var user = await Account("Philanthropist");
        await Data((await Login(user)).PostAsJsonAsync(Join(row.Id), Volunteer()));
        var saved = await Cms.ProgrammeRegistrations.SingleAsync(r => r.ProgrammeId == row.Id);
        Assert.Equal(user.Id, saved.UserId);
        Assert.Equal("Trần An", saved.FullName);
        Assert.Equal("Hỗ trợ trẻ em", saved.Motivation);
    }

    [Fact]
    public async Task B07_021_ExpiredOngoingBlocksRegistrationEvenBeforeStatusUpdate()
    {
        var row = await Seed("Ongoing", days: -1);
        await Status(HttpStatusCode.BadRequest, (await Login(await Account())).PostAsJsonAsync(Join(row.Id), Volunteer()));
        Assert.False(await Cms.ProgrammeRegistrations.AnyAsync(r => r.ProgrammeId == row.Id));
    }

    [Fact]
    public async Task B07_022_ArchivedProgrammeCannotAcceptRegistrationFromOldForm()
    {
        var row = await Seed("Archived");
        await Status(HttpStatusCode.BadRequest, (await Login(await Account())).PostAsJsonAsync(Join(row.Id), Volunteer()));
        Assert.False(await Cms.ProgrammeRegistrations.AnyAsync(r => r.ProgrammeId == row.Id));
    }

    [Fact]
    public async Task B07_023_ParallelSubmissionsFromTwoSessionsCreateOneRegistration()
    {
        var path = Join((await Seed()).Id);
        var member = await Account();
        var a = await Login(member);
        var b = await Login(member);
        async Task<HttpStatusCode> Submit(HttpClient client)
        {
            using var response = await client.PostAsJsonAsync(path, Volunteer());
            return response.StatusCode;
        }
        var codes = await Task.WhenAll(Submit(a), Submit(b));
        Assert.Equal(1, await Cms.ProgrammeRegistrations.CountAsync(r => r.UserId == member.Id));
        Assert.Equal(new[] { HttpStatusCode.OK, HttpStatusCode.BadRequest }, codes.Order());
    }

    [Fact]
    public async Task B07_024_InvalidPhoneDoesNotReserveRegistration()
    {
        var row = await Seed();
        var client = await Login(await Account());
        await Status(HttpStatusCode.BadRequest, client.PostAsJsonAsync(Join(row.Id), new { fullName = "An", phone = "no-phone" }));
        await Data(client.PostAsJsonAsync(Join(row.Id), Volunteer()));
        Assert.Equal(1, await Cms.ProgrammeRegistrations.CountAsync(r => r.ProgrammeId == row.Id));
    }

    [Fact]
    public async Task B07_025_MyRegistrationsExcludeOtherApplicantsOnSameProgramme()
    {
        var row = await Seed();
        var user = await Account();
        var mine = await RequestRow(row.Id, owner: user.Id);
        await RequestRow(row.Id);
        var items = await ReadList(await Login(user), Url + "/my-registrations");
        Assert.Equal(mine.Id, Id(Assert.Single(items)));
    }

    [Fact]
    public async Task B07_026_ApplicantCannotReadProgrammeRoster()
    {
        var user = await Account();
        var row = await RequestRow((await Seed()).Id, owner: user.Id);
        await Status(HttpStatusCode.Forbidden, (await Login(user)).GetAsync($"{Url}/{row.ProgrammeId}/registrations"));
    }

    [Fact]
    public async Task B07_027_AdminRosterLimitedToSelectedProgrammeAndSortedByNewest()
    {
        var row = await Seed();
        var old = await RequestRow(row.Id);
        old.RegisteredAt = DateTime.UtcNow.AddDays(-1);
        var recent = await RequestRow(row.Id);
        await RequestRow((await Seed()).Id);
        var items = await ReadList(await Admin(), $"{Url}/{row.Id}/registrations");
        Assert.Equal(new[] { recent.Id, old.Id }, items.Select(Id));
    }

    [Fact]
    public async Task B07_028_ApprovingMissingApplicationReturns404() =>
        await Status(HttpStatusCode.NotFound, (await Admin()).PutAsync(Decide(int.MaxValue, "approve"), null));

    [Fact]
    public async Task B07_029_RejectingMissingApplicationReturns404() =>
        await Status(HttpStatusCode.NotFound, (await Admin()).PutAsJsonAsync(Decide(int.MaxValue, "reject"), new { rejectionReason = "Full" }));

    [Fact]
    public async Task B07_030_ApprovedApplicationCannotBeRejectedLater()
    {
        var row = await RequestRow((await Seed()).Id, "Approved");
        await Status(HttpStatusCode.BadRequest, (await Admin()).PutAsJsonAsync(Decide(row.Id, "reject"), new { rejectionReason = "Closed" }));
        Assert.True(await Cms.ProgrammeRegistrations.AnyAsync(r => r.Id == row.Id && r.Status == "Approved" && r.RejectionReason == null));
    }

    [Fact]
    public async Task B07_031_RejectedApplicationCannotBeApprovedLater()
    {
        var row = await RequestRow((await Seed()).Id, "Rejected");
        await Status(HttpStatusCode.BadRequest, (await Admin()).PutAsync(Decide(row.Id, "approve"), null));
        Assert.True(await Cms.ProgrammeRegistrations.AnyAsync(r => r.Id == row.Id && r.Status == "Rejected"));
    }

    [Fact]
    public async Task B07_032_BlankRejectionReasonStoresNullAndActualReviewer()
    {
        var row = await RequestRow((await Seed()).Id);
        var admin = await Account("Admin");
        await Data((await Login(admin)).PutAsJsonAsync(Decide(row.Id, "reject"), new { rejectionReason = "   " }));
        var saved = await Cms.ProgrammeRegistrations.AsNoTracking().SingleAsync(r => r.Id == row.Id);
        Assert.Equal("Rejected", saved.Status);
        Assert.Equal(admin.Id, saved.ReviewedBy);
        Assert.Null(saved.RejectionReason);
    }
}
