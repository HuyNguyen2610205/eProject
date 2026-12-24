using System.Net;
using System.Net.Http.Json;
using Microsoft.EntityFrameworkCore;

namespace GiveAid.IntegrationTests.Batch10;

public sealed partial class AccountTests
{
    [Fact]
    public async Task B10_043_ProfileReadAfterDeletionReturnsNotFound()
    {
        var user = await Account();
        var client = await Login(user);
        await Db.Users.Where(u => u.Id == user.Id).ExecuteDeleteAsync();
        await Status(HttpStatusCode.NotFound, client.GetAsync(Profile));
    }

    [Fact]
    public async Task B10_044_DeletedMemberCannotRecreateProfileBySavingOldForm()
    {
        var user = await Account();
        var client = await Login(user);
        await Db.Users.Where(u => u.Id == user.Id).ExecuteDeleteAsync();
        await Status(HttpStatusCode.BadRequest, client.PutAsJsonAsync(Profile, new { fullName = "Updated" }));
        Assert.False(await Db.Users.AnyAsync(u => u.Id == user.Id));
    }

    [Fact]
    public async Task B10_045_DeactivatedMemberCannotWriteProfile()
    {
        var user = await Account();
        var client = await Login(user);
        user.IsActive = false;
        await Db.SaveChangesAsync();
        await Status(HttpStatusCode.BadRequest, client.PutAsJsonAsync(Profile, new { fullName = "Updated" }));
        Assert.True(await Db.Users.AnyAsync(u => u.Id == user.Id && u.FullName == user.FullName));
    }

    [Fact]
    public async Task B10_046_DisabledMemberCannotChangePasswordInExistingSession()
    {
        var user = await Account();
        var client = await Login(user);
        user.IsActive = false;
        await Db.SaveChangesAsync();
        await Status(HttpStatusCode.BadRequest, client.PostAsJsonAsync(Auth + "change-password",
            new { currentPassword = Password, newPassword = NextPassword, confirmNewPassword = NextPassword }));
        Assert.True(await Db.Users.AnyAsync(u => u.Id == user.Id && u.SecurityStamp == user.SecurityStamp));
    }

    [Fact]
    public async Task B10_047_ProfileAcceptsMaxLengthFieldsAndInternationalPhone()
    {
        var user = await Account();
        var client = await Login(user);
        var fullName = new string('Đ', 100);
        var occupation = new string('ê', 200);
        var phoneNumber = "+123456789012345";
        await Data(client.PutAsJsonAsync(Profile, new { fullName, occupation, phoneNumber }));
        var saved = await Db.Users.AsNoTracking().SingleAsync(u => u.Id == user.Id);
        Assert.Equal(fullName, saved.FullName);
        Assert.Equal(occupation, saved.Occupation);
        Assert.Equal(phoneNumber, saved.PhoneNumber);
    }

    [Fact]
    public async Task B10_048_InvalidAvatarRejectsOtherValidProfileChanges()
    {
        var user = await Account();
        var client = await Login(user);
        await Status(HttpStatusCode.BadRequest, client.PutAsJsonAsync(Profile, new { fullName = "Updated", avatarUrl = "invalid url" }));
        Assert.True(await Db.Users.AnyAsync(u => u.Id == user.Id && u.FullName == user.FullName && u.AvatarUrl == null));
    }

    [Fact]
    public async Task B10_049_ClearOccupationAndPhonePreservesAvatar()
    {
        var user = await Account();
        user.PhoneNumber = "12345678";
        user.Occupation = "Teacher";
        user.AvatarUrl = "https://example.test/avatar.png";
        await Db.SaveChangesAsync();
        var client = await Login(user);
        await Data(client.PutAsJsonAsync(Profile, new { user.FullName, occupation = "  ", phoneNumber = "" }));
        Assert.True(await Db.Users.AnyAsync(u => u.Id == user.Id && u.PhoneNumber == null && u.Occupation == null && u.AvatarUrl == user.AvatarUrl));
    }

    [Fact]
    public async Task B10_050_ProfileEditLeavesOtherDeviceSignedIn()
    {
        var user = await Account("Philanthropist");
        var first = await Login(user);
        var second = await Login(user);
        await Data(first.PutAsJsonAsync(Profile, new { user.FullName, occupation = "  Teacher  " }));
        var profile = await Data(second.GetAsync(Profile));
        Assert.Equal("Teacher", profile.GetProperty("occupation").GetString());
        Assert.Equal(2, await Sessions(user.Id));
    }
}
