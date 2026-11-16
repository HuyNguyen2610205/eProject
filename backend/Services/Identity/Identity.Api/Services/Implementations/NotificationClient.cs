namespace Identity.Api.Services.Implementations;

public class NotificationClient(HttpClient httpClient, ILogger<NotificationClient> logger)
    : NotificationClientBase(httpClient, logger), Interfaces.INotificationClient
{
    public Task<bool> SendVerificationEmailAsync(
        string email,
        string? fullName,
        string token,
        string? confirmationLink = null,
        CancellationToken cancellationToken = default)
        => PostEmailRequestAsync(
            "api/notifications/emails/send-verification",
            new { email, fullName, token, confirmationLink },
            email,
            "gửi email xác thực",
            cancellationToken);

    public Task<bool> SendPasswordResetEmailAsync(
        string email,
        string? fullName,
        string token,
        string? resetLink = null,
        CancellationToken cancellationToken = default)
        => PostEmailRequestAsync(
            "api/notifications/emails/send-password-reset",
            new { email, fullName, token, resetLink },
            email,
            "gửi email đặt lại mật khẩu",
            cancellationToken);
}
