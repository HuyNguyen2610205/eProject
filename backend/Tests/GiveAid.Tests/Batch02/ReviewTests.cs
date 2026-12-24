using System.Net;
using System.Security.Claims;
using GiveAid.Shared;
using Identity.Api.Controllers;
using Identity.Api.Data.Entities;
using Identity.Api.DTOs.Requests;
using Identity.Api.DTOs.Responses;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Moq;

namespace GiveAid.Tests.Batch02;

public class ReviewTests : IdentityFixture
{
    private static CreatePhilanthropistRequestDto Form() => new()
    {
        Bio = "  Local aid  ", OrganizationName = "  Giving Club  ",
        WebsiteOrSocialUrl = " https://example.test/ ", TaxIdOrIdentityNumber = "  00123 "
    };

    private PhilanthropistRequestsController As(ApplicationUser actor, string idType = ClaimTypes.NameIdentifier,
        UserManager<ApplicationUser>? manager = null)
    {
        var context = new DefaultHttpContext();
        context.Connection.RemoteIpAddress = IPAddress.Loopback;
        context.User = new ClaimsPrincipal(new ClaimsIdentity(new[]
        {
            new Claim(idType, actor.Id.ToString()), new Claim(ClaimTypes.Email, actor.Email!)
        }, "Test"));
        return new PhilanthropistRequestsController(Db, manager ?? Users, Roles,
            NullLogger<PhilanthropistRequestsController>.Instance)
        {
            ControllerContext = new ControllerContext { HttpContext = context }
        };
    }

    private async Task<PhilanthropistRequest> Request(Guid owner, string status = "Pending", int day = 1)
    {
        var request = new PhilanthropistRequest
        {
            UserId = owner, Status = status, Bio = "Aid",
            CreatedAt = new DateTime(2026, 1, day, 0, 0, 0, DateTimeKind.Utc)
        };
        Db.PhilanthropistRequests.Add(request);
        await Db.SaveChangesAsync();
        return request;
    }

    private static T? Payload<T>(IActionResult result)
    {
        var envelope = Assert.IsType<ApiResponse<T>>(Assert.IsType<OkObjectResult>(result).Value);
        Assert.True(envelope.Success);
        return envelope.Data;
    }

    [Fact]
    public async Task B02_025_SubmissionRequiresAnIdentifiableAccount()
    {
        var api = As(await Member("one"), "unrelated");
        Assert.IsType<UnauthorizedObjectResult>(await api.SubmitPhilanthropistRequest(Form()));
        Assert.Empty(await Db.PhilanthropistRequests.ToListAsync());
    }

    [Fact]
    public async Task B02_026_DeletedAccountCannotSubmitWithOldClaims()
    {
        var user = await Member("one");
        var api = As(user);
        Assert.True((await Users.DeleteAsync(user)).Succeeded);
        Assert.IsType<NotFoundObjectResult>(await api.SubmitPhilanthropistRequest(Form()));
    }

    [Fact]
    public async Task B02_027_VerifiedMemberCannotReapply()
    {
        var api = As(await Member("one", "Philanthropist"));
        Assert.IsType<BadRequestObjectResult>(await api.SubmitPhilanthropistRequest(Form()));
        Assert.False(await Db.PhilanthropistRequests.AnyAsync());
    }

    [Fact]
    public async Task B02_028_DuplicateSubmissionRetainsOriginalPendingData()
    {
        var user = await Member("one");
        var pending = await Request(user.Id);
        Assert.IsType<BadRequestObjectResult>(await As(user).SubmitPhilanthropistRequest(Form()));
        var stored = await Db.PhilanthropistRequests.AsNoTracking().SingleAsync();
        Assert.Equal((pending.Id, "Aid"), (stored.Id, stored.Bio));
    }

    [Fact]
    public async Task B02_029_SubClaimAndWhitespaceHandledWithoutChangingIdentifierDigits()
    {
        var user = await Member("one");
        var dto = Payload<PhilanthropistRequestResponseDto>(await As(user, "sub").SubmitPhilanthropistRequest(Form()))!;
        var stored = await Db.PhilanthropistRequests.AsNoTracking().SingleAsync();
        Assert.Equal((user.Id, "Pending", "00123"), (stored.UserId, stored.Status, stored.TaxIdOrIdentityNumber));
        Assert.Equal(("Local aid", "Giving Club", "https://example.test/"), (dto.Bio, dto.OrganizationName, dto.WebsiteOrSocialUrl));
        Assert.Equal(stored.Id, dto.Id);
    }

    [Fact]
    public async Task B02_030_ResubmissionPreservesPreviousRejectionAndNotes()
    {
        var user = await Member("one");
        var old = await Request(user.Id, "Rejected");
        old.AdminNotes = "Missing details";
        await Db.SaveChangesAsync();
        var current = Payload<PhilanthropistRequestResponseDto>(await As(user).SubmitPhilanthropistRequest(new() { Bio = "Revised" }))!;
        Assert.NotEqual(old.Id, current.Id);
        Assert.Null(current.AdminNotes);
        Assert.Equal("Missing details", (await Db.PhilanthropistRequests.SingleAsync(r => r.Status == "Rejected")).AdminNotes);
    }

