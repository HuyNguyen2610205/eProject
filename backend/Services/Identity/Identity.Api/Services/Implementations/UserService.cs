using Identity.Api.Data;
using Identity.Api.Data.Entities;
using Identity.Api.DTOs.Responses;
using Identity.Api.Services.Interfaces;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace Identity.Api.Services.Implementations;

public class UserService : IUserService
{
    // Khóa vĩnh viễn dùng mốc 100 năm để tương thích với datetime2 của SQL Server
    private static readonly DateTimeOffset PermanentLockEnd = DateTimeOffset.UtcNow.AddYears(100);

    private readonly UserManager<ApplicationUser> _userManager;
    private readonly AppIdentityDbContext _dbContext;
    private readonly ILogger<UserService> _logger;

    public UserService(
        UserManager<ApplicationUser> userManager,
        AppIdentityDbContext dbContext,
        ILogger<UserService> logger)
    {
        _userManager = userManager;
        _dbContext = dbContext;
        _logger = logger;
    }

    public async Task<ApiResponse<PagedResponse<UserListItemResponse>>> GetUsersAsync(
        int page, int pageSize, string? search, bool? isActive, bool? isLocked)
    {
        page = Math.Clamp(page, 1, int.MaxValue / 100);
        pageSize = Math.Clamp(pageSize, 1, 100);

        var query = _userManager.Users.AsNoTracking();

        if (!string.IsNullOrWhiteSpace(search))
        {
            var keyword = search.Trim();
            query = query.Where(u =>
                (u.Email != null && u.Email.Contains(keyword)) ||
                (u.FullName != null && u.FullName.Contains(keyword)));
        }

        if (isActive.HasValue)
        {
            query = query.Where(u => u.IsActive == isActive.Value);
        }

        var now = DateTimeOffset.UtcNow;
        if (isLocked.HasValue)
        {
            query = isLocked.Value
                ? query.Where(u => u.LockoutEnd != null && u.LockoutEnd > now)
                : query.Where(u => u.LockoutEnd == null || u.LockoutEnd <= now);
        }

        var totalCount = await query.CountAsync();

        var users = await query
            .OrderByDescending(u => u.CreatedAt)
            .ThenBy(u => u.Id)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(u => new UserListItemResponse
            {
                Id = u.Id,
                Email = u.Email ?? string.Empty,
                FullName = u.FullName,
                Occupation = u.Occupation,
                AvatarUrl = u.AvatarUrl,
                EmailConfirmed = u.EmailConfirmed,
                IsActive = u.IsActive,
                LockoutEnd = u.LockoutEnd,
                CreatedAt = u.CreatedAt
            })
            .ToListAsync();

        await AttachRolesAsync(users);

        var response = new PagedResponse<UserListItemResponse>
        {
            Page = page,
            PageSize = pageSize,
            TotalCount = totalCount,
            Items = users
        };

        return ApiResponse<PagedResponse<UserListItemResponse>>.Ok(response, "Lấy danh sách người dùng thành công.");
    }

    public async Task<ApiResponse<UserDetailResponse>> GetUserByIdAsync(Guid id)
    {
        var user = await _userManager.FindByIdAsync(id.ToString());
        if (user == null)
        {
            return ApiResponse<UserDetailResponse>.Fail("Không tìm thấy tài khoản người dùng.");
        }

        return ApiResponse<UserDetailResponse>.Ok(await MapDetailAsync(user), "Lấy chi tiết tài khoản thành công.");
    }

