using Donation.Api.DTOs.Requests;
using Donation.Api.DTOs.Responses;

namespace Donation.Api.Services.Interfaces;

public interface IDonationService
{
    Task<DonationResponse?> GetAdminReceiptAsync(Guid id);
    Task<ApiResponse<DonationReceiptResponse>> ProcessDonationAsync(
        DonateRequest request,
        Guid? userId = null,
        string? idempotencyScope = null);
    Task<ApiResponse<PublicDonationTrackResponse>> TrackDonationAsync(string transactionCode, string? trackingToken, Guid? requesterUserId = null, bool isAdmin = false);
    Task<ApiResponse<TrackingTokenRotateResponse>> RotateTrackingTokenAsync(string transactionCode, Guid requesterUserId, bool isAdmin = false);
    Task<DonationHistoryResponse> GetUserDonationHistoryAsync(Guid userId, int page = 1, int pageSize = 20);
    Task<List<DonationDayTotal>> GetDailyTotalsAsync(string windowsTimeZone, DateTime fromUtc, CancellationToken cancellationToken);
    Task<ApiResponse<DonationSummaryResponse>> GetDonationSummaryAsync();
    Task<ApiResponse<List<DonationResponse>>> GetAllDonationsAsync(string? status = null, int? causeId = null, int page = 1, int pageSize = 20);
    Task<PagedResult<DonorSummaryResponse>> GetDonorsAsync(DonorDirectoryQuery request, CancellationToken cancellationToken);
    Task<PagedResult<DonorGiftResponse>?> GetDonorGiftsAsync(Guid id, int page, int pageSize, CancellationToken cancellationToken);
}
