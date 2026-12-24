using Donation.Api.Data.Entities;
using Donation.Api.DTOs.Requests;
using Donation.Api.DTOs.Responses;

namespace Donation.Api.Services.Interfaces;

public interface ICauseService
{
    Task<CampaignListResponse> GetAllCausesAsync(bool includeInactive = false);
    Task<ApiResponse<List<CauseResponse>>> GetMyCausesAsync(Guid creatorUserId);
    Task<ApiResponse<CauseResponse>> GetCauseByIdOrSlugAsync(string idOrSlug, bool includeUnpublished = false);
    Task<ApiResponse<CauseResponse>> CreateCauseAsync(CreateCauseRequest request, Guid? creatorUserId = null, string approvalStatus = "Approved", bool? forceIsActive = null);
    Task<ApiResponse<CauseResponse>> UpdateCauseAsync(int id, UpdateCauseRequest request, bool allowPublishFromDraft = false, Guid? actorUserId = null);
    Task<ApiResponse<bool>> ChangeStatusAsync(int id, string action, Guid? actorUserId, string? expectedStatus = null);
    Task<List<CampaignStatusHistory>> GetStatusHistoryAsync(int id);
    Task<ApiResponse<bool>> ToggleCauseStatusAsync(int id, Guid? actorUserId = null);
    Task<ApiResponse<bool>> ApproveCampaignAsync(int id, Guid? actorUserId = null);
    Task<ApiResponse<bool>> RejectCampaignAsync(int id, Guid? actorUserId = null);
    Task<ApiResponse<bool>> ArchiveCampaignAsync(int id, Guid? actorUserId = null);
    Task<ApiResponse<bool>> SubmitForApprovalAsync(int id, Guid creatorUserId);
}
