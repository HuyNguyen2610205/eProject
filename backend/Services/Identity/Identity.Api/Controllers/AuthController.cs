using System.Security.Claims;
using GiveAid.Shared.RateLimiting;
using Identity.Api.Configurations;
using Identity.Api.DTOs.Requests;
using Identity.Api.DTOs.Responses;
using Identity.Api.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace Identity.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class AuthController : ControllerBase
{
    private readonly IAuthService _authService;
    private readonly ICsrfTokenService _csrfTokenService;
    private readonly int _emailActionRetryAfterSeconds;

    public AuthController(
        IAuthService authService,
        ICsrfTokenService csrfTokenService,
        IConfiguration? configuration = null)
    {
        _authService = authService;
        _csrfTokenService = csrfTokenService;
        var windowMinutes = configuration?.GetValue<int?>("RateLimiting:EmailActionWindowMinutes") ?? 5;
        _emailActionRetryAfterSeconds = Math.Max(1, windowMinutes) * 60;
    }

    [HttpGet("csrf-token")]
    [AllowAnonymous]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status200OK)]
    public IActionResult GetCsrfToken()
    {
        var token = _csrfTokenService.GenerateToken();
        Response.Cookies.Append(_csrfTokenService.CsrfCookieName, token, _csrfTokenService.BuildCsrfCookieOptions(HttpContext));
        Response.Headers.CacheControl = "no-store";
        var hasRefreshCookie = !string.IsNullOrWhiteSpace(Request.Cookies[_csrfTokenService.RefreshCookieName]);
        return Ok(ApiResponse<object>.Ok(new { csrfToken = token, hasRefreshCookie }, "CSRF token đã được khởi tạo."));
    }

    [HttpPost("register")]
    [ProducesResponseType(typeof(ApiResponse<RegisterResponse>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<RegisterResponse>), StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> Register([FromBody] RegisterRequest request)
    {
        var result = await _authService.RegisterAsync(request);
        if (!result.Success)
        {
            return BadRequest(result);
        }

        return Ok(result);
    }

    [HttpPost("login")]
    [ProducesResponseType(typeof(ApiResponse<AuthResponse>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<AuthResponse>), StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> Login([FromBody] LoginRequest request)
    {
        var ipAddress = HttpContext.Connection.RemoteIpAddress?.ToString();
        var result = await _authService.LoginAsync(request, ipAddress);

        if (!result.Success || result.Data == null)
        {
            return BadRequest(result);
        }

        IssueAuthCookies(result.Data, request.RememberMe);
        return Ok(result);
    }

    [HttpPost("refresh-token")]
    [AllowAnonymous]
    [ValidateCookieCsrf]
    [ProducesResponseType(typeof(ApiResponse<AuthResponse>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<AuthResponse>), StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> RefreshToken([FromBody] RefreshTokenRequest? request = null)
    {
        var cookieRefreshToken = Request.Cookies[_csrfTokenService.RefreshCookieName];
        if (string.IsNullOrWhiteSpace(cookieRefreshToken))
        {
            return Unauthorized(ApiResponse<AuthResponse>.Fail("Không tìm thấy phiên làm mới (Refresh Cookie)."));
        }

        var ipAddress = HttpContext.Connection.RemoteIpAddress?.ToString();
        var result = await _authService.RefreshTokenAsync(cookieRefreshToken, request?.AccessToken, ipAddress);

        if (!result.Success || result.Data == null)
        {
            ClearAuthCookies();
            return Unauthorized(result);
        }

        IssueAuthCookies(result.Data, Request.Cookies[RememberCookie] == "1");
        return Ok(result);
    }

    [HttpPost("logout")]
    [AllowAnonymous]
    [ValidateCookieCsrf]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status200OK)]
    public async Task<IActionResult> Logout([FromBody] LogoutRequest? request = null)
    {
        var refreshToken = Request.Cookies[_csrfTokenService.RefreshCookieName] ?? request?.RefreshToken;
        var ipAddress = HttpContext.Connection.RemoteIpAddress?.ToString();

        if (!string.IsNullOrWhiteSpace(refreshToken))
        {
            await _authService.RevokeTokenAsync(refreshToken, ipAddress);
        }

        ClearAuthCookies();
        return Ok(ApiResponse<bool>.Ok(true, "Đăng xuất thành công."));
    }

    [HttpPost("logout-all")]
    [Authorize]
    [ValidateCookieCsrf]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> LogoutAll()
    {
        var userIdStr = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
        if (string.IsNullOrEmpty(userIdStr) || !Guid.TryParse(userIdStr, out var userId))
        {
            return Unauthorized(ApiResponse<bool>.Fail("Không xác định được danh tính người dùng."));
        }

        var ipAddress = HttpContext.Connection.RemoteIpAddress?.ToString();
        var result = await _authService.RevokeAllTokensAsync(userId, ipAddress);
        ClearAuthCookies();

        return Ok(result);
    }

    [HttpPost("revoke-token")]
    [AllowAnonymous]
    [ValidateCookieCsrf]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> RevokeToken([FromBody] LogoutRequest? request = null)
    {
        var refreshToken = Request.Cookies[_csrfTokenService.RefreshCookieName] ?? request?.RefreshToken;
        if (string.IsNullOrWhiteSpace(refreshToken))
        {
            ClearAuthCookies();
            return BadRequest(ApiResponse<bool>.Fail("RefreshToken không tồn tại."));
        }

        var ipAddress = HttpContext.Connection.RemoteIpAddress?.ToString();
        var result = await _authService.RevokeTokenAsync(refreshToken, ipAddress);
        ClearAuthCookies();

        if (!result.Success)
        {
            return BadRequest(result);
        }

        return Ok(result);
    }

    [HttpGet("profile")]
    [Authorize]
    [ProducesResponseType(typeof(ApiResponse<UserProfileResponse>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<UserProfileResponse>), StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> GetProfile()
    {
        var userIdStr = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
        if (string.IsNullOrEmpty(userIdStr) || !Guid.TryParse(userIdStr, out var userId))
        {
            return Unauthorized(ApiResponse<UserProfileResponse>.Fail("Không xác định được danh tính người dùng."));
        }

        var result = await _authService.GetProfileAsync(userId);
        if (!result.Success)
        {
            return NotFound(result);
        }

        return Ok(result);
    }

    [HttpPut("profile")]
    [Authorize]
    [ProducesResponseType(typeof(ApiResponse<UserProfileResponse>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<UserProfileResponse>), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ApiResponse<UserProfileResponse>), StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> UpdateProfile([FromBody] UpdateProfileRequest request)
    {
        var userIdStr = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
        if (string.IsNullOrEmpty(userIdStr) || !Guid.TryParse(userIdStr, out var userId))
        {
            return Unauthorized(ApiResponse<UserProfileResponse>.Fail("Không xác định được danh tính người dùng."));
        }

        var result = await _authService.UpdateProfileAsync(userId, request);
        if (!result.Success)
        {
            return BadRequest(result);
        }

        return Ok(result);
    }

    [HttpPost("change-password")]
    [Authorize]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> ChangePassword([FromBody] ChangePasswordRequest request)
    {
        var userIdStr = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
        if (string.IsNullOrEmpty(userIdStr) || !Guid.TryParse(userIdStr, out var userId))
        {
            return Unauthorized(ApiResponse<bool>.Fail("Không xác định được danh tính người dùng."));
        }

        var result = await _authService.ChangePasswordAsync(userId, request);
        if (!result.Success)
        {
            return BadRequest(result);
        }

        // BIZ-21: Xóa HttpOnly Refresh Token Cookie & CSRF Cookie sau khi đổi mật khẩu
        ClearAuthCookies();

        return Ok(result);
    }

    [HttpPost("forgot-password")]
    [AllowAnonymous]
    [EnableRateLimiting("email-action-limit")]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status429TooManyRequests)]
    public async Task<IActionResult> ForgotPassword([FromBody] ForgotPasswordRequest request)
    {
        var result = await _authService.ForgotPasswordAsync(request);
        if (!result.Success)
        {
            if (result.Errors?.Contains("RATE_LIMITED") == true)
            {
                DistributedRateLimitingServiceCollectionExtensions.SetRetryAfterHeader(Response, _emailActionRetryAfterSeconds);
                return StatusCode(StatusCodes.Status429TooManyRequests, result);
            }
            return StatusCode(StatusCodes.Status503ServiceUnavailable, result);
        }

        return Ok(result);
    }

    [HttpPost("reset-password")]
    [AllowAnonymous]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> ResetPassword([FromBody] ResetPasswordRequest request)
    {
        var result = await _authService.ResetPasswordAsync(request);
        if (!result.Success)
        {
            return BadRequest(result);
        }

        return Ok(result);
    }

    [HttpPost("verify-email")]
    [AllowAnonymous]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> VerifyEmail([FromBody] VerifyEmailRequest request)
    {
        var result = await _authService.VerifyEmailAsync(request);
        if (!result.Success)
        {
            return BadRequest(result);
        }

        return Ok(result);
    }

    [HttpPost("resend-verification-email")]
    [AllowAnonymous]
    [EnableRateLimiting("email-action-limit")]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status429TooManyRequests)]
    public async Task<IActionResult> ResendVerificationEmail([FromBody] ResendVerificationEmailRequest request)
    {
        var result = await _authService.ResendVerificationEmailAsync(request);
        if (!result.Success)
        {
            if (result.Errors?.Contains("RATE_LIMITED") == true)
            {
                DistributedRateLimitingServiceCollectionExtensions.SetRetryAfterHeader(Response, _emailActionRetryAfterSeconds);
                return StatusCode(StatusCodes.Status429TooManyRequests, result);
            }
            return StatusCode(StatusCodes.Status503ServiceUnavailable, result);
        }

        return Ok(result);
    }

    // Keep the login preference across rotation without storing any credentials in it.
    private const string RememberCookie = "giveaid_remember";

    private void IssueAuthCookies(AuthResponse authData, bool rememberMe)
    {
        var options = _csrfTokenService.BuildRefreshCookieOptions(
            HttpContext, rememberMe ? authData.RefreshTokenExpiresAt : null);
        if (rememberMe)
            Response.Cookies.Append(RememberCookie, "1", options);
        else
            Response.Cookies.Delete(RememberCookie, _csrfTokenService.BuildRefreshCookieOptions(HttpContext));

        Response.Cookies.Append(
            _csrfTokenService.RefreshCookieName,
            authData.RefreshToken,
            options);

        var csrfToken = _csrfTokenService.GenerateToken();
        Response.Cookies.Append(
            _csrfTokenService.CsrfCookieName,
            csrfToken,
            _csrfTokenService.BuildCsrfCookieOptions(HttpContext));

        authData.CsrfToken = csrfToken;
    }

    private void ClearAuthCookies()
    {
        Response.Cookies.Delete(RememberCookie, _csrfTokenService.BuildRefreshCookieOptions(HttpContext));
        Response.Cookies.Delete(
            _csrfTokenService.RefreshCookieName,
            _csrfTokenService.BuildRefreshCookieOptions(HttpContext));

        Response.Cookies.Delete(
            _csrfTokenService.CsrfCookieName,
            _csrfTokenService.BuildCsrfCookieOptions(HttpContext));
    }
}
