using System.Net;
using System.Net.Http.Json;
using GiveAid.IntegrationTests.Fixtures;
using Microsoft.EntityFrameworkCore;

namespace GiveAid.IntegrationTests.Batch04;

[Collection("GiveAidIntegration")]
public class ProfileGatewayTests(GiveAidPlatformFixture platform) : GatewayCase(platform)
{

    private const string Profile = "/api/auth/profile";

    [Fact]
    public Task B04_043_GuestCannotReadProfile() =>
        Status(HttpStatusCode.Unauthorized, Guest().GetAsync(Profile));

    [Fact]
    public async Task B04_044_PhilanthropistProfileReturnsMembershipWithoutCredentials()
    {
        var owner = await Account("Philanthropist");
        var data = await Data((await Login(owner)).GetAsync(Profile));
        Assert.Equal(owner.Id, data.GetProperty("userId").GetGuid());
        Assert.Contains(data.GetProperty("roles").EnumerateArray(), r => r.GetString() == "Philanthropist");
        Assert.False(data.TryGetProperty("passwordHash", out _));
        Assert.False(data.TryGetProperty("securityStamp", out _));
    }

    [Fact]
    public async Task B04_045_ProfileUpdateCannotReplaceConfirmedEmail()
    {
        var owner = await Account();
        await Data((await Login(owner)).PutAsJsonAsync(Profile, new { fullName = "Test Member", email = "other@example.test" }));
        var saved = await Db.Users.AsNoTracking().SingleAsync(u => u.Id == owner.Id);
        Assert.Equal(owner.Email, saved.Email);
        Assert.True(saved.EmailConfirmed);
    }

    [Fact]
    public async Task B04_046_BlankDisplayNameRejectedWithoutDataLoss()
    {
        var owner = await Account();
        await Status(HttpStatusCode.BadRequest, (await Login(owner)).PutAsJsonAsync(Profile, new { fullName = "  " }));
        Assert.True(await Db.Users.AnyAsync(u => u.Id == owner.Id && u.FullName == owner.FullName));
    }

    [Fact]
    public async Task B04_047_InvalidPhoneBlocksEntireProfileUpdate()
    {
        var owner = await Account();
        await Status(HttpStatusCode.BadRequest, (await Login(owner)).PutAsJsonAsync(Profile, new { fullName = "Updated", phoneNumber = "123xyz" }));
        Assert.True(await Db.Users.AnyAsync(u => u.Id == owner.Id && u.FullName == owner.FullName && u.PhoneNumber == null));
    }

    [Fact]
    public async Task B04_048_UnicodeNameTrimmedAndPersistedAcrossSessions()
    {
        var owner = await Account();
        await Data((await Login(owner)).PutAsJsonAsync(Profile, new { fullName = "  Nguyễn Đỗ Hà  " }));
        var data = await Data((await Login(owner)).GetAsync(Profile));
        Assert.Equal("Nguyễn Đỗ Hà", data.GetProperty("fullName").GetString());
    }

    [Fact]
    public async Task B04_049_OmittedAvatarPreservesExistingImage()
    {
        var owner = await Account();
        owner.AvatarUrl = "https://example.test/original.png";
        await Db.SaveChangesAsync();
        await Data((await Login(owner)).PutAsJsonAsync(Profile, new { fullName = "New Name" }));
        Assert.True(await Db.Users.AnyAsync(u => u.Id == owner.Id && u.AvatarUrl == owner.AvatarUrl));
    }

    [Fact]
    public async Task B04_050_ExplicitNullClearsAvatar()
    {
        var owner = await Account();
        owner.AvatarUrl = "https://example.test/original.png";
        await Db.SaveChangesAsync();
        await Data((await Login(owner)).PutAsJsonAsync(Profile, new { fullName = owner.FullName, avatarUrl = (string?)null }));
        Assert.True(await Db.Users.AnyAsync(u => u.Id == owner.Id && u.AvatarUrl == null));
    }
}
