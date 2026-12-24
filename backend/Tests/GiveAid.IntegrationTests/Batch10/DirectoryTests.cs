using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using GiveAid.IntegrationTests.Batch04;
using GiveAid.IntegrationTests.Fixtures;
using Microsoft.EntityFrameworkCore;

namespace GiveAid.IntegrationTests.Batch10;

[Collection("GiveAidIntegration")]
public sealed class DirectoryTests(GiveAidPlatformFixture platform) : GatewayCase(platform)
{
    private const string Roles = "/api/roles";
    private const string Members = "/api/users";

    private async Task<Guid> Create(HttpClient admin, params string[] permissions) =>
        (await Data(admin.PostAsJsonAsync(Roles, new { name = RoleName, permissions }))).GetProperty("id").GetGuid();

    private static Task<HttpResponseMessage> Assign(HttpClient client, Guid id, params string[] roles) =>
        client.PostAsJsonAsync($"{Roles}/assign-to-user/{id}", new { roles });

    private static Guid[] Ids(JsonElement page) => page.GetProperty("items").EnumerateArray()
        .Select(item => item.GetProperty("id").GetGuid()).ToArray();

    [Fact]
    public async Task B10_001_ViewOnlyRoleCanReadItsOwnGrantThroughGateway()
    {
        var id = await Create(await Admin(), "Roles.View");
        var client = await Login(await Account(RoleName));
        var detail = await Data(client.GetAsync($"{Roles}/{id}"));
        Assert.Equal("Roles.View", Assert.Single(detail.GetProperty("permissions").EnumerateArray()).GetString());
    }

    [Fact]
    public async Task B10_002_ReadPermissionDoesNotAuthorizeEditingGrants()
    {
        var id = await Create(await Admin(), "Roles.View");
        var reader = await Login(await Account(RoleName));
        await Status(HttpStatusCode.Forbidden, reader.PutAsJsonAsync($"{Roles}/{id}/permissions", new { permissions = Array.Empty<string>() }));
        Assert.Equal(1, await Db.RolePermissions.CountAsync(p => p.RoleId == id));
    }

    [Fact]
    public async Task B10_003_EditPermissionDoesNotIncludeRoleCreation()
    {
        await Create(await Admin(), "Roles.Edit");
        var editor = await Login(await Account(RoleName));
        await Status(HttpStatusCode.Forbidden, editor.PostAsJsonAsync(Roles, new { name = RoleName + "Extra" }));
    }

    [Fact]
    public async Task B10_004_RoleRemovalReflectedOnNextLogin()
    {
        var admin = await Admin();
        var id = await Create(admin, "Roles.View");
        var member = await Account(RoleName);
        await Data((await Login(member)).GetAsync(Roles));
        await Data(admin.PutAsJsonAsync($"{Roles}/{id}/permissions", new { permissions = Array.Empty<string>() }));
        await Status(HttpStatusCode.Forbidden, (await Login(member)).GetAsync(Roles));
    }

    [Fact]
    public async Task B10_005_GrantAddedToAssignedRoleAppearsOnFreshLogin()
    {
        var admin = await Admin();
        var id = await Create(admin);
        var member = await Account(RoleName);
        await Status(HttpStatusCode.Forbidden, (await Login(member)).GetAsync(Roles));
        await Data(admin.PutAsJsonAsync($"{Roles}/{id}/permissions", new { permissions = new[] { "Roles.View" } }));
        Assert.NotEmpty((await Data((await Login(member)).GetAsync(Roles + "/permissions-matrix"))).EnumerateArray());
    }

    [Fact]
    public async Task B10_006_DeletedRoleDetailReturnsClientError()
    {
        var admin = await Admin();
        var id = await Create(admin);
        await Data(admin.DeleteAsync($"{Roles}/{id}"));
        await Status(HttpStatusCode.BadRequest, admin.GetAsync($"{Roles}/{id}"));
    }

