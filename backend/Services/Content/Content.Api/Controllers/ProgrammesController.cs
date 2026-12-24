using Content.Api.DTOs;
using Content.Api.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Security.Claims;

namespace Content.Api.Controllers;

[ApiController]
[Route("api/content/[controller]")]
public class ProgrammesController : ControllerBase
{
    private readonly IProgrammeService _programmeService;

    public ProgrammesController(IProgrammeService programmeService)
    {
        _programmeService = programmeService;
    }

    [HttpGet]
    [ProducesResponseType(typeof(ApiResponse<List<ProgrammeResponse>>), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    public async Task<IActionResult> GetAllProgrammes(
        [FromQuery] string? status = null,
        [FromQuery] string? category = null,
        [FromQuery] int? ngoId = null,
        [FromQuery] bool? isFeatured = null,
        [FromQuery] bool includeInactive = false)
    {
        if (includeInactive)
        {
            if (User.Identity?.IsAuthenticated != true)
            {
                return Unauthorized(ApiResponse<List<ProgrammeResponse>>.Fail("Bạn cần đăng nhập với quyền Quản trị viên."));
            }

            if (!User.IsInRole("Admin"))
            {
                return StatusCode(StatusCodes.Status403Forbidden, ApiResponse<List<ProgrammeResponse>>.Fail("Chỉ Quản trị viên mới được phép xem toàn bộ chương trình ẩn."));
            }
        }

        var result = await _programmeService.GetAllProgrammesAsync(status, category, ngoId, isFeatured, includeInactive);
        return Ok(result);
    }

    [HttpGet("{id:int}")]
    [ProducesResponseType(typeof(ApiResponse<ProgrammeResponse>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<ProgrammeResponse>), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetProgrammeById(int id)
    {
        var result = await _programmeService.GetProgrammeByIdAsync(id, includeHidden: false);
        if (!result.Success)
        {
            return NotFound(result);
        }
        return Ok(result);
    }

    [HttpGet("admin/{id:int}")]
    [Authorize(Roles = "Admin")]
    [ProducesResponseType(typeof(ApiResponse<ProgrammeResponse>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<ProgrammeResponse>), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetProgrammeByIdForAdmin(int id)
    {
        var result = await _programmeService.GetProgrammeByIdAsync(id, includeHidden: true);
        if (!result.Success)
        {
            return NotFound(result);
        }
        return Ok(result);
    }

    [HttpPost]
    [Authorize(Roles = "Admin")]
    [ProducesResponseType(typeof(ApiResponse<ProgrammeResponse>), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ApiResponse<ProgrammeResponse>), StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> CreateProgramme([FromBody] CreateProgrammeRequest request)
    {
        var result = await _programmeService.CreateProgrammeAsync(request);
        if (!result.Success)
        {
            return BadRequest(result);
        }
        return CreatedAtAction(nameof(GetProgrammeById), new { id = result.Data!.Id }, result);
    }

    [HttpPut("{id:int}")]
    [Authorize(Roles = "Admin")]
    [ProducesResponseType(typeof(ApiResponse<ProgrammeResponse>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<ProgrammeResponse>), StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> UpdateProgramme(int id, [FromBody] UpdateProgrammeRequest request)
    {
        var result = await _programmeService.UpdateProgrammeAsync(id, request);
        if (!result.Success)
        {
            return BadRequest(result);
        }
        return Ok(result);
    }

    [HttpDelete("{id:int}")]
    [Authorize(Roles = "Admin")]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> DeleteProgramme(int id)
    {
        var result = await _programmeService.DeleteProgrammeAsync(id);
        if (!result.Success)
        {
            return NotFound(result);
        }
        return Ok(result);
    }

    [HttpPost("{id:int}/register")]
    [Authorize]
    [ProducesResponseType(typeof(ApiResponse<ProgrammeRegistrationResponse>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<ProgrammeRegistrationResponse>), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    public async Task<IActionResult> RegisterProgramme(int id, [FromBody] RegisterProgrammeRequest request)
    {
        var emailVerifiedClaim = User.FindFirstValue("email_verified");
        if (string.Equals(emailVerifiedClaim, "false", StringComparison.OrdinalIgnoreCase))
        {
            return StatusCode(
                StatusCodes.Status403Forbidden,
                ApiResponse<ProgrammeRegistrationResponse>.Fail("Vui lòng xác thực email trước khi đăng ký tham gia chương trình."));
        }

        var userIdClaim = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
        var userEmail = User.FindFirstValue(ClaimTypes.Email) ?? User.FindFirstValue("email");
        if (!Guid.TryParse(userIdClaim, out var userId) || string.IsNullOrWhiteSpace(userEmail))
        {
            return Unauthorized(ApiResponse<ProgrammeRegistrationResponse>.Fail("Vui lòng đăng nhập bằng tài khoản đã xác thực email."));
        }

        var result = await _programmeService.RegisterProgrammeAsync(id, request, userId, userEmail);
        if (!result.Success)
        {
            return BadRequest(result);
        }
        return Ok(result);
    }

    [HttpGet("{id:int}/registrations")]
    [Authorize(Roles = "Admin")]
    [ProducesResponseType(typeof(ApiResponse<List<ProgrammeRegistrationResponse>>), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    public async Task<IActionResult> GetProgrammeRegistrations(int id)
    {
        var result = await _programmeService.GetProgrammeRegistrationsAsync(id);
        return Ok(result);
    }

    [HttpPut("registrations/{registrationId:int}/approve")]
    [Authorize(Roles = "Admin")]
    [ProducesResponseType(typeof(ApiResponse<ProgrammeRegistrationResponse>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<ProgrammeRegistrationResponse>), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ApiResponse<ProgrammeRegistrationResponse>), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> ApproveRegistration(int registrationId)
    {
        var adminIdClaim = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
        if (!Guid.TryParse(adminIdClaim, out var adminUserId))
        {
            return Unauthorized(ApiResponse<ProgrammeRegistrationResponse>.Fail("Không xác định được danh tính Quản trị viên."));
        }

        var result = await _programmeService.ReviewRegistrationAsync(registrationId, approved: true, adminUserId);
        if (!result.Success)
        {
            return result.Message.Contains("Không tìm thấy", StringComparison.OrdinalIgnoreCase)
                ? NotFound(result)
                : BadRequest(result);
        }
        return Ok(result);
    }

    [HttpPut("registrations/{registrationId:int}/reject")]
    [Authorize(Roles = "Admin")]
    [ProducesResponseType(typeof(ApiResponse<ProgrammeRegistrationResponse>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<ProgrammeRegistrationResponse>), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ApiResponse<ProgrammeRegistrationResponse>), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> RejectRegistration(int registrationId, [FromBody] ReviewProgrammeRegistrationRequest? request = null)
    {
        var adminIdClaim = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
        if (!Guid.TryParse(adminIdClaim, out var adminUserId))
        {
            return Unauthorized(ApiResponse<ProgrammeRegistrationResponse>.Fail("Không xác định được danh tính Quản trị viên."));
        }

        var result = await _programmeService.ReviewRegistrationAsync(registrationId, approved: false, adminUserId, request?.RejectionReason);
        if (!result.Success)
        {
            return result.Message.Contains("Không tìm thấy", StringComparison.OrdinalIgnoreCase)
                ? NotFound(result)
                : BadRequest(result);
        }
        return Ok(result);
    }

    [HttpGet("my-registrations")]
    [Authorize]
    [ProducesResponseType(typeof(ApiResponse<List<ProgrammeRegistrationResponse>>), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> GetMyRegistrations()
    {
        var userIdClaim = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
        if (!Guid.TryParse(userIdClaim, out var userId))
        {
            return Unauthorized(ApiResponse<List<ProgrammeRegistrationResponse>>.Fail("Không thể xác thực thông tin tài khoản."));
        }

        var result = await _programmeService.GetUserRegistrationsAsync(userId);
        return Ok(result);
    }
}
