using System.Security.Claims;
using GiveAid.Shared;
using Identity.Api.Configurations;
using Identity.Api.Controllers;
using Identity.Api.DTOs.Requests;
using Identity.Api.DTOs.Responses;
using Identity.Api.Services.Interfaces;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Moq;

namespace GiveAid.Tests.Batch17;

public class IdentityTests
{
    private readonly Mock<IAuthService> _service = new(MockBehavior.Strict);
    private readonly AuthController _controller;

    public IdentityTests()
    {
        var cookies = new Mock<ICsrfTokenService>();
        cookies.SetupGet(c => c.RefreshCookieName).Returns("refresh");
        cookies.SetupGet(c => c.CsrfCookieName).Returns("csrf");
        cookies.Setup(c => c.GenerateToken()).Returns("new-csrf");
        cookies.Setup(c => c.BuildCsrfCookieOptions(It.IsAny<HttpContext>())).Returns(() => new CookieOptions());
        cookies.Setup(c => c.BuildRefreshCookieOptions(It.IsAny<HttpContext>(), It.IsAny<DateTime?>()))
            .Returns((HttpContext _, DateTime? expiry) => new CookieOptions { Expires = expiry });
        _controller = new AuthController(_service.Object, cookies.Object)
        {
            ControllerContext = new ControllerContext { HttpContext = new DefaultHttpContext() }
        };
    }

    private void AssertCookiesRemoved()
    {
        var headers = _controller.Response.GetTypedHeaders().SetCookie;
        Assert.Equal(3, headers.Count);
        Assert.All(headers, c => Assert.True(c.Expires <= DateTimeOffset.UtcNow));
    }

    [Fact]
    public async Task B17_035_IncompleteLoginResponseCannotEstablishSession()
    {
        var request = new LoginRequest();
        _service.Setup(s => s.LoginAsync(request, null)).ReturnsAsync(new ApiResponse<AuthResponse> { Success = true });
        Assert.IsType<BadRequestObjectResult>(await _controller.Login(request));
        Assert.Equal(0, _controller.Response.Headers.SetCookie.Count);
    }

    [Fact]
    public async Task B17_036_RefreshWithoutCookieDoesNotCallService()
    {
        Assert.IsType<UnauthorizedObjectResult>(await _controller.RefreshToken(new RefreshTokenRequest { AccessToken = "old" }));
        _service.VerifyNoOtherCalls();
    }

    [Fact]
    public async Task B17_037_RefreshWithoutSessionDataClearsStaleCookies()
    {
        _controller.Request.Headers.Cookie = "refresh=old";
        _service.Setup(s => s.RefreshTokenAsync("old", null, null))
            .ReturnsAsync(new ApiResponse<AuthResponse> { Success = true });
        Assert.IsType<UnauthorizedObjectResult>(await _controller.RefreshToken());
        AssertCookiesRemoved();
    }

    [Fact]
    public async Task B17_038_RememberedRotationKeepsExpiryAndUpdatesCsrf()
    {
        _controller.Request.Headers.Cookie = "refresh=old; giveaid_remember=1";
        var expiry = new DateTime(2090, 4, 1, 0, 0, 0, DateTimeKind.Utc);
        var session = new AuthResponse { RefreshToken = "rotated", RefreshTokenExpiresAt = expiry };
        _service.Setup(s => s.RefreshTokenAsync("old", "access", null)).ReturnsAsync(ApiResponse<AuthResponse>.Ok(session));
        Assert.IsType<OkObjectResult>(await _controller.RefreshToken(new RefreshTokenRequest { AccessToken = "access" }));
        var headers = _controller.Response.GetTypedHeaders().SetCookie;
        Assert.Contains(headers, c => c.Name == "refresh" && c.Value == "rotated" && c.Expires == expiry);
        Assert.Contains(headers, c => c.Name == "giveaid_remember" && c.Value == "1" && c.Expires == expiry);
        Assert.Contains(headers, c => c.Name == "csrf" && c.Value == session.CsrfToken);
    }

    [Fact]
    public async Task B17_039_LogoutPrefersBrowserSessionOverLegacyBody()
    {
        _controller.Request.Headers.Cookie = "refresh=browser";
        _service.Setup(s => s.RevokeTokenAsync("browser", null)).ReturnsAsync(ApiResponse<bool>.Ok(true));
        Assert.IsType<OkObjectResult>(await _controller.Logout(new LogoutRequest { RefreshToken = "legacy" }));
        _service.Verify(s => s.RevokeTokenAsync("browser", null), Times.Once);
        AssertCookiesRemoved();
    }

    [Fact]
    public async Task B17_040_SubjectOnlyLogoutAllRevokesTheResolvedAccount()
    {
        var id = Guid.NewGuid();
        _controller.HttpContext.User = new ClaimsPrincipal(new ClaimsIdentity([new Claim("sub", id.ToString())], "test"));
        _service.Setup(s => s.RevokeAllTokensAsync(id, null)).ReturnsAsync(ApiResponse<bool>.Ok(true));
        Assert.IsType<OkObjectResult>(await _controller.LogoutAll());
        _service.Verify(s => s.RevokeAllTokensAsync(id, null), Times.Once);
        AssertCookiesRemoved();
    }

    [Fact]
    public async Task B17_041_RevocationWithoutTokenStillClearsLocalSession()
    {
        Assert.IsType<BadRequestObjectResult>(await _controller.RevokeToken());
        AssertCookiesRemoved();
        _service.VerifyNoOtherCalls();
    }

    [Fact]
    public async Task B17_042_FailedLegacyRevocationPropagatesFailureAndClearsCookies()
    {
        _service.Setup(s => s.RevokeTokenAsync("legacy", null)).ReturnsAsync(ApiResponse<bool>.Fail("expired"));
        var result = await _controller.RevokeToken(new LogoutRequest { RefreshToken = "legacy" });
        var rejected = Assert.IsType<BadRequestObjectResult>(result);
        Assert.Equal("expired", Assert.IsType<ApiResponse<bool>>(rejected.Value).Message);
        AssertCookiesRemoved();
    }
}