    [Fact]
    public async Task B10_007_DeletedRoleCannotBeEditedViaStaleForm()
    {
        var admin = await Admin();
        var id = await Create(admin);
        await Data(admin.DeleteAsync($"{Roles}/{id}"));
        await Status(HttpStatusCode.BadRequest, admin.PutAsJsonAsync($"{Roles}/{id}", new { name = RoleName }));
        Assert.False(await Db.Roles.AnyAsync(r => r.Id == id));
    }

    [Fact]
    public async Task B10_008_RolePermissionRouteRejectsMissingTarget()
    {
        var admin = await Admin();
        var id = Guid.NewGuid();
        await Status(HttpStatusCode.BadRequest, admin.PutAsJsonAsync($"{Roles}/{id}/permissions", new { permissions = new[] { "Roles.View" } }));
        Assert.False(await Db.RolePermissions.AnyAsync(p => p.RoleId == id));
    }

    [Fact]
    public async Task B10_009_CannotAssignToMissingMember()
    {
        var admin = await Admin();
        var id = await Create(admin);
        await Status(HttpStatusCode.BadRequest, Assign(admin, Guid.NewGuid(), RoleName));
        Assert.False(await Db.UserRoles.AnyAsync(r => r.RoleId == id));
    }

    [Fact]
    public async Task B10_010_RoleAssignmentPersistsBothGrantsAfterLogin()
    {
        var admin = await Admin();
        await Create(admin, "Roles.View");
        var member = await Account();
        await Data(Assign(admin, member.Id, "User", RoleName));
        Assert.True(await InRole(member.Id, "User"));
        Assert.True(await InRole(member.Id, RoleName));
        await Data((await Login(member)).GetAsync(Roles));
    }

    [Fact]
    public async Task B10_011_InvalidGuidInPermissionRoutePreservesGrants()
    {
        var admin = await Admin();
        var id = await Create(admin, "Roles.View");
        await Status(HttpStatusCode.BadRequest, admin.PutAsJsonAsync($"{Roles}/invalid/permissions", new { permissions = Array.Empty<string>() }));
        Assert.True(await Db.RolePermissions.AnyAsync(p => p.RoleId == id));
    }

    [Fact]
    public async Task B10_012_NullAssignmentDoesNotRemoveMembership()
    {
        var member = await Account();
        await Status(HttpStatusCode.BadRequest, (await Admin()).PostAsJsonAsync($"{Roles}/assign-to-user/{member.Id}", new { roles = (string[]?)null }));
        Assert.True(await InRole(member.Id, "User"));
    }

    [Fact]
    public async Task B10_013_MissingLockTargetReturnsBadRequest()
    {
        await Status(HttpStatusCode.BadRequest, (await Admin()).PutAsync($"{Members}/{Guid.NewGuid()}/lock?days=3", null));
    }

    [Fact]
    public async Task B10_014_MissingUnlockTargetReturnsBadRequest()
    {
        await Status(HttpStatusCode.BadRequest, (await Admin()).PutAsync($"{Members}/{Guid.NewGuid()}/unlock", null));
    }

    [Fact]
    public async Task B10_015_DurationBeyondDateRangeDoesNotChangeMember()
    {
        var user = await Account();
        await Status(HttpStatusCode.BadRequest, (await Admin()).PutAsync($"{Members}/{user.Id}/lock?days=2147483647", null));
        Assert.True(await Db.Users.AnyAsync(u => u.Id == user.Id && u.IsActive && u.LockoutEnd == null));
    }

    [Fact]
    public async Task B10_016_TimedLockAppearsInCombinedDirectoryFilter()
    {
        var user = await Account();
        var admin = await Admin();
        var before = DateTimeOffset.UtcNow;
        await Data(admin.PutAsync($"{Members}/{user.Id}/lock?days=2", null));
        var end = await Db.Users.Where(u => u.Id == user.Id).Select(u => u.LockoutEnd).SingleAsync();
        Assert.InRange(end!.Value, before.AddDays(2).AddSeconds(-1), DateTimeOffset.UtcNow.AddDays(2).AddSeconds(1));
        var page = await Data(admin.GetAsync($"{Members}?search={user.Email}&isLocked=true&isActive=false"));
        Assert.Equal(new[] { user.Id }, Ids(page));
    }

