using System.Security.Claims;
using Identity.Api.Extensions;

namespace GiveAid.Tests.Batch02;

public class CurrentUserTests
{
    private static ClaimsPrincipal Principal(params Claim[] claims) => new(new ClaimsIdentity(claims, "Test"));

    [Fact]
    public void B02_045_StandardIdentifierWinsWhenSubjectDiffers()
    {
        var id = Guid.NewGuid();
        var user = Principal(new Claim("sub", Guid.NewGuid().ToString()), new Claim(ClaimTypes.NameIdentifier, id.ToString()));
        Assert.Equal(id, user.GetUserId());
    }

    [Fact]
    public void B02_046_SubjectOnlyIdentitySupportsRawEmailClaim()
    {
        var id = Guid.NewGuid();
        var user = Principal(new Claim("sub", id.ToString()), new Claim("email", "raw@example.test"));
        Assert.Equal(id, user.GetUserId());
        Assert.Equal("raw@example.test", user.GetUserEmail());
    }

    [Fact]
    public void B02_047_MalformedIdentifierDoesNotResolveAnAccountFromEmail()
    {
        var user = Principal(new Claim(ClaimTypes.NameIdentifier, "invalid"), new Claim(ClaimTypes.Email, "one@example.test"));
        Assert.Null(user.GetUserId());
        Assert.Equal("one@example.test", user.GetUserEmail());
    }

    [Fact]
    public void B02_048_CombinesRoleClaimsAcrossIdentitiesWithoutCaseDuplicates()
    {
        var user = Principal(new Claim(ClaimTypes.Role, "User"));
        user.AddIdentity(new ClaimsIdentity(new[] { new Claim(ClaimTypes.Role, "USER"), new Claim(ClaimTypes.Role, "Philanthropist") }));
        Assert.Equal(new[] { "User", "Philanthropist" }, user.GetUserRoles());
    }

    [Fact]
    public void B02_049_PermissionRequiresExactCodeAndDoesNotTreatRoleAsGrant()
    {
        var user = Principal(new Claim(ClaimTypes.Role, "users.edit"), new Claim("permission", "users.view"),
            new Claim("permission", "USERS.VIEW"));
        Assert.Equal("users.view", Assert.Single(user.GetUserPermissions()));
        Assert.True(user.HasPermission("Users.View"));
        Assert.False(user.HasPermission("users"));
        Assert.False(user.HasPermission("users.edit"));
    }

    [Fact]
    public void B02_050_AnonymousPrincipalHasNoImplicitGrants()
    {
        var user = new ClaimsPrincipal();
        Assert.Null(user.GetUserId());
        Assert.Null(user.GetUserEmail());
        Assert.Empty(user.GetUserRoles());
        Assert.Empty(user.GetUserPermissions());
        Assert.False(user.HasPermission("admin"));
        Assert.False(Principal(new Claim("permission", " ")).HasPermission(" "));
    }
}
