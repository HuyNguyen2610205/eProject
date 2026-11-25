using GiveAid.Shared.Events;
using MassTransit;

namespace Content.Api.Services.Implementations;

public class NotificationClient(
    IPublishEndpoint publishEndpoint,
    ILogger<NotificationClient> logger) : Interfaces.INotificationClient
{
    public async Task<bool> SendQueryReplyEmailAsync(
        string toEmail,
        string fullName,
        string querySubject,
        string replyMessage,
        CancellationToken cancellationToken = default)
    {
        await publishEndpoint.Publish(new QueryRepliedEvent(
            toEmail,
            fullName,
            querySubject,
            replyMessage,
            DateTime.UtcNow), cancellationToken);

        logger.LogInformation("Đã phát sự kiện QueryRepliedEvent tới RabbitMQ cho {Email}", toEmail);
        return true;
    }

    public async Task<bool> SendFriendInvitationEmailAsync(
        string toEmail,
        string senderName,
        string? message,
        CancellationToken cancellationToken = default)
    {
        await publishEndpoint.Publish(new FriendInvitationRequestedEvent(
            toEmail,
            senderName,
            message,
            DateTime.UtcNow), cancellationToken);

        logger.LogInformation("Đã phát sự kiện FriendInvitationRequestedEvent tới RabbitMQ cho {Email}", toEmail);
        return true;
    }
}
