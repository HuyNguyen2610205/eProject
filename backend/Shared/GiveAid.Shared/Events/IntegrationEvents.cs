namespace GiveAid.Shared.Events;

public record UserRegisteredVerificationEvent(
    string Email,
    string? FullName,
    string Token,
    string? ConfirmationLink,
    DateTime OccurredAtUtc);

public record PasswordResetRequestedEvent(
    string Email,
    string? FullName,
    string Token,
    string? ResetLink,
    DateTime OccurredAtUtc);

public record DonationCompletedEvent(
    Guid DonationId,
    string TransactionCode,
    string DonorName,
    string DonorEmail,
    decimal Amount,
    string CauseName,
    DateTime OccurredAtUtc);

public record QueryRepliedEvent(
    string ToEmail,
    string FullName,
    string QuerySubject,
    string ReplyMessage,
    DateTime OccurredAtUtc);

public record FriendInvitationRequestedEvent(
    string ToEmail,
    string SenderName,
    string? Message,
    DateTime OccurredAtUtc);
