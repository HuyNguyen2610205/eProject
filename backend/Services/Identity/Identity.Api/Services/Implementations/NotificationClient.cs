using GiveAid.Shared.Events;
using Identity.Api.Data;
using MassTransit;

namespace Identity.Api.Services.Implementations;

public class NotificationClient(
    IPublishEndpoint publishEndpoint,
    AppIdentityDbContext dbContext,
    ILogger<NotificationClient> logger) : Interfaces.INotificationClient
{
    public async Task<bool> SendVerificationEmailAsync(
        string email,
        string? fullName,
        string token,
        string? confirmationLink = null,
        CancellationToken cancellationToken = default)
    {
        await publishEndpoint.Publish(new UserRegisteredVerificationEvent(
            email,
            fullName,
            token,
            confirmationLink,
            DateTime.UtcNow), cancellationToken);

        await dbContext.SaveChangesAsync(cancellationToken);
        logger.LogInformation("Đã đưa sự kiện UserRegisteredVerificationEvent vào Outbox/RabbitMQ cho {Email}", email);
        return true;
    }

    public async Task<bool> SendPasswordResetEmailAsync(
        string email,
        string? fullName,
        string token,
        string? resetLink = null,
        CancellationToken cancellationToken = default)
    {
        await publishEndpoint.Publish(new PasswordResetRequestedEvent(
            email,
            fullName,
            token,
            resetLink,
            DateTime.UtcNow), cancellationToken);

        await dbContext.SaveChangesAsync(cancellationToken);
        logger.LogInformation("Đã đưa sự kiện PasswordResetRequestedEvent vào Outbox/RabbitMQ cho {Email}", email);
        return true;
    }
}