    [Fact]
    public async Task B02_031_StatusRejectsMissingIdentityInsteadOfReturningAnEmptyHistory()
    {
        var api = As(await Member("one"), "unrelated");
        Assert.IsType<UnauthorizedObjectResult>(await api.GetMyPhilanthropistRequestStatus());
    }

    [Fact]
    public async Task B02_032_FirstTimeMemberDoesNotSeeAnotherMembersRequest()
    {
        await Request((await Member("other")).Id);
        var api = As(await Member("one"));
        Assert.Null(Payload<PhilanthropistRequestResponseDto>(await api.GetMyPhilanthropistRequestStatus()));
    }

    [Fact]
    public async Task B02_033_StatusSelectsNewestOwnRecordRegardlessOfInsertionOrder()
    {
        var user = await Member("one");
        var newest = await Request(user.Id, "Pending", 3);
        await Request(user.Id, "Rejected", 1);
        await Request((await Member("other")).Id, "Approved", 4);
        var dto = Payload<PhilanthropistRequestResponseDto>(await As(user).GetMyPhilanthropistRequestStatus())!;
        Assert.Equal((newest.Id, user.Email), (dto.Id, dto.UserEmail));
    }

    [Fact]
    public async Task B02_034_AdminFilterIgnoresCaseAndMapsCorrectApplicant()
    {
        var owner = await Member("one");
        await Request(owner.Id, "Rejected");
        await Request((await Member("other")).Id);
        var result = await As(await Member("admin", "Admin")).GetAllPhilanthropistRequests("rEjEcTeD");
        var dto = Assert.Single(Payload<List<PhilanthropistRequestResponseDto>>(result)!);
        Assert.Equal((owner.Email, owner.FullName), (dto.UserEmail, dto.UserFullName));
    }

    [Fact]
    public async Task B02_035_AllFilterReturnsReviewHistoryNewestFirst()
    {
        var owner = await Member("one");
        await Request(owner.Id, "Rejected");
        await Request(owner.Id, "Approved", 2);
        var result = await As(await Member("admin", "Admin")).GetAllPhilanthropistRequests("ALL");
        Assert.Equal(new[] { "Approved", "Rejected" }, Payload<List<PhilanthropistRequestResponseDto>>(result)!.Select(r => r.Status));
    }

    [Fact]
    public async Task B02_036_UnknownReviewTargetDoesNotGenerateAuditOrRole()
    {
        var api = As(await Member("admin", "Admin"));
        Assert.IsType<NotFoundObjectResult>(await api.ApprovePhilanthropistRequest(Guid.NewGuid()));
        Assert.False(await Db.AuditLogs.AnyAsync());
        Assert.False(await Roles.RoleExistsAsync("Philanthropist"));
    }

    [Fact]
    public async Task B02_037_DoubleApprovalDoesNotOverwriteFirstDecision()
    {
        var request = await Request((await Member("one")).Id, "Approved");
        var api = As(await Member("admin", "Admin"));
        Assert.IsType<BadRequestObjectResult>(await api.ApprovePhilanthropistRequest(request.Id, new() { AdminNotes = "second" }));
        Assert.Null((await Db.PhilanthropistRequests.AsNoTracking().SingleAsync()).AdminNotes);
        Assert.False(await Db.AuditLogs.AnyAsync());
    }

    [Fact]
    public async Task B02_038_ApprovalWithMissingApplicantDoesNotMarkRequestApproved()
    {
        var request = await Request(Guid.NewGuid());
        var api = As(await Member("admin", "Admin"));
        Assert.IsType<NotFoundObjectResult>(await api.ApprovePhilanthropistRequest(request.Id));
        Assert.Equal("Pending", (await Db.PhilanthropistRequests.AsNoTracking().SingleAsync()).Status);
    }

    [Fact]
    public async Task B02_039_FirstApprovalCreatesRolePreservesMembershipAndRecordsReviewer()
    {
        var owner = await Member("one", "User");
        var admin = await Member("admin", "Admin");
        var request = await Request(owner.Id);
        Assert.True(Payload<bool>(await As(admin).ApprovePhilanthropistRequest(request.Id, new() { AdminNotes = "  OK  " })));
        Db.ChangeTracker.Clear();
        var row = await Db.PhilanthropistRequests.SingleAsync();
        Assert.Equal("Approved", row.Status);
        Assert.Equal(admin.Id, row.ReviewedBy);
        Assert.NotNull(row.ReviewedAt);
        Assert.Equal("OK", row.AdminNotes);
        Assert.True(await Users.IsInRoleAsync(owner, "User"));
        Assert.True(await Users.IsInRoleAsync(owner, "Philanthropist"));
        var audit = await Db.AuditLogs.SingleAsync();
        Assert.Equal("ApprovePhilanthropist", audit.Action);
        Assert.Equal(admin.Email, audit.ActorEmail);
        Assert.Equal(owner.Id, audit.TargetUserId);
        Assert.Equal("127.0.0.1", audit.IpAddress);
    }

