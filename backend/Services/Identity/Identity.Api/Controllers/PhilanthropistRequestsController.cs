using System.Security.Claims;
using Identity.Api.Data;
using Identity.Api.Data.Entities;
using Identity.Api.DTOs.Requests;
using Identity.Api.DTOs.Responses;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Identity.Api.Controllers;

[ApiController]
[Route("api/users")]
public class PhilanthropistRequestsController : ControllerBase
{
    private readonly AppIdentityDbContext _dbContext;
    private readonly UserManager<ApplicationUser> _userManager;
    private readonly RoleManager<ApplicationRole> _roleManager;
    private readonly ILogger<PhilanthropistRequestsController> _logger;

    public PhilanthropistRequestsController(
        AppIdentityDbContext dbContext,
        UserManager<ApplicationUser> userManager,
        RoleManager<ApplicationRole> roleManager,
        ILogger<PhilanthropistRequestsController> logger)
    {
        _dbContext = dbContext;
        _userManager = userManager;
        _roleManager = roleManager;
        _logger = logger;
    }

    /// <summary>
    /// Người dùng gửi đơn đăng ký trở thành Nhà từ thiện (Verified Philanthropist)
    /// </summary>
    [HttpPost("philanthropist-request")]
    [Authorize]
    [ProducesResponseType(typeof(ApiResponse<PhilanthropistRequestResponseDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<PhilanthropistRequestResponseDto>), StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> SubmitPhilanthropistRequest([FromBody] CreatePhilanthropistRequestDto request)
    {
        if (!TryGetUserId(out var userId))
        {
            return Unauthorized(ApiResponse<PhilanthropistRequestResponseDto>.Fail("Không xác định được danh tính người dùng."));
        }

        await using var transaction = await BeginApplicationWriteAsync(userId);
        var user = await _userManager.FindByIdAsync(userId.ToString());
        if (user == null)
        {
            return NotFound(ApiResponse<PhilanthropistRequestResponseDto>.Fail("Không tìm thấy thông tin tài khoản."));
        }

        var userRoles = await _userManager.GetRolesAsync(user);
        if (userRoles.Contains("Philanthropist"))
        {
            return BadRequest(ApiResponse<PhilanthropistRequestResponseDto>.Fail("Tài khoản của bạn hiện đã là Nhà từ thiện chính thức."));
        }

        var existingPending = await _dbContext.PhilanthropistRequests
            .AnyAsync(r => r.UserId == userId && r.Status == "Pending");
        if (existingPending)
        {
            return BadRequest(ApiResponse<PhilanthropistRequestResponseDto>.Fail("Bạn đã có hồ sơ đăng ký đang chờ quản trị viên xét duyệt. Vui lòng kiên nhẫn chờ phản hồi."));
        }

        var newRequest = new PhilanthropistRequest
        {
            Id = Guid.NewGuid(),
            UserId = userId,
            OrganizationName = request.OrganizationName?.Trim(),
            TaxIdOrIdentityNumber = request.TaxIdOrIdentityNumber?.Trim(),
            Bio = request.Bio.Trim(),
            WebsiteOrSocialUrl = request.WebsiteOrSocialUrl?.Trim(),
            Status = "Pending",
            CreatedAt = DateTime.UtcNow
        };

        _dbContext.PhilanthropistRequests.Add(newRequest);
        await _dbContext.SaveChangesAsync();
        if (transaction != null) await transaction.CommitAsync();

        _logger.LogInformation("Người dùng {Email} (UserId: {UserId}) đã gửi hồ sơ đăng ký Nhà từ thiện.", user.Email, user.Id);

        var response = MapToResponseDto(newRequest, user);
        return Ok(ApiResponse<PhilanthropistRequestResponseDto>.Ok(response, "Đã gửi hồ sơ đăng ký Nhà từ thiện thành công! Ban quản trị sẽ thẩm định hồ sơ của bạn sớm nhất."));
    }

    /// <summary>
    /// Người dùng tra cứu trạng thái đơn đăng ký gần nhất của mình
    /// </summary>
    [HttpGet("philanthropist-request/my-status")]
    [Authorize]
    [ProducesResponseType(typeof(ApiResponse<PhilanthropistRequestResponseDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetMyPhilanthropistRequestStatus()
    {
        if (!TryGetUserId(out var userId))
        {
            return Unauthorized(ApiResponse<PhilanthropistRequestResponseDto>.Fail("Không xác định được danh tính người dùng."));
        }

        var latestRequest = await _dbContext.PhilanthropistRequests
            .Where(r => r.UserId == userId)
            .OrderByDescending(r => r.CreatedAt)
            .FirstOrDefaultAsync();

        if (latestRequest == null)
        {
            return Ok(ApiResponse<PhilanthropistRequestResponseDto?>.Ok(null, "Chưa có hồ sơ đăng ký nào."));
        }

        var user = await _userManager.FindByIdAsync(userId.ToString());
        var response = MapToResponseDto(latestRequest, user);
        return Ok(ApiResponse<PhilanthropistRequestResponseDto>.Ok(response));
    }

    /// <summary>
    /// Admin tra cứu danh sách các hồ sơ đăng ký Nhà từ thiện (lọc theo trạng thái Pending, Approved, Rejected)
    /// </summary>
    [HttpGet("philanthropist-requests")]
    [Authorize(Roles = "Admin")]
    [ProducesResponseType(typeof(ApiResponse<List<PhilanthropistRequestResponseDto>>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetAllPhilanthropistRequests([FromQuery] string? status = null)
    {
        var query = _dbContext.PhilanthropistRequests.AsQueryable();

        if (!string.IsNullOrWhiteSpace(status) && status.ToLower() != "all")
        {
            query = query.Where(r => r.Status.ToLower() == status.ToLower());
        }

        var items = await query
            .OrderByDescending(r => r.CreatedAt)
            .ToListAsync();

        var userIds = items.Select(i => i.UserId).Distinct().ToList();
        var users = await _userManager.Users
            .Where(u => userIds.Contains(u.Id))
            .ToDictionaryAsync(u => u.Id);

        var dtos = items.Select(i =>
        {
            users.TryGetValue(i.UserId, out var u);
            return MapToResponseDto(i, u);
        }).ToList();

        return Ok(ApiResponse<List<PhilanthropistRequestResponseDto>>.Ok(dtos));
    }

    /// <summary>
    /// Admin phê duyệt hồ sơ và chính thức cấp quyền Nhà từ thiện (Philanthropist)
    /// </summary>
    [HttpPut("philanthropist-requests/{id:guid}/approve")]
    [Authorize(Roles = "Admin")]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status409Conflict)]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> ApprovePhilanthropistRequest(
        [FromRoute] Guid id,
        [FromBody] ReviewPhilanthropistRequestDto? reviewDto = null)
    {
        var req = await _dbContext.PhilanthropistRequests.FirstOrDefaultAsync(r => r.Id == id);
        if (req == null)
        {
            return NotFound(ApiResponse<bool>.Fail("Không tìm thấy hồ sơ đăng ký."));
        }

        if (req.Status == "Approved")
        {
            return BadRequest(ApiResponse<bool>.Fail("Hồ sơ này đã được phê duyệt trước đó."));
        }

        await using var transaction = await BeginApplicationWriteAsync(req.UserId);
        // Reconsideration is allowed only until the applicant submits a replacement.
        if (req.Status is not ("Pending" or "Rejected") ||
            await _dbContext.PhilanthropistRequests.AnyAsync(r => r.UserId == req.UserId &&
                r.Id != req.Id && (r.CreatedAt >= req.CreatedAt || r.Status == "Pending")))
            return ReviewConflict();

        var user = await _userManager.FindByIdAsync(req.UserId.ToString());
        if (user == null)
        {
            return NotFound(ApiResponse<bool>.Fail("Tài khoản người dùng liên kết không tồn tại."));
        }

        // Claim the decision using the Status concurrency check before Identity writes
        // the membership. An early return rolls back this uncommitted change too.
        if (transaction != null)
        {
            req.Status = "Approved";
            if (!await SaveReviewAsync()) return ReviewConflict();
        }

        const string philanthropistRole = "Philanthropist";
        if (!await _roleManager.RoleExistsAsync(philanthropistRole))
        {
            var created = await _roleManager.CreateAsync(new ApplicationRole(philanthropistRole, "Nhà từ thiện / Nhà hảo tâm tiêu biểu"));
            if (!created.Succeeded)
                return Conflict(ApiResponse<bool>.Fail("Không thể tạo vai trò Nhà từ thiện. Vui lòng thử lại."));
        }

        var currentRoles = await _userManager.GetRolesAsync(user);
        if (!currentRoles.Contains(philanthropistRole))
        {
            var assigned = await _userManager.AddToRoleAsync(user, philanthropistRole);
            if (!assigned.Succeeded)
                return Conflict(ApiResponse<bool>.Fail("Không thể cấp quyền Nhà từ thiện. Hồ sơ chưa được phê duyệt."));
        }

        var stamp = await _userManager.UpdateSecurityStampAsync(user);
        if (!stamp.Succeeded)
            return Conflict(ApiResponse<bool>.Fail("Không thể cập nhật phiên đăng nhập. Hồ sơ chưa được phê duyệt."));

        var adminId = TryGetUserId(out var aId) ? aId : (Guid?)null;
        req.Status = "Approved";
        req.ReviewedBy = adminId;
        req.ReviewedAt = DateTime.UtcNow;
        req.AdminNotes = reviewDto?.AdminNotes?.Trim();

        // Ghi nhận Audit Log
        var actorEmail = User.FindFirst(ClaimTypes.Email)?.Value;
        var auditLog = new AuditLog
        {
            Id = Guid.NewGuid(),
            ActorId = adminId,
            ActorEmail = actorEmail,
            TargetUserId = user.Id,
            Action = "ApprovePhilanthropist",
            OldValue = string.Join(", ", currentRoles),
            NewValue = string.Join(", ", currentRoles.Append(philanthropistRole).Distinct()),
            IpAddress = HttpContext.Connection.RemoteIpAddress?.ToString(),
            CreatedAt = DateTime.UtcNow
        };
        _dbContext.AuditLogs.Add(auditLog);

        // Thu hồi toàn bộ RefreshToken cũ của người dùng này để bắt buộc làm mới claims
        var oldTokens = await _dbContext.RefreshTokens.Where(r => r.UserId == user.Id).ToListAsync();
        if (oldTokens.Count > 0)
        {
            _dbContext.RefreshTokens.RemoveRange(oldTokens);
        }
        if (!await SaveReviewAsync()) return ReviewConflict();
        if (transaction != null) await transaction.CommitAsync();

        _logger.LogInformation("Admin {AdminEmail} đã phê duyệt hồ sơ Nhà từ thiện cho {UserEmail}.", actorEmail, user.Email);
        return Ok(ApiResponse<bool>.Ok(true, $"Đã phê duyệt và cấp quyền Nhà từ thiện thành công cho tài khoản '{user.Email}'."));
    }

    /// <summary>
    /// Admin từ chối hồ sơ đăng ký Nhà từ thiện
    /// </summary>
    [HttpPut("philanthropist-requests/{id:guid}/reject")]
    [Authorize(Roles = "Admin")]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status409Conflict)]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> RejectPhilanthropistRequest(
        [FromRoute] Guid id,
        [FromBody] ReviewPhilanthropistRequestDto? reviewDto = null)
    {
        var req = await _dbContext.PhilanthropistRequests.FirstOrDefaultAsync(r => r.Id == id);
        if (req == null)
        {
            return NotFound(ApiResponse<bool>.Fail("Không tìm thấy hồ sơ đăng ký."));
        }

        if (req.Status != "Pending") return ReviewConflict();

        var adminId = TryGetUserId(out var aId) ? aId : (Guid?)null;
        var actorEmail = User.FindFirst(ClaimTypes.Email)?.Value;

        req.Status = "Rejected";
        req.ReviewedBy = adminId;
        req.ReviewedAt = DateTime.UtcNow;
        req.AdminNotes = reviewDto?.AdminNotes?.Trim();

        var auditLog = new AuditLog
        {
            Id = Guid.NewGuid(),
            ActorId = adminId,
            ActorEmail = actorEmail,
            TargetUserId = req.UserId,
            Action = "RejectPhilanthropist",
            OldValue = "Pending",
            NewValue = "Rejected: " + (req.AdminNotes ?? "Không đạt tiêu chuẩn"),
            IpAddress = HttpContext.Connection.RemoteIpAddress?.ToString(),
            CreatedAt = DateTime.UtcNow
        };
        _dbContext.AuditLogs.Add(auditLog);

        if (!await SaveReviewAsync()) return ReviewConflict();

        _logger.LogInformation("Admin {AdminEmail} đã từ chối hồ sơ Nhà từ thiện #{RequestId}.", actorEmail, req.Id);
        return Ok(ApiResponse<bool>.Ok(true, "Đã từ chối hồ sơ đăng ký Nhà từ thiện."));
    }

    // Serialize submissions and role grants per applicant, even before a first request exists.
    private async Task<Microsoft.EntityFrameworkCore.Storage.IDbContextTransaction?> BeginApplicationWriteAsync(Guid userId)
    {
        if (!_dbContext.Database.IsRelational()) return null;
        var transaction = await _dbContext.Database.BeginTransactionAsync();
        try
        {
            if (_dbContext.Database.IsSqlServer())
                await _dbContext.Database.ExecuteSqlInterpolatedAsync(
                    $"SELECT Id FROM AspNetUsers WITH (UPDLOCK) WHERE Id = {userId}");
            return transaction;
        }
        catch
        {
            await transaction.DisposeAsync();
            throw;
        }
    }

    private async Task<bool> SaveReviewAsync()
    {
        try
        {
            await _dbContext.SaveChangesAsync();
            return true;
        }
        catch (DbUpdateConcurrencyException)
        {
            return false;
        }
    }

    private ConflictObjectResult ReviewConflict() =>
        Conflict(ApiResponse<bool>.Fail("Hồ sơ đã được xử lý. Vui lòng tải lại danh sách."));

    private bool TryGetUserId(out Guid userId)
    {
        var val = User.FindFirst(ClaimTypes.NameIdentifier)?.Value ?? User.FindFirst("sub")?.Value;
        return Guid.TryParse(val, out userId);
    }

    private static PhilanthropistRequestResponseDto MapToResponseDto(PhilanthropistRequest req, ApplicationUser? user)
    {
        return new PhilanthropistRequestResponseDto
        {
            Id = req.Id,
            UserId = req.UserId,
            UserEmail = user?.Email ?? string.Empty,
            UserFullName = user?.FullName,
            OrganizationName = req.OrganizationName,
            TaxIdOrIdentityNumber = req.TaxIdOrIdentityNumber,
            Bio = req.Bio,
            WebsiteOrSocialUrl = req.WebsiteOrSocialUrl,
            Status = req.Status,
            AdminNotes = req.AdminNotes,
            ReviewedBy = req.ReviewedBy,
            ReviewedAt = req.ReviewedAt,
            CreatedAt = req.CreatedAt
        };
    }
}
