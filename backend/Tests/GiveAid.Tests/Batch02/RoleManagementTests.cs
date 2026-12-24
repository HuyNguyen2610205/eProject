using Identity.Api.Data.Entities;
using Identity.Api.DTOs.Requests;
using Microsoft.EntityFrameworkCore;

namespace GiveAid.Tests.Batch02;

public class RoleManagementTests : IdentityFixture
{
    private async Task SeedPermissions()
    {
        Db.Permissions.AddRange(
            new Permission { GroupName = "Reports", Code = "reports.view", Name = "View" },
            new Permission { GroupName = "Accounts", Code = "users.view", Name = "Read" },
            new Permission { GroupName = "Accounts", Code = "users.edit", Name = "Edit" });
        await Db.SaveChangesAsync();
    }

    private async Task<Guid> Reviewer()
    {
        await SeedPermissions();
        var result = await Service.CreateRoleAsync(new() { Name = "Reviewer", Permissions = ["users.view"] });
        Assert.True(result.Success);
        return result.Data!.Id;
    }

    [Fact]
    public async Task B02_001_ListCountsSharedMembershipAndEmptyRoles()
    {
        await Member("one", "User", "Reviewer");
        await Member("two", "User");
        await Role("Unused");
        var rows = (await Service.GetAllRolesAsync()).Data!.ToDictionary(r => r.Name, r => r.UserCount);
        Assert.Equal(2, rows["User"]);
        Assert.Equal(1, rows["Reviewer"]);
        Assert.Equal(0, rows["Unused"]);
    }

    [Fact]
    public async Task B02_002_DetailExcludesOtherRolesPermissions()
    {
        var id = await Reviewer();
        await Service.CreateRoleAsync(new() { Name = "Analyst", Permissions = ["reports.view"] });
        await Member("one", "Reviewer", "Analyst");
        Db.ChangeTracker.Clear();
        var row = (await Service.GetRoleByIdAsync(id)).Data!;
        Assert.Equal(1, row.UserCount);
        Assert.Equal("users.view", Assert.Single(row.Permissions));
    }

    [Fact]
    public async Task B02_003_MissingRoleDoesNotReturnAnEmptyRole()
    {
        var result = await Service.GetRoleByIdAsync(Guid.NewGuid());
        Assert.False(result.Success);
        Assert.Null(result.Data);
    }

    [Fact]
    public async Task B02_004_CreateTrimsNameAndPersistsDescriptionWithoutImplicitGrants()
    {
        var result = await Service.CreateRoleAsync(new() { Name = "  Auditor  ", Description = "Read only" });
        Db.ChangeTracker.Clear();
        var role = Assert.Single(await Db.Roles.ToListAsync());
        Assert.Equal("Auditor", role.Name);
        Assert.Equal("Read only", role.Description);
        Assert.Empty(result.Data!.Permissions);
    }

    [Fact]
    public async Task B02_005_NormalizedDuplicateDoesNotAlterExistingGrants()
    {
        await Reviewer();
        var result = await Service.CreateRoleAsync(new() { Name = " reviewer ", Permissions = ["users.edit"] });
        Assert.False(result.Success);
        Assert.Equal(1, await Db.Roles.CountAsync());
        Assert.Equal("users.view", await Db.RolePermissions.Select(p => p.Permission.Code).SingleAsync());
    }

    [Fact]
    public async Task B02_006_IdentityValidationFailureIsReturnedAndNotPersisted()
    {
        var result = await Service.CreateRoleAsync(new() { Name = "   " });
        Assert.False(result.Success);
        Assert.NotEmpty(result.Errors!);
        Assert.Empty(await Db.Roles.ToListAsync());
    }

    [Fact]
    public async Task B02_007_CreateDeduplicatesCodesAndNeverGrantsUnknownPermissions()
    {
        await SeedPermissions();
        var result = await Service.CreateRoleAsync(new()
            { Name = "Reader", Permissions = ["users.view", "users.view", "missing"] });
        Assert.Equal("users.view", Assert.Single(result.Data!.Permissions));
        Assert.Equal(1, await Db.RolePermissions.CountAsync());
    }

