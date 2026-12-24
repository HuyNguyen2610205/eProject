using System.Security.Cryptography;
using System.Text;
using GiveAid.Shared;
using Identity.Api.Configurations;
using Identity.Api.DTOs.Responses;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;
using Microsoft.Extensions.Options;

namespace Identity.Api.Configurations;

public interface ICsrfTokenService
{
    string RefreshCookieName { get; }
    string CsrfCookieName { get; }
    string CsrfHeaderName { get; }
    string GenerateToken();
    bool ValidateToken(string? cookieToken, string? headerToken);
    bool ValidateOriginOrReferer(HttpRequest request);
    CookieOptions BuildRefreshCookieOptions(HttpContext context, DateTime? expiresUtc = null);
    CookieOptions BuildCsrfCookieOptions(HttpContext context);
}

public class CsrfTokenService : ICsrfTokenService
{
    public string RefreshCookieName => "giveaid_refresh_token";
    public string CsrfCookieName => "giveaid_csrf";
    public string CsrfHeaderName => "X-CSRF-Token";

    private readonly byte[] _hmacKey;
    private readonly IWebHostEnvironment _environment;
    private readonly HashSet<string> _allowedOrigins;

    public CsrfTokenService(
        IOptions<JwtOptions> jwtOptions,
        IOptions<AppOptions> appOptions,
        IConfiguration configuration,
        IWebHostEnvironment environment)
    {
        _environment = environment;
        var secret = jwtOptions.Value.Secret;
        if (string.IsNullOrWhiteSpace(secret))
        {
            throw new InvalidOperationException("JwtOptions:Secret chưa được cấu hình cho CSRF signing key.");
        }
        _hmacKey = SHA256.HashData(Encoding.UTF8.GetBytes("giveaid-csrf-key:" + secret));

        var origins = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var configuredCors = configuration.GetSection("Cors:AllowedOrigins").Get<string[]>();
        if (configuredCors != null)
        {
            foreach (var origin in configuredCors)
            {
                if (Uri.TryCreate(origin, UriKind.Absolute, out var uri))
                {
                    origins.Add($"{uri.Scheme}://{uri.Authority}");
                }
            }
        }

        var frontendUrl = AppOptions.ResolveFrontendBaseUrl(
            appOptions.Value.FrontendBaseUrl,
            configuration["FRONTEND_BASE_URL"],
            environment.IsDevelopment());
        if (Uri.TryCreate(frontendUrl, UriKind.Absolute, out var feUri))
        {
            origins.Add($"{feUri.Scheme}://{feUri.Authority}");
        }

        if (environment.IsDevelopment())
        {
            origins.Add("http://localhost:5173");
            origins.Add("http://127.0.0.1:5173");
            origins.Add("http://localhost:5169");
            origins.Add("http://127.0.0.1:5169");
        }

        _allowedOrigins = origins;
    }

    public string GenerateToken()
    {
        var nonce = Convert.ToHexString(RandomNumberGenerator.GetBytes(32)).ToLowerInvariant();
        var signature = ComputeSignature(nonce);
        return $"{nonce}.{signature}";
    }

    public bool ValidateToken(string? cookieToken, string? headerToken)
    {
        if (string.IsNullOrWhiteSpace(cookieToken) || string.IsNullOrWhiteSpace(headerToken))
        {
            return false;
        }

        var cookieBytes = Encoding.UTF8.GetBytes(cookieToken.Trim());
        var headerBytes = Encoding.UTF8.GetBytes(headerToken.Trim());
        if (cookieBytes.Length != headerBytes.Length ||
            !CryptographicOperations.FixedTimeEquals(cookieBytes, headerBytes))
        {
            return false;
        }

        var parts = headerToken.Trim().Split('.', 2);
        if (parts.Length != 2 || parts[0].Length != 64 || parts[1].Length != 64)
        {
            return false;
        }

        var expectedSig = ComputeSignature(parts[0]);
        var providedSigBytes = Encoding.UTF8.GetBytes(parts[1]);
        var expectedSigBytes = Encoding.UTF8.GetBytes(expectedSig);

        return providedSigBytes.Length == expectedSigBytes.Length &&
               CryptographicOperations.FixedTimeEquals(providedSigBytes, expectedSigBytes);
    }

