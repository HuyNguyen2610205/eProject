namespace Donation.Api.DTOs.Responses;

public sealed record DonorSummaryResponse(
    Guid Id,
    string Name,
    string Email,
    bool IsAnonymous,
    decimal TotalDonated,
    int GiftCount,
    decimal AverageGift,
    decimal LastGiftAmount,
    DateTime LastGiftAt,
    string Frequency,
    string Tier);

public sealed record DonorGiftResponse(
    Guid Id, string TransactionCode, string CauseName, decimal Amount, DateTime CreatedAt, string Frequency);
