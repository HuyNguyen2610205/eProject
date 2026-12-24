using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using GiveAid.IntegrationTests.Batch04;
using GiveAid.IntegrationTests.Fixtures;
using Microsoft.EntityFrameworkCore;
using Identity.Api.Data.Entities;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.DependencyInjection;

namespace GiveAid.IntegrationTests.Batch10;

[Collection("GiveAidIntegration")]
public sealed partial class AccountTests(GiveAidPlatformFixture platform) : GatewayCase(platform)
{
    private const string Auth = "/api/auth/";
    private const string Profile = Auth + "profile";
    private const string Resend = "resend-verification-email";
    private const string NextPassword = "Updated-Fixture9!";
    private readonly string _email = $"b10-{Guid.NewGuid():N}@example.test";
    private readonly AsyncServiceScope _scope = platform.IdentityFactory.Services.CreateAsyncScope();
    private UserManager<ApplicationUser> Manager => _scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();

    public override async Task DisposeAsync()
    {
        try { await Db.Users.Where(u => u.Email == _email).ExecuteDeleteAsync(); }
        finally
        {
            await _scope.DisposeAsync();
            await base.DisposeAsync();
        }
    }

    private Task<HttpResponseMessage> Register(string name = "Fixture Member", string? occupation = null,
        string? confirmation = null, string? email = null) => Guest().PostAsJsonAsync(Auth + "register",
        new { fullName = name, email = email ?? _email, password = Password, confirmPassword = confirmation, occupation });

    private async Task<ApplicationUser> Unconfirmed()
    {
        var member = await Account();
        member.EmailConfirmed = false;
        await Db.SaveChangesAsync();
        return member;
    }

    private Task<HttpResponseMessage> Verify(Guid userId, string token) =>
        Guest().PostAsJsonAsync(Auth + "verify-email", new { userId, token });

    private Task<HttpResponseMessage> Reset(string email, string token, string confirmation = NextPassword) =>
        Guest().PostAsJsonAsync(Auth + "reset-password", new { email, token, newPassword = NextPassword, confirmNewPassword = confirmation });

    private Task<int> Sessions(Guid id) =>
        Db.RefreshTokens.CountAsync(t => t.UserId == id && !t.IsRevoked && !t.IsUsed && t.ExpiryDate > DateTime.UtcNow);

    private async Task<string> PublicMessage(string action, string email)
    {
        var data = await Data(Guest().PostAsJsonAsync(Auth + action, new { email }));
        var message = Assert.Single(data.EnumerateObject());
        Assert.Equal("message", message.Name);
        return Assert.IsType<string>(message.Value.GetString());
    }

    [Fact]
    public async Task B10_025_RegistrationTrimsVietnameseOccupationAndRequiresVerification()
    {
        var data = await Data(Register("  Hà An  ", "  Giáo viên  "));
        var id = data.GetProperty("userId").GetGuid();
        Assert.True(data.GetProperty("requiresEmailVerification").GetBoolean());
        Assert.Equal("Hà An", data.GetProperty("fullName").GetString());
        Assert.True(await Db.Users.AnyAsync(u => u.Id == id && u.Occupation == "Giáo viên" && !u.EmailConfirmed));
        Assert.True(await InRole(id, "User"));
        Assert.Equal(0, await Sessions(id));
    }

    [Fact]
    public async Task B10_026_RegistrationRejectsMismatchedConfirmationBeforeInsert()
    {
        await Status(HttpStatusCode.BadRequest, Register(confirmation: NextPassword));
        Assert.False(await Db.Users.AnyAsync(u => u.Email == _email));
    }

    [Fact]
    public async Task B10_027_RegistrationRejectsOccupationBeyondStorageLimit()
    {
        await Status(HttpStatusCode.BadRequest, Register(occupation: new string('a', 201)));
        Assert.False(await Db.Users.AnyAsync(u => u.Email == _email));
    }

    [Fact]
    public async Task B10_028_CaseVariantRegistrationPreservesExistingAccount()
    {
        var member = await Account();
        await Status(HttpStatusCode.BadRequest, Register("Different", email: member.Email!.ToUpperInvariant()));
        var saved = await Db.Users.AsNoTracking().SingleAsync(u => u.NormalizedEmail == member.NormalizedEmail);
        Assert.Equal(member.Id, saved.Id);
        Assert.True(saved.EmailConfirmed);
        Assert.Equal(member.FullName, saved.FullName);
    }

    [Fact]
    public async Task B10_029_ConcurrentRegistrationCreatesOnlyOneMember()
    {
        var responses = await Task.WhenAll(Register(), Register());
        try
        {
            Assert.Single(responses, r => r.StatusCode == HttpStatusCode.OK);
            Assert.Single(responses, r => r.StatusCode == HttpStatusCode.BadRequest);
            var saved = await Db.Users.SingleAsync(u => u.Email == _email);
            Assert.True(await InRole(saved.Id, "User"));
        }
        finally { foreach (var response in responses) response.Dispose(); }
    }

    [Fact]
    public async Task B10_030_EmptyVerificationIdentityCannotConfirmPendingAccount()
    {
        var user = await Unconfirmed();
        await Status(HttpStatusCode.BadRequest, Verify(Guid.Empty, await Manager.GenerateEmailConfirmationTokenAsync(user)));
        Assert.False(await Db.Users.AnyAsync(u => u.Id == user.Id && u.EmailConfirmed));
    }

