using Donation.Api.DTOs.Requests;

namespace Donation.Api.Services.Interfaces;

public interface IDonationFingerprintHelper
{
    string CurrentKeyId { get; }
    (string KeyId, string FingerprintHex) Compute(DonateRequest request, string paymentMethod, string cardLastFour);
    bool Verify(DonateRequest request, string paymentMethod, string cardLastFour, string? storedKeyId, string? storedFingerprintHex);
}