    [Fact]
    public async Task B10_017_PermanentLockBlocksNextLoginUntilAdminUnlocks()
    {
        var member = await Account();
        var admin = await Admin();
        await Data(admin.PutAsync($"{Members}/{member.Id}/lock", null));
        await Status(HttpStatusCode.BadRequest, Guest().PostAsJsonAsync("/api/auth/login", new { member.Email, password = Password }));
        await Data(admin.PutAsync($"{Members}/{member.Id}/unlock", null));
        await Login(member);
    }

    [Fact]
    public async Task B10_018_MemberCannotUnlockAnotherAccount()
    {
        var user = await Account();
        user.IsActive = false;
        await Db.SaveChangesAsync();
        await Status(HttpStatusCode.Forbidden, (await Login(await Account())).PutAsync($"{Members}/{user.Id}/unlock", null));
        Assert.True(await Db.Users.AnyAsync(u => u.Id == user.Id && !u.IsActive));
    }

    [Fact]
    public async Task B10_019_DirectoryLargePageReturnsEmptyWithFilteredCount()
    {
        var user = await Account();
        var result = await Data((await Admin()).GetAsync($"{Members}?search={user.Email}&page=2147483647&pageSize=100"));
        Assert.Empty(Ids(result));
        Assert.Equal(1, result.GetProperty("totalCount").GetInt32());
    }

    [Fact]
    public async Task B10_020_DirectoryMatchesUnicodeFullNameLiterally()
    {
        var member = await Account();
        member.FullName = "Thiện %_" + RoleName;
        var other = await Account();
        other.FullName = "Thiện XX" + RoleName;
        await Db.SaveChangesAsync();
        var result = await Data((await Admin()).GetAsync($"{Members}?search=" + Uri.EscapeDataString(member.FullName)));
        Assert.Equal(new[] { member.Id }, Ids(result));
    }

    [Fact]
    public async Task B10_021_SameCreationTimeMembersStayOnDifferentPages()
    {
        var a = await Account();
        var b = await Account();
        a.FullName = b.FullName = RoleName;
        a.CreatedAt = b.CreatedAt;
        await Db.SaveChangesAsync();
        var admin = await Admin();
        var query = $"{Members}?search={RoleName}&pageSize=1&page=";
        var first = Assert.Single(Ids(await Data(admin.GetAsync(query + "1"))));
        var second = Assert.Single(Ids(await Data(admin.GetAsync(query + "2"))));
        Assert.Equal(new[] { a.Id, b.Id }.Order(), new[] { first, second }.Order());
    }

    [Fact]
    public async Task B10_022_InactiveAccountWithoutLockIsNotTimedLock()
    {
        var user = await Account();
        user.IsActive = false;
        await Db.SaveChangesAsync();
        var result = await Data((await Admin()).GetAsync($"{Members}?search={user.Email}&isActive=false&isLocked=false"));
        Assert.Equal(new[] { user.Id }, Ids(result));
    }

    [Fact]
    public async Task B10_023_ActiveMemberWithTemporaryLockNotListedAsUnlocked()
    {
        var user = await Account();
        user.LockoutEnd = DateTimeOffset.UtcNow.AddMinutes(5);
        await Db.SaveChangesAsync();
        var result = await Data((await Admin()).GetAsync($"{Members}?search={user.Email}&isActive=true&isLocked=false"));
        Assert.Empty(Ids(result));
    }

    [Fact]
    public async Task B10_024_AdminDetailReflectsNewRoleWithoutExposingSessionData()
    {
        var member = await Account();
        var admin = await Admin();
        await Create(admin);
        await Data(Assign(admin, member.Id, RoleName));
        var detail = await Data(admin.GetAsync($"{Members}/{member.Id}"));
        Assert.Equal(RoleName, Assert.Single(detail.GetProperty("roles").EnumerateArray()).GetString());
        Assert.False(detail.TryGetProperty("refreshTokens", out _));
        Assert.False(detail.TryGetProperty("passwordHash", out _));
    }
}
