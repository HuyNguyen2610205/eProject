using System.Security.Claims;
using Identity.Api.Authorization;
using Identity.Api.Configurations;
using Identity.Api.DTOs.Responses;
using Identity.Api.Services.Interfaces;
using Microsoft.AspNetCore.Mvc;

namespace Identity.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class UsersController : ControllerBase
{
    private readonly IUserService _userService;

    public UsersController(IUserService userService)
    {
        _userService = userService;
    }

    /// <summary>
    /// Lấy danh sách người dùng hệ thống (phân trang, tìm kiếm theo email/họ tên, lọc theo trạng thái)
    /// </summary>
    [HttpGet]
    [HasPermission(AppPermissions.Users.View)]
    [ProducesResponseType(typeof(ApiResponse<PagedResponse<UserListItemResponse>>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<PagedResponse<UserListItemResponse>>), StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> GetUsers(
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 10,
        [FromQuery] string? search = null,
        [FromQuery] bool? isActive = null,
        [FromQuery] bool? isLocked = null)
    {
        var result = await _userService.GetUsersAsync(page, pageSize, search, isActive, isLocked);
        return Ok(result);
    }

    /// <summary>
    /// Lấy chi tiết tài khoản: vai trò, trạng thái khóa, nghề nghiệp, ngày tạo
    /// </summary>
    [HttpGet("{id:guid}")]
    [HasPermission(AppPermissions.Users.View)]
    [ProducesResponseType(typeof(ApiResponse<UserDetailResponse>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<UserDetailResponse>), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetUserById([FromRoute] Guid id)
    {
        var result = await _userService.GetUserByIdAsync(id);
        if (!result.Success)
        {
            return NotFound(result);
        }

        return Ok(result);
    }

    /// <summary>
    /// Khóa tài khoản người dùng. Truyền `days` để khóa có thời hạn (vd: 7), bỏ trống để khóa vĩnh viễn.
    /// Không thể khóa chính mình hoặc tài khoản quản trị viên khác.
    /// </summary>
    [HttpPut("{id:guid}/lock")]
    [HasPermission(AppPermissions.Users.Edit)]
    [ProducesResponseType(typeof(ApiResponse<UserDetailResponse>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<UserDetailResponse>), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ApiResponse<UserDetailResponse>), StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> LockUser([FromRoute] Guid id, [FromQuery] int? days = null)
    {
        if (!TryGetActorId(out var actorId))
        {
            return Unauthorized(ApiResponse<UserDetailResponse>.Fail("Không xác định được danh tính người dùng."));
        }

        var result = await _userService.LockUserAsync(id, days, actorId);
        if (!result.Success)
        {
            return BadRequest(result);
        }

        return Ok(result);
    }

    /// <summary>
    /// Mở khóa tài khoản người dùng và reset số lần đăng nhập sai
    /// </summary>
    [HttpPut("{id:guid}/unlock")]
    [HasPermission(AppPermissions.Users.Edit)]
    [ProducesResponseType(typeof(ApiResponse<UserDetailResponse>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<UserDetailResponse>), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ApiResponse<UserDetailResponse>), StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> UnlockUser([FromRoute] Guid id)
    {
        if (!TryGetActorId(out var actorId))
        {
            return Unauthorized(ApiResponse<UserDetailResponse>.Fail("Không xác định được danh tính người dùng."));
        }

        var result = await _userService.UnlockUserAsync(id);
        if (!result.Success)
        {
            return BadRequest(result);
        }

        return Ok(result);
    }

    private bool TryGetActorId(out Guid actorId)
    {
        var userIdStr = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
        return Guid.TryParse(userIdStr, out actorId);
    }
}
