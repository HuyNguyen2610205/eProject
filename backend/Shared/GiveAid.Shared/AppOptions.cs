namespace GiveAid.Shared;

public class AppOptions
{
    public const string SectionName = "AppOptions";

    public string FrontendBaseUrl { get; set; } = string.Empty;

    /// <summary>
    /// Resolve and validate FrontendBaseUrl from configuration or environment variable.
    /// In Development falls back to http://localhost:5173 if omitted.
    /// In Staging/Production requires an explicit HTTPS URL.
    /// </summary>
    public static string ResolveFrontendBaseUrl(string? configuredUrl, string? envUrl, bool isDevelopment)
    {
        var raw = !string.IsNullOrWhiteSpace(envUrl)
            ? envUrl.Trim()
            : configuredUrl?.Trim();

        if (string.IsNullOrWhiteSpace(raw))
        {
            if (isDevelopment)
            {
                return "http://localhost:5173";
            }

            throw new InvalidOperationException(
                "AppOptions:FrontendBaseUrl / FRONTEND_BASE_URL chưa được cấu hình cho môi trường non-Development.");
        }

        if (!IsAllowedFrontendUrl(raw, isDevelopment))
        {
            throw new InvalidOperationException(
                isDevelopment
                    ? "FrontendBaseUrl phải là URL HTTP/HTTPS hợp lệ."
                    : "FrontendBaseUrl phải là URL HTTPS hợp lệ trong môi trường Staging/Production.");
        }

        return raw.TrimEnd('/');
    }

    public static bool IsAllowedFrontendUrl(string? url, bool isDevelopment)
    {
        if (string.IsNullOrWhiteSpace(url) || !Uri.TryCreate(url.Trim(), UriKind.Absolute, out var uri))
        {
            return false;
        }

        if (uri.Scheme == Uri.UriSchemeHttps)
        {
            return true;
        }

        if (isDevelopment && uri.Scheme == Uri.UriSchemeHttp)
        {
            return uri.IsLoopback || string.Equals(uri.Host, "frontend", StringComparison.OrdinalIgnoreCase);
        }

        return false;
    }

    public static string BuildVerifyEmailUrl(string frontendBaseUrl, Guid userId, string token)
    {
        var cleanBase = frontendBaseUrl.TrimEnd('/');
        return $"{cleanBase}/verify-email?userId={Uri.EscapeDataString(userId.ToString())}&token={Uri.EscapeDataString(token)}";
    }

    public static string BuildResetPasswordUrl(string frontendBaseUrl, string email, string token)
    {
        var cleanBase = frontendBaseUrl.TrimEnd('/');
        return $"{cleanBase}/reset-password?email={Uri.EscapeDataString(email)}&token={Uri.EscapeDataString(token)}";
    }

    public static string BuildDonationTrackUrl(string frontendBaseUrl, string transactionCode, string trackingToken)
    {
        var cleanBase = frontendBaseUrl.TrimEnd('/');
        return $"{cleanBase}/donations/track?code={Uri.EscapeDataString(transactionCode)}&token={Uri.EscapeDataString(trackingToken)}";
    }
}
