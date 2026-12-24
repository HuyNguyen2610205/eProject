namespace Identity.Api.Services.Interfaces;

public interface INotificationClient
{
    Task<bool> SendVerificationEmailAsync(
        Guid userId,
        string email,
        string? fullName,
        string token,
        string? confirmationLink = null,
        bool saveChanges = true,
        CancellationToken cancellationToken = default);

    Task<bool> SendPasswordResetEmailAsync(
        string email,
        string? fullName,
        string token,
        string? resetLink = null,
        bool saveChanges = true,
        CancellationToken cancellationToken = default);
}
