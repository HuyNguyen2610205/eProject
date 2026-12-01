using Identity.Api.DTOs.Responses;

namespace Identity.Api.Services.Interfaces;

public interface IUserService
{
    Task<ApiResponse<PagedResponse<UserListItemResponse>>> GetUsersAsync(
        int page, int pageSize, string? search, bool? isActive, bool? isLocked);

    Task<ApiResponse<UserDetailResponse>> GetUserByIdAsync(Guid id);

    Task<ApiResponse<UserDetailResponse>> LockUserAsync(Guid id, int? days, Guid actorId);

    Task<ApiResponse<UserDetailResponse>> UnlockUserAsync(Guid id);
}