    [Fact]
    public async Task B02_008_RenameRetainsMembershipAndUpdatesLookup()
    {
        var user = await Member("one", "Reviewer");
        var id = (await Roles.FindByNameAsync("Reviewer"))!.Id;
        Assert.True((await Service.UpdateRoleAsync(id, new() { Name = "  Editor " })).Success);
        Db.ChangeTracker.Clear();
        Assert.Null(await Roles.FindByNameAsync("Reviewer"));
        Assert.Equal(id, (await Roles.FindByNameAsync("Editor"))!.Id);
        Assert.True(await Users.IsInRoleAsync(user, "Editor"));
    }

    [Fact]
    public async Task B02_009_ProtectedRoleRenameKeepsOriginalDescription()
    {
        var role = await Role("Admin");
        Assert.False((await Service.UpdateRoleAsync(role.Id, new() { Name = "Other", Description = "changed" })).Success);
        var stored = await Db.Roles.AsNoTracking().SingleAsync();
        Assert.Equal("Admin", stored.Name);
        Assert.Null(stored.Description);
    }

    [Fact]
    public async Task B02_010_CoreRoleDescriptionCanChangeWithoutChangingCanonicalName()
    {
        var role = await Role("User");
        var result = await Service.UpdateRoleAsync(role.Id, new() { Name = " user ", Description = "Member" });
        Assert.Equal("User", result.Data!.Name);
        Assert.Equal("Member", result.Data.Description);
    }

    [Fact]
    public async Task B02_011_RenameCollisionKeepsOldPermissions()
    {
        var id = await Reviewer();
        await Role("Admin");
        var result = await Service.UpdateRoleAsync(id, new() { Name = "ADMIN", Permissions = ["users.edit"] });
        Assert.False(result.Success);
        Assert.Equal("users.view", Assert.Single((await Service.GetRoleByIdAsync(id)).Data!.Permissions));
    }

    [Fact]
    public async Task B02_012_EditReplacesOnlyRemovedGrantsAndKeepsSharedCode()
    {
        var id = await Reviewer();
        var updated = await Service.UpdateRoleAsync(id, new()
            { Name = "Reviewer", Permissions = ["users.view", "reports.view"] });
        Assert.True(updated.Success);
        Db.ChangeTracker.Clear();
        Assert.Equal(new[] { "reports.view", "users.view" },
            (await Service.GetRoleByIdAsync(id)).Data!.Permissions.Order());
    }

    [Fact]
    public async Task B02_013_UpdateOfDeletedRoleDoesNotRecreateIt()
    {
        var id = (await Role("Temporary")).Id;
        Assert.True((await Service.DeleteRoleAsync(id)).Success);
        Assert.False((await Service.UpdateRoleAsync(id, new() { Name = "Restored" })).Success);
        Assert.False(await Db.Roles.AnyAsync());
    }

    [Fact]
    public async Task B02_014_EmptyDefaultRoleCannotBeDeleted()
    {
        var role = await Role("User");
        Assert.False((await Service.DeleteRoleAsync(role.Id)).Success);
        Assert.True(await Roles.RoleExistsAsync("User"));
    }

    [Fact]
    public async Task B02_015_AssignedRoleCanBeDeletedOnlyAfterLastMemberLeaves()
    {
        var user = await Member("one", "Reviewer");
        var id = (await Roles.FindByNameAsync("Reviewer"))!.Id;
        Assert.False((await Service.DeleteRoleAsync(id)).Success);
        Assert.True((await Users.RemoveFromRoleAsync(user, "Reviewer")).Succeeded);
        Assert.True((await Service.DeleteRoleAsync(id)).Success);
        Assert.False((await Service.DeleteRoleAsync(id)).Success);
    }

    [Fact]
    public async Task B02_016_PermissionMatrixGroupsAndSortsCodes()
    {
        await SeedPermissions();
        var groups = (await Service.GetPermissionsMatrixAsync()).Data!;
        Assert.Equal(new[] { "Accounts", "Reports" }, groups.Select(g => g.GroupName));
        Assert.Equal(new[] { "users.edit", "users.view" }, groups[0].Permissions.Select(p => p.Code));
        Assert.Equal("View", Assert.Single(groups[1].Permissions).Name);
    }

