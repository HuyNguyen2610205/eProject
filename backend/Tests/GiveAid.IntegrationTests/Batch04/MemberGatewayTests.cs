using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using GiveAid.IntegrationTests.Fixtures;
using Microsoft.EntityFrameworkCore;

namespace GiveAid.IntegrationTests.Batch04;

[Collection("GiveAidIntegration")]
public class MemberGatewayTests(GiveAidPlatformFixture platform) : GatewayCase(platform)
{

    private const string Directory = "/api/users";

    [Fact]
    public Task B04_033_GuestCannotListMembers() =>
        Status(HttpStatusCode.Unauthorized, Guest().GetAsync(Directory));

    [Fact]
    public async Task B04_034_MemberCannotUseAdminDetailEvenForSelf()
    {
        var account = await Account();
        await Status(HttpStatusCode.Forbidden, (await Login(account)).GetAsync($"{Directory}/{account.Id}"));
    }

    [Fact]
    public async Task B04_035_PhilanthropistCannotLockMember()
    {
        var target = await Account();
        var client = await Login(await Account("Philanthropist"));
        await Status(HttpStatusCode.Forbidden, client.PutAsync($"{Directory}/{target.Id}/lock", null));
        Assert.True(await Db.Users.AnyAsync(u => u.Id == target.Id && u.IsActive && u.LockoutEnd == null));
    }

    [Fact]
    public async Task B04_036_AdminReadsMissingMemberAsNotFound() =>
        await Status(HttpStatusCode.NotFound, (await Admin()).GetAsync($"{Directory}/{Guid.NewGuid()}"));

    [Fact]
    public async Task B04_037_DirectoryNormalizesPaginationBeforeQuery()
    {
        var result = await Data((await Admin()).GetAsync($"{Directory}?page=-1&pageSize=101"));
        Assert.Equal(1, result.GetProperty("page").GetInt32());
        Assert.Equal(100, result.GetProperty("pageSize").GetInt32());
        Assert.NotEmpty(result.GetProperty("items").EnumerateArray());
    }

    [Fact]
    public async Task B04_038_ExpiredLockIncludedInUnlockedSearch()
    {
        var member = await Account();
        member.LockoutEnd = DateTimeOffset.UtcNow.AddHours(-1);
        await Db.SaveChangesAsync();
        var result = await Data((await Admin()).GetAsync($"{Directory}?search=%20{member.Email}%20&isLocked=false&isActive=true"));
        var row = Assert.Single(result.GetProperty("items").EnumerateArray());
        Assert.Equal(member.Id, row.GetProperty("id").GetGuid());
        Assert.False(row.GetProperty("isLockedOut").GetBoolean());
    }

    [Fact]
    public async Task B04_039_AdminCannotLockOwnAccount()
    {
        var admin = await Account("Admin");
        var client = await Login(admin);
        await Status(HttpStatusCode.BadRequest, client.PutAsync($"{Directory}/{admin.Id}/lock", null));
        await Data(client.GetAsync($"{Directory}/{admin.Id}"));
    }

    [Fact]
    public async Task B04_040_AdminCannotLockAnotherAdmin()
    {
        var peer = await Account("Admin");
        await Status(HttpStatusCode.BadRequest, (await Admin()).PutAsync($"{Directory}/{peer.Id}/lock?days=1", null));
        Assert.True(await Db.Users.AnyAsync(u => u.Id == peer.Id && u.IsActive && u.LockoutEnd == null));
    }

    [Fact]
    public async Task B04_041_NegativeLockDurationMustNotDeactivateAccount()
    {
        var member = await Account();
        using var response = await (await Admin()).PutAsync($"{Directory}/{member.Id}/lock?days=-1", null);
        var saved = await Db.Users.AsNoTracking().SingleAsync(u => u.Id == member.Id);
        Assert.True(response.StatusCode == HttpStatusCode.BadRequest && saved.IsActive && saved.LockoutEnd == null,
            $"HTTP {(int)response.StatusCode}, active={saved.IsActive}, expired={saved.LockoutEnd < DateTimeOffset.UtcNow}");
    }

    [Fact]
    public async Task B04_042_UnlockClearsFailedLoginCounter()
    {
        var member = await Account();
        member.AccessFailedCount = 4;
        member.LockoutEnd = DateTimeOffset.UtcNow.AddMinutes(10);
        await Db.SaveChangesAsync();
        await Data((await Admin()).PutAsync($"{Directory}/{member.Id}/unlock", null));
        var saved = await Db.Users.AsNoTracking().SingleAsync(u => u.Id == member.Id);
        Assert.Equal(0, saved.AccessFailedCount);
        Assert.Null(saved.LockoutEnd);
    }
}