    [Fact]
    public async Task B10_031_DeletedAccountVerificationLinkReturnsClientError()
    {
        var user = await Unconfirmed();
        var token = await Manager.GenerateEmailConfirmationTokenAsync(user);
        await Db.Users.Where(u => u.Id == user.Id).ExecuteDeleteAsync();
        await Status(HttpStatusCode.BadRequest, Verify(user.Id, token));
    }

    [Fact]
    public async Task B10_032_VerificationAfterDeactivationPreservesPendingState()
    {
        var user = await Unconfirmed();
        var token = await Manager.GenerateEmailConfirmationTokenAsync(user);
        user.IsActive = false;
        await Db.SaveChangesAsync();
        await Status(HttpStatusCode.BadRequest, Verify(user.Id, token));
        Assert.True(await Db.Users.AnyAsync(u => u.Id == user.Id && !u.EmailConfirmed && !u.IsActive));
    }

    [Fact]
    public async Task B10_033_ConfirmedAccountCanStartFirstSessionWithExistingRole()
    {
        var user = await Unconfirmed();
        await Data(Verify(user.Id, await Manager.GenerateEmailConfirmationTokenAsync(user)));
        Assert.Equal(0, await Sessions(user.Id));
        var profile = await Data((await Login(user)).GetAsync(Profile));
        Assert.Contains(profile.GetProperty("roles").EnumerateArray(), r => r.GetString() == "User");
    }

    [Fact]
    public async Task B10_034_ResendToPendingAccountDoesNotDiscloseVerificationData()
    {
        var user = await Unconfirmed();
        Assert.Equal(await PublicMessage(Resend, _email), await PublicMessage(Resend, user.Email!));
        Assert.False(await Db.Users.AnyAsync(u => u.Id == user.Id && u.EmailConfirmed));
    }

    [Fact]
    public async Task B10_035_ResendDoesNotReactivateDisabledMember()
    {
        var user = await Unconfirmed();
        user.IsActive = false;
        await Db.SaveChangesAsync();
        Assert.Equal(await PublicMessage(Resend, _email), await PublicMessage(Resend, user.Email!));
        Assert.False(await Db.Users.AnyAsync(u => u.Id == user.Id && u.IsActive));
    }

    [Fact]
    public async Task B10_036_ForgotPasswordDoesNotEndCurrentSessionBeforeReset()
    {
        var user = await Account();
        await Login(user);
        Assert.Equal(await PublicMessage("forgot-password", _email), await PublicMessage("forgot-password", user.Email!));
        Assert.Equal(1, await Sessions(user.Id));
    }

    [Fact]
    public async Task B10_037_DisabledAccountRecoveryKeepsGenericResponse()
    {
        var user = await Account();
        user.IsActive = false;
        await Db.SaveChangesAsync();
        Assert.Equal(await PublicMessage("forgot-password", _email), await PublicMessage("forgot-password", user.Email!));
        Assert.False(await Db.Users.AnyAsync(u => u.Id == user.Id && u.IsActive));
    }

    [Fact]
    public async Task B10_038_ResetAfterAccountDeletionCannotRecreateMember()
    {
        var user = await Account();
        var token = await Manager.GeneratePasswordResetTokenAsync(user);
        await Db.Users.Where(u => u.Id == user.Id).ExecuteDeleteAsync();
        await Status(HttpStatusCode.BadRequest, Reset(user.Email!, token));
        Assert.False(await Db.Users.AnyAsync(u => u.Id == user.Id));
    }

    [Fact]
    public async Task B10_039_AccountDisabledAfterResetRequestKeepsCredentials()
    {
        var user = await Account();
        var token = await Manager.GeneratePasswordResetTokenAsync(user);
        user.IsActive = false;
        await Db.SaveChangesAsync();
        await Status(HttpStatusCode.BadRequest, Reset(user.Email!, token));
        Assert.True(await Db.Users.AnyAsync(u => u.Id == user.Id && u.SecurityStamp == user.SecurityStamp && !u.IsActive));
    }

    [Fact]
    public async Task B10_040_ResetConfirmationMismatchDoesNotConsumeValidLink()
    {
        var user = await Account();
        var token = await Manager.GeneratePasswordResetTokenAsync(user);
        await Status(HttpStatusCode.BadRequest, Reset(user.Email!, token, Password));
        await Data(Reset(user.Email!, token));
        Assert.False(await Db.Users.AnyAsync(u => u.Id == user.Id && u.SecurityStamp == user.SecurityStamp));
    }

    [Fact]
    public async Task B10_041_ResetRevokesBothDevicesButKeepsOtherMemberSignedIn()
    {
        var user = await Account();
        var other = await Account();
        await Login(user);
        await Login(user);
        await Login(other);
        Assert.Equal(2, await Sessions(user.Id));
        await Data(Reset(user.Email!, await Manager.GeneratePasswordResetTokenAsync(user)));
        Assert.Equal(0, await Sessions(user.Id));
        Assert.Equal(1, await Sessions(other.Id));
    }

    [Fact]
    public async Task B10_042_SecondUseOfResetLinkPreservesNewSession()
    {
        var user = await Account();
        var token = await Manager.GeneratePasswordResetTokenAsync(user);
        await Data(Reset(user.Email!, token));
        await Data(Guest().PostAsJsonAsync(Auth + "login", new { user.Email, password = NextPassword }));
        await Status(HttpStatusCode.BadRequest, Reset(user.Email!, token));
        Assert.Equal(1, await Sessions(user.Id));
    }
}