    [Fact]
    public async Task B02_017_ClearGrantsDoesNotAffectAnotherRoleOrCatalog()
    {
        var id = await Reviewer();
        await Service.CreateRoleAsync(new() { Name = "Other", Permissions = ["users.view"] });
        Assert.True((await Service.UpdateRolePermissionsAsync(id, new())).Success);
        Assert.NotEqual(id, (await Db.RolePermissions.SingleAsync()).RoleId);
        Assert.Equal(3, await Db.Permissions.CountAsync());
    }

    [Fact]
    public async Task B02_018_MissingRoleCannotAcquireOrphanGrants()
    {
        await SeedPermissions();
        var result = await Service.UpdateRolePermissionsAsync(Guid.NewGuid(), new() { Permissions = ["users.view"] });
        Assert.False(result.Success);
        Assert.False(await Db.RolePermissions.AnyAsync());
    }

    [Fact]
    public async Task B02_019_GrantReplacementRemovesStaleAccess()
    {
        var id = await Reviewer();
        Assert.True((await Service.UpdateRolePermissionsAsync(id, new() { Permissions = ["reports.view"] })).Success);
        Assert.Equal("reports.view", await Db.RolePermissions.Select(p => p.Permission.Code).SingleAsync());
    }

    [Fact]
    public async Task B02_020_MissingAccountCannotProduceSuccessAudit()
    {
        await Role("User");
        Assert.False((await Service.AssignUserRolesAsync(Guid.NewGuid(), new() { Roles = ["User"] })).Success);
        Assert.False(await Db.AuditLogs.AnyAsync());
    }

    [Fact]
    public async Task B02_021_InvalidRoleInBatchLeavesExistingRolesAndSessionUntouched()
    {
        var user = await Member("one", "User");
        await AddSessions(user);
        await Role("Editor");
        var result = await Service.AssignUserRolesAsync(user.Id, new() { Roles = ["Editor", "Missing"] });
        Assert.False(result.Success);
        Assert.Equal("User", Assert.Single(await Users.GetRolesAsync(user)));
        Assert.Equal(1, await Db.RefreshTokens.CountAsync());
    }

    [Fact]
    public async Task B02_022_LastAdminCannotBeDemoted()
    {
        var user = await Member("admin", "Admin", "User");
        Assert.False((await Service.AssignUserRolesAsync(user.Id, new() { Roles = ["User"] })).Success);
        Assert.True(await Users.IsInRoleAsync(user, "Admin"));
        Assert.False(await Db.AuditLogs.AnyAsync());
    }

    [Fact]
    public async Task B02_023_SecondAdminAllowsDemotionWithAttributableAudit()
    {
        var user = await Member("target", "Admin");
        var actor = await Member("actor", "Admin");
        await Role("User");
        var result = await Service.AssignUserRolesAsync(user.Id, new() { Roles = ["User"] }, actor.Id, actor.Email, "127.0.0.1");
        Assert.True(result.Success);
        var log = await Db.AuditLogs.SingleAsync();
        Assert.Equal((actor.Id, user.Id, "Admin", "User"), (log.ActorId, log.TargetUserId, log.OldValue, log.NewValue));
        Assert.Equal("AssignUserRoles", log.Action);
        Assert.Equal("127.0.0.1", log.IpAddress);
        Assert.Equal(actor.Id, Assert.Single(await Users.GetUsersInRoleAsync("Admin")).Id);
    }

    [Fact]
    public async Task B02_024_RoleChangeInvalidatesOnlyTargetSessions()
    {
        var target = await Member("target", "User");
        var other = await Member("other", "Editor");
        await AddSessions(target, target, other);
        var stamp = target.SecurityStamp;
        Assert.True((await Service.AssignUserRolesAsync(target.Id, new() { Roles = ["Editor"] })).Success);
        Assert.NotEqual(stamp, target.SecurityStamp);
        Assert.Equal(other.Id, (await Db.RefreshTokens.SingleAsync()).UserId);
    }
}
