namespace GiveAid.Shared.Events;

public record UserRegisteredVerificationEvent(
    Guid UserId,
    string ProtectedEmail,
    string? ProtectedFullName,
    string ProtectedToken,
    string? ProtectedConfirmationLink,
    DateTime OccurredAtUtc,
    int PayloadVersion = 1);

public record PasswordResetRequestedEvent(
    string ProtectedEmail,
    string? ProtectedFullName,
    string ProtectedToken,
    string? ProtectedResetLink,
    DateTime OccurredAtUtc,
    int PayloadVersion = 1);

public record DonationCompletedEvent(
    Guid DonationId,
    string TransactionCode,
    string ProtectedDonorName,
    string ProtectedDonorEmail,
    decimal Amount,
    string CauseName,
    DateTime OccurredAtUtc,
    string? ProtectedTrackingToken = null,
    int PayloadVersion = 1,
    decimal? ProcessingFee = null,
    decimal? TotalCharged = null);

public record DonationTrackingRotatedEvent(
    Guid DonationId,
    string TransactionCode,
    string ProtectedDonorName,
    string ProtectedDonorEmail,
    decimal Amount,
    string CauseName,
    DateTime OccurredAtUtc,
    string ProtectedTrackingToken,
    int PayloadVersion = 1,
    decimal? ProcessingFee = null,
    decimal? TotalCharged = null);

public record QueryRepliedEvent(
    string ProtectedToEmail,
    string ProtectedFullName,
    string ProtectedQuerySubject,
    string ProtectedReplyMessage,
    DateTime OccurredAtUtc,
    int PayloadVersion = 1);

public record ProgrammeRegistrationReviewedEvent(
    string ProtectedToEmail,
    string ProtectedFullName,
    string ProgrammeTitle,
    string Status,
    string? ProtectedRejectionReason,
    DateTime OccurredAtUtc,
    int PayloadVersion = 1);