    [Fact]
    public async Task B02_040_ApprovalRotatesStampAndRemovesOnlyApplicantTokens()
    {
        var user = await Member("one");
        var admin = await Member("admin", "Admin");
        await Role("Philanthropist");
        await AddSessions(user, user, admin);
        var stamp = user.SecurityStamp;
        var request = await Request(user.Id);
        Assert.True(Payload<bool>(await As(admin).ApprovePhilanthropistRequest(request.Id)));
        Assert.NotEqual(stamp, user.SecurityStamp);
        Assert.Equal(admin.Id, (await Db.RefreshTokens.SingleAsync()).UserId);
    }

    [Fact]
    public async Task B02_041_FailedRoleAssignmentMustNotPublishApproval()
    {
        var user = await Member("one", "User");
        var admin = await Member("admin", "Admin");
        await Role("Philanthropist");
        var request = await Request(user.Id);
        await AddSessions(user);
        var manager = new Mock<UserManager<ApplicationUser>>(
            Mock.Of<IUserStore<ApplicationUser>>(), null!, null!, null!, null!, null!, null!, null!, null!);
        manager.Setup(m => m.FindByIdAsync(user.Id.ToString())).ReturnsAsync(user);
        manager.Setup(m => m.GetRolesAsync(user)).ReturnsAsync(new List<string> { "User" });
        manager.Setup(m => m.AddToRoleAsync(user, "Philanthropist"))
            .ReturnsAsync(IdentityResult.Failed(new IdentityError { Code = "ConcurrencyFailure" }));
        manager.Setup(m => m.UpdateSecurityStampAsync(user)).ReturnsAsync(IdentityResult.Success);
        var result = await As(admin, manager: manager.Object).ApprovePhilanthropistRequest(request.Id);
        manager.Verify(m => m.AddToRoleAsync(user, "Philanthropist"), Times.Once);
        Assert.False(await Users.IsInRoleAsync(user, "Philanthropist"));
        Assert.Equal("Pending", (await Db.PhilanthropistRequests.AsNoTracking().SingleAsync()).Status);
        Assert.IsType<ConflictObjectResult>(result);
        Assert.Equal(user.Id, (await Db.RefreshTokens.SingleAsync()).UserId);
        manager.Verify(m => m.UpdateSecurityStampAsync(user), Times.Never);
        Assert.False(await Db.AuditLogs.AnyAsync(a => a.Action == "ApprovePhilanthropist"));
    }

    [Fact]
    public async Task B02_042_RejectionLogsReasonWithoutChangingApplicantRoles()
    {
        var user = await Member("one", "User");
        var admin = await Member("admin", "Admin");
        var request = await Request(user.Id);
        Assert.True(Payload<bool>(await As(admin).RejectPhilanthropistRequest(request.Id, new() { AdminNotes = "  clarify  " })));
        var audit = await Db.AuditLogs.SingleAsync();
        Assert.Equal(("RejectPhilanthropist", "Pending", "Rejected: clarify"), (audit.Action, audit.OldValue, audit.NewValue));
        Assert.Equal(admin.Id, audit.ActorId);
        Assert.Equal("User", Assert.Single(await Users.GetRolesAsync(user)));
        Assert.Equal("Rejected", (await Db.PhilanthropistRequests.AsNoTracking().SingleAsync()).Status);
    }

    [Fact]
    public async Task B02_043_RejectionWithoutNoteUsesDefaultAuditReason()
    {
        var api = As(await Member("admin", "Admin"));
        Assert.IsType<NotFoundObjectResult>(await api.RejectPhilanthropistRequest(Guid.NewGuid()));
        var request = await Request((await Member("one")).Id);
        Assert.True(Payload<bool>(await api.RejectPhilanthropistRequest(request.Id)));
        Assert.Equal("Rejected: Không đạt tiêu chuẩn", (await Db.AuditLogs.SingleAsync()).NewValue);
    }

    [Fact]
    public async Task B02_044_StaleRejectionCannotContradictAnApprovedMembership()
    {
        var user = await Member("one");
        var request = await Request(user.Id);
        var api = As(await Member("admin", "Admin"));
        Assert.True(Payload<bool>(await api.ApprovePhilanthropistRequest(request.Id)));
        var result = await api.RejectPhilanthropistRequest(request.Id);
        Assert.True(await Users.IsInRoleAsync(user, "Philanthropist"));
        Assert.Equal("Approved", (await Db.PhilanthropistRequests.AsNoTracking().SingleAsync()).Status);
        Assert.IsType<ConflictObjectResult>(result);
        Assert.Equal("ApprovePhilanthropist", (await Db.AuditLogs.SingleAsync()).Action);
    }
}