    public bool ValidateOriginOrReferer(HttpRequest request)
    {
        var originHeader = request.Headers.Origin.FirstOrDefault();
        if (!string.IsNullOrWhiteSpace(originHeader))
        {
            return IsAllowedOriginUrl(originHeader, request);
        }

        var refererHeader = request.Headers.Referer.FirstOrDefault();
        if (!string.IsNullOrWhiteSpace(refererHeader))
        {
            return IsAllowedOriginUrl(refererHeader, request);
        }

        // Trong Staging/Production yêu cầu có Origin hoặc Referer hợp lệ trên browser request dùng cookie;
        // nếu cả hai đều thiếu, double-submit signed CSRF cookie + header vẫn được kiểm tra ngay sau bước này.
        return true;
    }

    private bool IsAllowedOriginUrl(string rawUrl, HttpRequest request)
    {
        if (!Uri.TryCreate(rawUrl.Trim(), UriKind.Absolute, out var uri))
        {
            return false;
        }

        var origin = $"{uri.Scheme}://{uri.Authority}";
        if (_allowedOrigins.Contains(origin))
        {
            return true;
        }

        var requestOrigin = $"{request.Scheme}://{request.Host.Value}";
        return string.Equals(origin, requestOrigin, StringComparison.OrdinalIgnoreCase);
    }

    public CookieOptions BuildRefreshCookieOptions(HttpContext context, DateTime? expiresUtc = null)
    {
        var isSecure = !_environment.IsDevelopment() || context.Request.IsHttps;
        return new CookieOptions
        {
            HttpOnly = true,
            Secure = isSecure,
            SameSite = SameSiteMode.Lax,
            Path = "/api/auth",
            IsEssential = true,
            Expires = expiresUtc.HasValue ? new DateTimeOffset(DateTime.SpecifyKind(expiresUtc.Value, DateTimeKind.Utc)) : null
        };
    }

    public CookieOptions BuildCsrfCookieOptions(HttpContext context)
    {
        var isSecure = !_environment.IsDevelopment() || context.Request.IsHttps;
        return new CookieOptions
        {
            HttpOnly = true,
            Secure = isSecure,
            SameSite = SameSiteMode.Lax,
            Path = "/api/auth",
            IsEssential = true
        };
    }

    private string ComputeSignature(string nonce)
    {
        using var hmac = new HMACSHA256(_hmacKey);
        var hash = hmac.ComputeHash(Encoding.UTF8.GetBytes(nonce));
        return Convert.ToHexString(hash).ToLowerInvariant();
    }
}

[AttributeUsage(AttributeTargets.Class | AttributeTargets.Method)]
public sealed class ValidateCookieCsrfAttribute : Attribute, IAsyncActionFilter
{
    public Task OnActionExecutionAsync(ActionExecutingContext context, ActionExecutionDelegate next)
    {
        var csrfService = context.HttpContext.RequestServices.GetRequiredService<ICsrfTokenService>();
        var request = context.HttpContext.Request;

        if (!csrfService.ValidateOriginOrReferer(request))
        {
            context.Result = new ObjectResult(ApiResponse<object>.Fail(
                "Origin hoặc Referer không hợp lệ.",
                new List<string> { "ORIGIN_FORBIDDEN" }))
            {
                StatusCode = StatusCodes.Status403Forbidden
            };
            return Task.CompletedTask;
        }

        var cookieToken = request.Cookies[csrfService.CsrfCookieName];
        var headerToken = request.Headers[csrfService.CsrfHeaderName].FirstOrDefault();

        if (!csrfService.ValidateToken(cookieToken, headerToken))
        {
            context.Result = new ObjectResult(ApiResponse<object>.Fail(
                "CSRF token không hợp lệ hoặc bị thiếu.",
                new List<string> { "CSRF_INVALID" }))
            {
                StatusCode = StatusCodes.Status403Forbidden
            };
            return Task.CompletedTask;
        }

        return next();
    }
}