    public async Task<ApiResponse<UserDetailResponse>> LockUserAsync(Guid id, int? days, Guid actorId)
    {
        var now = DateTimeOffset.UtcNow;
        if (days is int duration && (duration <= 0 || duration > (DateTimeOffset.MaxValue - now).Days))
        {
            return ApiResponse<UserDetailResponse>.Fail("Số ngày khóa phải là số nguyên dương trong phạm vi ngày hợp lệ.");
        }

        if (id == actorId)
        {
            return ApiResponse<UserDetailResponse>.Fail("Bạn không thể tự khóa tài khoản của chính mình.");
        }

        var user = await _userManager.FindByIdAsync(id.ToString());
        if (user == null)
        {
            return ApiResponse<UserDetailResponse>.Fail("Không tìm thấy tài khoản người dùng.");
        }

        if (await IsAdminAsync(user))
        {
            return ApiResponse<UserDetailResponse>.Fail("Không thể khóa tài khoản quản trị viên.");
        }

        // Đặt cả LockoutEnd (chuẩn ASP.NET Identity) và IsActive (cờ đăng nhập của AuthService đang kiểm tra)
        user.LockoutEnd = days.HasValue ? now.AddDays(days.Value) : PermanentLockEnd;
        user.IsActive = false;
        user.UpdatedAt = DateTime.UtcNow;

        var result = await _userManager.UpdateAsync(user);
        if (!result.Succeeded)
        {
            var errors = result.Errors.Select(e => e.Description).ToList();
            _logger.LogWarning("Khóa tài khoản {UserId} thất bại: {Errors}", id, string.Join("; ", errors));
            return ApiResponse<UserDetailResponse>.Fail("Khóa tài khoản thất bại.", errors);
        }

        _logger.LogInformation("Tài khoản {UserId} đã bị khóa bởi {ActorId} (hạn: {LockoutEnd})",
            id, actorId, user.LockoutEnd);

        return ApiResponse<UserDetailResponse>.Ok(await MapDetailAsync(user), "Đã khóa tài khoản người dùng.");
    }

    public async Task<ApiResponse<UserDetailResponse>> UnlockUserAsync(Guid id)
    {
        var user = await _userManager.FindByIdAsync(id.ToString());
        if (user == null)
        {
            return ApiResponse<UserDetailResponse>.Fail("Không tìm thấy tài khoản người dùng.");
        }

        user.LockoutEnd = null;
        user.AccessFailedCount = 0;
        user.IsActive = true;
        user.UpdatedAt = DateTime.UtcNow;

        var result = await _userManager.UpdateAsync(user);
        if (!result.Succeeded)
        {
            var errors = result.Errors.Select(e => e.Description).ToList();
            _logger.LogWarning("Mở khóa tài khoản {UserId} thất bại: {Errors}", id, string.Join("; ", errors));
            return ApiResponse<UserDetailResponse>.Fail("Mở khóa tài khoản thất bại.", errors);
        }

        _logger.LogInformation("Tài khoản {UserId} đã được mở khóa", id);

        return ApiResponse<UserDetailResponse>.Ok(await MapDetailAsync(user), "Đã mở khóa tài khoản người dùng.");
    }

    private async Task AttachRolesAsync(List<UserListItemResponse> users)
    {
        var userIds = users.Select(u => u.Id).ToList();

        var roleMap = await _dbContext.UserRoles
            .AsNoTracking()
            .Where(ur => userIds.Contains(ur.UserId))
            .Join(_dbContext.Roles,
                ur => ur.RoleId,
                r => r.Id,
                (ur, r) => new { ur.UserId, RoleName = r.Name ?? string.Empty })
            .ToListAsync();

        var lookup = roleMap
            .GroupBy(x => x.UserId)
            .ToDictionary(g => g.Key, g => g.Select(x => x.RoleName).ToList());

        foreach (var user in users)
        {
            user.Roles = lookup.TryGetValue(user.Id, out var roles) ? roles : new List<string>();
            user.IsLockedOut = user.LockoutEnd.HasValue && user.LockoutEnd.Value > DateTimeOffset.UtcNow;
        }
    }

    private async Task<UserDetailResponse> MapDetailAsync(ApplicationUser user)
    {
        var roles = await _userManager.GetRolesAsync(user);

        return new UserDetailResponse
        {
            Id = user.Id,
            Email = user.Email ?? string.Empty,
            FullName = user.FullName,
            Occupation = user.Occupation,
            AvatarUrl = user.AvatarUrl,
            PhoneNumber = user.PhoneNumber,
            EmailConfirmed = user.EmailConfirmed,
            IsActive = user.IsActive,
            LockoutEnabled = user.LockoutEnabled,
            LockoutEnd = user.LockoutEnd,
            IsLockedOut = user.LockoutEnd.HasValue && user.LockoutEnd.Value > DateTimeOffset.UtcNow,
            AccessFailedCount = user.AccessFailedCount,
            Roles = roles.ToList(),
            CreatedAt = user.CreatedAt,
            UpdatedAt = user.UpdatedAt
        };
    }

    private async Task<bool> IsAdminAsync(ApplicationUser user)
    {
        var roles = await _userManager.GetRolesAsync(user);
        return roles.Contains("Admin", StringComparer.OrdinalIgnoreCase);
    }
}
