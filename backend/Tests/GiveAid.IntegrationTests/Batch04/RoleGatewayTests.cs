using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using GiveAid.IntegrationTests.Fixtures;
using Microsoft.EntityFrameworkCore;

namespace GiveAid.IntegrationTests.Batch04;

[Collection("GiveAidIntegration")]
public class RoleGatewayTests(GiveAidPlatformFixture platform) : GatewayCase(platform)
{

    private const string Roles = "/api/roles";
    private const string Matrix = Roles + "/permissions-matrix";
    private async Task<Guid> Create(HttpClient admin) =>
        (await Data(admin.PostAsJsonAsync(Roles, new { name = RoleName, permissions = new[] { "Roles.View" } })))
        .GetProperty("id").GetGuid();

    [Fact]
    public Task B04_019_GuestCannotEnumerateRoles() =>
        Status(HttpStatusCode.Unauthorized, Guest().GetAsync(Roles));

    [Fact]
    public async Task B04_020_MemberCannotReadPermissionMatrix() =>
        await Status(HttpStatusCode.Forbidden, (await Login(await Account())).GetAsync(Matrix));

    [Fact]
    public async Task B04_021_PhilanthropistCannotAssignRoles()
    {
        var client = await Login(await Account("Philanthropist"));
        var target = await Account();
        await Status(HttpStatusCode.Forbidden, client.PostAsJsonAsync($"{Roles}/assign-to-user/{target.Id}", new { roles = new[] { "Philanthropist" } }));
        Assert.True(await InRole(target.Id, "User"));
        Assert.False(await InRole(target.Id, "Philanthropist"));
    }

    [Fact]
    public async Task B04_022_RoleDirectoryCountsAssignedAccounts()
    {
        var admin = await Admin();
        var id = await Create(admin);
        await Account(RoleName);
        var rows = await Data(admin.GetAsync(Roles));
        var row = Assert.Single(rows.EnumerateArray(), r => r.GetProperty("id").GetGuid() == id);
        Assert.Equal(1, row.GetProperty("userCount").GetInt32());
    }

    [Fact]
    public async Task B04_023_MatrixMapsEachPermissionToOneGroup()
    {
        var groups = await Data((await Admin()).GetAsync(Matrix));
        var codes = groups.EnumerateArray().SelectMany(g => g.GetProperty("permissions").EnumerateArray())
            .Select(p => p.GetProperty("code").GetString()).ToList();
        Assert.Contains("Roles.View", codes);
        Assert.Equal(codes.Count, codes.Distinct().Count());
    }

    [Fact]
    public async Task B04_024_RejectSingleLetterRole() =>
        await Status(HttpStatusCode.BadRequest, (await Admin()).PostAsJsonAsync(Roles, new { name = "X" }));

    [Fact]
    public async Task B04_025_RejectOversizeRoleDescription()
    {
        await Status(HttpStatusCode.BadRequest, (await Admin()).PostAsJsonAsync(Roles, new { name = RoleName, description = new string('a', 501) }));
        Assert.False(await Db.Roles.AnyAsync(r => r.Name == RoleName));
    }

    [Fact]
    public async Task B04_026_PermissionSurvivesRoleCreationAndReadback()
    {
        var admin = await Admin();
        var role = await Data(admin.GetAsync($"{Roles}/{await Create(admin)}"));
        Assert.Equal(RoleName, role.GetProperty("name").GetString());
        Assert.Equal("Roles.View", Assert.Single(role.GetProperty("permissions").EnumerateArray()).GetString());
    }

    [Fact]
    public async Task B04_027_CaseVariantCannotDuplicateRole()
    {
        var admin = await Admin();
        await Create(admin);
        await Status(HttpStatusCode.BadRequest, admin.PostAsJsonAsync(Roles, new { name = RoleName.ToUpperInvariant() }));
        Assert.Equal(1, await Db.Roles.CountAsync(r => r.NormalizedName == RoleName.ToUpperInvariant()));
    }

    [Fact]
    public async Task B04_028_PermissionReplacementRemovesPriorGrant()
    {
        var admin = await Admin();
        var path = $"{Roles}/{await Create(admin)}";
        await Data(admin.PutAsJsonAsync(path + "/permissions", new { permissions = new[] { "Roles.Create" } }));
        var role = await Data(admin.GetAsync(path));
        Assert.Equal("Roles.Create", Assert.Single(role.GetProperty("permissions").EnumerateArray()).GetString());
    }

    [Fact]
    public async Task B04_029_EditDescriptionAndClearAllPermissions()
    {
        var admin = await Admin();
        var id = await Create(admin);
        await Data(admin.PutAsJsonAsync($"{Roles}/{id}", new { name = RoleName, description = "Chờ duyệt", permissions = Array.Empty<string>() }));
        Assert.Equal("Chờ duyệt", (await Db.Roles.SingleAsync(r => r.Id == id)).Description);
        Assert.False(await Db.RolePermissions.AnyAsync(p => p.RoleId == id));
    }

    [Fact]
    public async Task B04_030_DeleteUnassignedRoleAlsoRemovesPermissionLinks()
    {
        var admin = await Admin();
        var id = await Create(admin);
        Assert.True(await Db.RolePermissions.AnyAsync(p => p.RoleId == id));
        await Data(admin.DeleteAsync($"{Roles}/{id}"));
        Assert.False(await Db.RolePermissions.AnyAsync(p => p.RoleId == id));
        Assert.False(await Db.Roles.AnyAsync(r => r.Id == id));
    }

    [Fact]
    public async Task B04_031_AssignedRoleDeletionPreservesMembership()
    {
        var admin = await Admin();
        var id = await Create(admin);
        var account = await Account(RoleName);
        await Status(HttpStatusCode.BadRequest, admin.DeleteAsync($"{Roles}/{id}"));
        Assert.True(await InRole(account.Id, RoleName));
    }

    [Fact]
    public async Task B04_032_UnknownRolePreventsPartialReassignment()
    {
        var member = await Account();
        await Status(HttpStatusCode.BadRequest, (await Admin()).PostAsJsonAsync($"{Roles}/assign-to-user/{member.Id}",
            new { roles = new[] { "Philanthropist", RoleName } }));
        Assert.True(await InRole(member.Id, "User"));
        Assert.False(await InRole(member.Id, "Philanthropist"));
    }
}
