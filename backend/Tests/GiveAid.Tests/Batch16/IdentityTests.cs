using System.Security.Claims;
using GiveAid.Shared;
using Identity.Api.Configurations;
using Identity.Api.Controllers;
using Identity.Api.DTOs.Requests;
using Identity.Api.DTOs.Responses;
using Identity.Api.Middlewares;
using Identity.Api.Services.Interfaces;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging.Abstractions;
using Moq;

namespace GiveAid.Tests.Batch16;

public class IdentityTests
{
    private static async Task<ClaimsPrincipal> ForwardAsync(DefaultHttpContext context)
    {
        ClaimsPrincipal? observed = null;
        var middleware = new GatewayHeaderAuthenticationMiddleware(ctx =>
        {
            Assert.Null(observed);
            observed = ctx.User;
            return Task.CompletedTask;
        }, NullLogger<GatewayHeaderAuthenticationMiddleware>.Instance);
        await middleware.InvokeAsync(context);
        return Assert.IsType<ClaimsPrincipal>(observed);
    }

    [Fact]
    public async Task B16_031_BlankUserIdLeavesRoleMetadataUnauthenticated()
    {
        var context = new DefaultHttpContext();
        context.Request.Headers["X-User-Id"] = " ";
        context.Request.Headers["X-User-Roles"] = "Member";
        var user = await ForwardAsync(context);
        Assert.Empty(user.Claims);
        Assert.False(user.Identity?.IsAuthenticated);
    }

    [Fact]
    public async Task B16_032_SubjectAndIdentifierAgreeForAnEmptyPrincipal()
    {
        var context = new DefaultHttpContext { User = new ClaimsPrincipal() };
        var id = Guid.NewGuid().ToString();
        context.Request.Headers["X-User-Id"] = $" {id} ";
        var user = await ForwardAsync(context);
        Assert.True(user.Identity?.IsAuthenticated);
        Assert.Equal(id, user.FindFirstValue("sub"));
        Assert.Equal(id, user.FindFirstValue(ClaimTypes.NameIdentifier));
        Assert.Null(user.FindFirst(ClaimTypes.Email));
    }

    [Fact]
    public async Task B16_033_EmailIsTrimmedForBothClaimConventions()
    {
        var context = new DefaultHttpContext();
        context.Request.Headers["X-User-Id"] = Guid.NewGuid().ToString();
        context.Request.Headers["X-User-Email"] = " member@example.test ";
        var user = await ForwardAsync(context);
        Assert.Equal("member@example.test", user.FindFirstValue("email"));
        Assert.Equal("member@example.test", user.FindFirstValue(ClaimTypes.Email));
    }

    [Fact]
    public async Task B16_034_MultipleRolesIgnoreEmptySegments()
    {
        var context = new DefaultHttpContext();
        context.Request.Headers["X-User-Id"] = Guid.NewGuid().ToString();
        context.Request.Headers["X-User-Roles"] = " Member, ,Philanthropist,";
        var user = await ForwardAsync(context);
        Assert.True(user.IsInRole("Member"));
        Assert.True(user.IsInRole("Philanthropist"));
        Assert.Equal(2, user.FindAll(ClaimTypes.Role).Count());
    }

    [Fact]
    public async Task B16_035_PermissionsAreNotRolesAndBlankContactIsOmitted()
    {
        var context = new DefaultHttpContext();
        context.Request.Headers["X-User-Id"] = Guid.NewGuid().ToString();
        context.Request.Headers["X-User-Email"] = " ";
        context.Request.Headers["X-User-Roles"] = " ";
        context.Request.Headers["X-User-Permissions"] = "read, , edit ";
        var user = await ForwardAsync(context);
        Assert.Equal(new[] { "read", "edit" }, user.FindAll("permission").Select(c => c.Value));
        Assert.Empty(user.FindAll(ClaimTypes.Role));
        Assert.Null(user.FindFirst("email"));
    }

    [Fact]
    public async Task B16_036_ExistingAuthenticatedPrincipalIsPreserved()
    {
        var original = new ClaimsPrincipal(new ClaimsIdentity(new[] { new Claim("sub", "original") }, "Bearer"));
        var context = new DefaultHttpContext { User = original };
        context.Request.Headers["X-User-Id"] = Guid.NewGuid().ToString();
        context.Request.Headers["X-User-Permissions"] = "read";
        Assert.Same(original, await ForwardAsync(context));
        Assert.Single(original.Claims);
    }

    private readonly Mock<IAuthService> auth = new(MockBehavior.Strict);
    private AuthController Controller(params Claim[] claims) => new(auth.Object, Mock.Of<ICsrfTokenService>())
    {
        ControllerContext = new ControllerContext
        {
            HttpContext = new DefaultHttpContext { User = new ClaimsPrincipal(new ClaimsIdentity(claims, "Test")) }
        }
    };

    [Fact]
    public async Task B16_037_ProfileFallsBackToSubjectAndReportsMissingMember()
    {
        var id = Guid.NewGuid();
        auth.Setup(x => x.GetProfileAsync(id)).ReturnsAsync(ApiResponse<UserProfileResponse>.Fail("Missing"));
        var result = await Controller(new Claim("sub", id.ToString())).GetProfile();
        Assert.IsType<NotFoundObjectResult>(result);
        auth.Verify(x => x.GetProfileAsync(id), Times.Once);
    }

    [Fact]
    public async Task B16_038_ProfileWriteRejectsMalformedIdentityBeforeServiceCall()
    {
        var controller = Controller(new Claim(ClaimTypes.NameIdentifier, "invalid"));
        Assert.IsType<UnauthorizedObjectResult>(await controller.UpdateProfile(new UpdateProfileRequest()));
        auth.VerifyNoOtherCalls();
    }

    [Fact]
    public async Task B16_039_ChangePasswordRequiresAnAccountIdentifier()
    {
        Assert.IsType<UnauthorizedObjectResult>(await Controller().ChangePassword(new ChangePasswordRequest()));
        auth.VerifyNoOtherCalls();
    }

    [Fact]
    public async Task B16_040_LogoutAllWithInvalidSubjectDoesNotClearOtherSessions()
    {
        var controller = Controller(new Claim("sub", "invalid"));
        Assert.IsType<UnauthorizedObjectResult>(await controller.LogoutAll());
        auth.VerifyNoOtherCalls();
        Assert.False(controller.Response.Headers.ContainsKey("Set-Cookie"));
    }
}
