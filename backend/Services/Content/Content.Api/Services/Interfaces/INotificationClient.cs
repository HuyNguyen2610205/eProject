namespace Content.Api.Services.Interfaces;

public interface INotificationClient
{
    Task<bool> SendQueryReplyEmailAsync(string toEmail, string fullName, string querySubject, string replyMessage, CancellationToken cancellationToken = default);
    Task<bool> SendProgrammeRegistrationReviewedEmailAsync(string toEmail, string fullName, string programmeTitle, string status, string? rejectionReason = null, CancellationToken cancellationToken = default);
}
