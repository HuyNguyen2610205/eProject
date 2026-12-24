using Content.Api.DTOs;

namespace Content.Api.Services.Interfaces;

public interface IProgrammeService
{
    Task<ApiResponse<List<ProgrammeResponse>>> GetAllProgrammesAsync(string? status = null, string? category = null, int? ngoId = null, bool? isFeatured = null, bool includeHidden = false);
    Task<ApiResponse<ProgrammeResponse>> GetProgrammeByIdAsync(int id, bool includeHidden = false);
    Task<ApiResponse<ProgrammeResponse>> CreateProgrammeAsync(CreateProgrammeRequest request);
    Task<ApiResponse<ProgrammeResponse>> UpdateProgrammeAsync(int id, UpdateProgrammeRequest request);
    Task<ApiResponse<bool>> DeleteProgrammeAsync(int id);
    Task<ApiResponse<ProgrammeRegistrationResponse>> RegisterProgrammeAsync(int programmeId, RegisterProgrammeRequest request, Guid userId, string userEmail);
    Task<ApiResponse<ProgrammeRegistrationResponse>> ReviewRegistrationAsync(int registrationId, bool approved, Guid adminUserId, string? rejectionReason = null);
    Task<ApiResponse<List<ProgrammeRegistrationResponse>>> GetProgrammeRegistrationsAsync(int programmeId);
    Task<ApiResponse<List<ProgrammeRegistrationResponse>>> GetUserRegistrationsAsync(Guid userId);
}
