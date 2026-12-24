using System.Net;
using System.Net.Http.Json;
using System.Text.Json;

namespace GiveAid.IntegrationTests.Batch05;

public sealed partial class GatewayTests
{
    [Fact]
    public Task B05_011_ExpiredSessionCannotAccessPersonalInbox() =>
        Denied(HttpStatusCode.Unauthorized, Personal, token: Session(expired: true));

    [Fact]
    public async Task B05_012_PublicContentStillAvailableAfterSessionExpires()
    {
        var call = await Forward("content", Public, token: Session(expired: true));
        Assert.DoesNotContain(call.Headers.Keys, k => k.StartsWith("X-User-", StringComparison.OrdinalIgnoreCase));
    }

    [Fact]
    public async Task B05_013_SubjectAndEmailReachIdentityService()
    {
        var call = await Forward("identity", "/api/auth/profile", token: Session(email: "member@example.test"));
        Assert.Equal(MemberId, call.Headers["X-User-Id"]);
        Assert.Equal("member@example.test", call.Headers["X-User-Email"]);
    }

    [Fact]
    public async Task B05_014_MissingOptionalEmailOmitsHeader()
    {
        var call = await Forward("content", Personal, token: Session());
        Assert.True(call.Headers.ContainsKey("X-User-Id"));
        Assert.False(call.Headers.ContainsKey("X-User-Email"));
    }

    [Fact]
    public async Task B05_015_NoSubjectDoesNotProduceEmptyUserId()
    {
        var call = await Forward("content", Public, token: Session(id: null, email: "reader@example.test"));
        Assert.False(call.Headers.ContainsKey("X-User-Id"));
        Assert.Equal("reader@example.test", call.Headers["X-User-Email"]);
    }

    [Fact]
    public async Task B05_016_RolelessSessionCarriesNoRoleHeader()
    {
        var call = await Forward("content", Public, token: Session(role: null));
        Assert.Equal(MemberId, call.Headers["X-User-Id"]);
        Assert.False(call.Headers.ContainsKey("X-User-Roles"));
    }

    [Fact]
    public async Task B05_017_MultipleMembershipsSurviveForwarding()
    {
        var call = await Forward("identity", "/api/roles", token: Session(extraRole: "Philanthropist"));
        Assert.Equal("User,Philanthropist", call.Headers["X-User-Roles"]);
    }

    [Fact]
    public async Task B05_018_MultiplePermissionsAreForwardedTogether()
    {
        var call = await Forward("identity", "/api/roles/permissions-matrix",
            token: Session(permissions: ["Roles.View", "Roles.Create"]));
        Assert.Equal("Roles.View,Roles.Create", call.Headers["X-User-Permissions"]);
    }

    [Fact]
    public async Task B05_019_AnonymousFollowUpDoesNotInheritPriorIdentity()
    {
        await Forward("donation", "/api/donations", token: Session(email: "reader@example.test", permissions: ["Roles.View"]));
        var next = await Forward("donation", "/api/donations");
        Assert.DoesNotContain(next.Headers.Keys, k => k.StartsWith("X-User-", StringComparison.OrdinalIgnoreCase));
        Assert.False(next.Headers.ContainsKey("Authorization"));
    }

    [Fact]
    public async Task B05_020_ApplicationSessionFromDifferentIssuerIsRejected()
    {
        _settings["JwtOptions:Issuer"] = "AnotherTestIssuer";
        await Denied(HttpStatusCode.Unauthorized, Admin, token: Session("Admin"));
    }

    [Fact]
    public async Task B05_021_SessionForDifferentAudienceIsRejected()
    {
        _settings["JwtOptions:Audience"] = "AnotherTestAudience";
        await Denied(HttpStatusCode.Unauthorized, Personal, token: Session());
    }

    [Fact]
    public Task B05_022_GuestCannotRegisterForProgramme() =>
        Denied(HttpStatusCode.Unauthorized, Public + "/42/register", HttpMethod.Post);

    [Fact]
    public async Task B05_023_MemberRegistrationPreservesProgrammeId() =>
        await Forward("content", Public + "/42/register", HttpMethod.Post, Session());

    [Fact]
    public Task B05_024_PhilanthropistCannotReadAdminRegistrationList() =>
        Denied(HttpStatusCode.Forbidden, Public + "/registrations/pending", token: Session("Philanthropist"));

    [Fact]
    public async Task B05_025_AdminCanReadNotificationPage() =>
        await Forward("notification", Admin + "?page=2&pageSize=10", token: Session("Admin"));

    [Fact]
    public Task B05_026_MemberCannotReplyAsSupport() =>
        Denied(HttpStatusCode.Forbidden, Submit + "/42/reply", HttpMethod.Post, Session());

    [Fact]
    public async Task B05_027_AdminReopenUsesPutRoute() =>
        await Forward("content", Submit + "/42/reopen", HttpMethod.Put, Session("Admin"));

    [Fact]
    public Task B05_028_PhilanthropistCannotBrowseSupportQueue() =>
        Denied(HttpStatusCode.Forbidden, Submit + "/admin/pending", token: Session("Philanthropist"));

    [Fact]
    public async Task B05_029_MembershipLookupTakesPriorityOverAdminUserRoute() =>
        await Forward("identity", "/api/users/philanthropist-request/my-status", token: Session());

    [Fact]
    public async Task B05_030_AdminDecisionRoutesToIdentity() =>
        await Forward("identity", $"/api/users/philanthropist-requests/{Guid.NewGuid()}/approve", HttpMethod.Put, Session("Admin"));

    [Fact]
    public async Task B05_031_MemberInboxPreservesRepeatedQueryParameters() =>
        await Forward("content", Personal + "?tag=a&tag=b&page=2", token: Session());

    [Fact]
    public async Task B05_032_RefreshCookieReachesIdentity()
    {
        var response = await Send("/api/auth/refresh", HttpMethod.Post,
            setup: r => r.Headers.Add("Cookie", "refreshToken=test-session"));
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("refreshToken=test-session", Assert.Single(_backend.Calls).Headers["Cookie"]);
    }
}
