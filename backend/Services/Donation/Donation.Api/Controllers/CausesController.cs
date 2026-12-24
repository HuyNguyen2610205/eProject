using Donation.Api.DTOs.Requests;
using Donation.Api.DTOs.Responses;
using Donation.Api.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Donation.Api.Controllers;

[ApiController]
[Route("api/donations/campaigns")]
[Route("api/donations/causes")]
public class CampaignsController : ControllerBase
{
    private readonly ICauseService _causeService;

    public CampaignsController(ICauseService causeService)
    {
        _causeService = causeService;
    }

    [HttpGet]
    [ProducesResponseType(typeof(CampaignListResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    public async Task<IActionResult> GetAllCampaigns([FromQuery] bool includeInactive = false)
    {
        if (includeInactive)
        {
            if (User.Identity?.IsAuthenticated != true)
            {
                return Unauthorized(ApiResponse<List<CauseResponse>>.Fail("Bạn cần đăng nhập với quyền Quản trị viên để xem danh sách chiến dịch chưa công bố."));
            }

            if (!User.IsInRole("Admin"))
            {
                return StatusCode(StatusCodes.Status403Forbidden, ApiResponse<List<CauseResponse>>.Fail("Chỉ Quản trị viên mới được phép truy cập danh sách chiến dịch chưa công bố."));
            }
        }

        var result = await _causeService.GetAllCausesAsync(includeInactive);
        return Ok(result);
    }

    [HttpGet("my")]
    [Authorize(Roles = "Philanthropist")]
    [ProducesResponseType(typeof(ApiResponse<List<CauseResponse>>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetMyCampaigns()
    {
        var userIdStr = User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value
                     ?? User.FindFirst("sub")?.Value;
        if (!Guid.TryParse(userIdStr, out var userId))
        {
            return Unauthorized(ApiResponse<List<CauseResponse>>.Fail("Không xác định được danh tính người dùng."));
        }

        var result = await _causeService.GetMyCausesAsync(userId);
        return Ok(result);
    }

    [HttpGet("{idOrSlug}")]
    [ProducesResponseType(typeof(ApiResponse<CauseResponse>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<CauseResponse>), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetCampaign(string idOrSlug)
    {
        var result = await _causeService.GetCauseByIdOrSlugAsync(idOrSlug, includeUnpublished: false);
        if (!result.Success)
        {
            return NotFound(result);
        }
        return Ok(result);
    }

    [HttpGet("admin/{idOrSlug}")]
    [Authorize(Roles = "Admin")]
    [ProducesResponseType(typeof(ApiResponse<CauseResponse>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<CauseResponse>), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetCampaignForAdmin(string idOrSlug)
    {
        var result = await _causeService.GetCauseByIdOrSlugAsync(idOrSlug, includeUnpublished: true);
        if (!result.Success)
        {
            return NotFound(result);
        }
        return Ok(result);
    }

    [HttpPost]
    [Authorize(Roles = "Admin,Philanthropist")]
    [ProducesResponseType(typeof(ApiResponse<CauseResponse>), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ApiResponse<CauseResponse>), StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> CreateCampaign([FromBody] CreateCauseRequest request)
    {
        var isAdmin = User.IsInRole("Admin");
        var userIdStr = User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value
                     ?? User.FindFirst("sub")?.Value;
        Guid? creatorUserId = Guid.TryParse(userIdStr, out var parsedId) ? parsedId : null;

        var approvalStatus = isAdmin ? "Approved" : "PendingApproval";
        bool? forceIsActive = isAdmin ? null : false;

        var result = await _causeService.CreateCauseAsync(request, creatorUserId, approvalStatus, forceIsActive);
        if (!result.Success)
        {
            return BadRequest(result);
        }
        return CreatedAtAction(nameof(GetCampaign), new { idOrSlug = result.Data!.Id }, result);
    }

    [HttpPut("{id:int}/approve")]
    [Authorize(Roles = "Admin")]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> ApproveCampaign(int id)
    {
        var result = await _causeService.ApproveCampaignAsync(id, ActorUserId);
        if (!result.Success)
        {
            return result.Message.Contains("Không tìm thấy", StringComparison.OrdinalIgnoreCase)
                ? NotFound(result)
                : BadRequest(result);
        }
        return Ok(result);
    }

    [HttpPut("{id:int}/reject")]
    [Authorize(Roles = "Admin")]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> RejectCampaign(int id)
    {
        var result = await _causeService.RejectCampaignAsync(id, ActorUserId);
        if (!result.Success)
        {
            return result.Message.Contains("Không tìm thấy", StringComparison.OrdinalIgnoreCase)
                ? NotFound(result)
                : BadRequest(result);
        }
        return Ok(result);
    }

    [HttpPut("{id:int}")]
    [Authorize(Roles = "Admin")]
    [ProducesResponseType(typeof(ApiResponse<CauseResponse>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<CauseResponse>), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ApiResponse<CauseResponse>), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> UpdateCampaign(int id, [FromBody] UpdateCauseRequest request)
    {
        var result = await _causeService.UpdateCauseAsync(id, request, allowPublishFromDraft: true, actorUserId: ActorUserId);
        if (!result.Success)
        {
            return BadRequest(result);
        }
        return Ok(result);
    }

    private Guid? ActorUserId => Guid.TryParse(
        User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value ?? User.FindFirst("sub")?.Value,
        out var id) ? id : null;

    public sealed record ChangeCampaignStatusRequest(string Action, string ExpectedStatus);

    [HttpPatch("{id:int}/status")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> ChangeCampaignStatus(int id, ChangeCampaignStatusRequest request)
    {
        if (request.Action is not ("publish" or "pause" or "resume" or "complete" or "archive" or "restore"))
            return BadRequest(ApiResponse<bool>.Fail("Thao tác không được hỗ trợ."));
        return StatusResult(await _causeService.ChangeStatusAsync(id, request.Action, ActorUserId, request.ExpectedStatus));
    }

    [HttpDelete("{id:int}")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> DeleteDraft(int id) =>
        StatusResult(await _causeService.ChangeStatusAsync(id, "delete", ActorUserId, "DRAFT"));

    [HttpGet("admin/{id:int}/status-history")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> GetStatusHistory(int id) =>
        Ok(ApiResponse<List<Donation.Api.Data.Entities.CampaignStatusHistory>>.Ok(await _causeService.GetStatusHistoryAsync(id)));

    private IActionResult StatusResult(ApiResponse<bool> result) => result.Success ? Ok(result) :
        result.Message.StartsWith("Không tìm thấy", StringComparison.Ordinal) ? NotFound(result) : Conflict(result);

    [HttpPatch("{id:int}/archive")]
    [Authorize(Roles = "Admin")]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> ArchiveCampaign(int id)
    {
        return StatusResult(await _causeService.ArchiveCampaignAsync(id, ActorUserId));
    }

    [HttpPatch("{id:int}/submit")]
    [Authorize(Roles = "Philanthropist")]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> SubmitCampaignForApproval(int id)
    {
        var userIdStr = User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value
                     ?? User.FindFirst("sub")?.Value;
        if (!Guid.TryParse(userIdStr, out var userId))
        {
            return Unauthorized(ApiResponse<bool>.Fail("Không xác định được danh tính người dùng."));
        }

        var result = await _causeService.SubmitForApprovalAsync(id, userId);
        if (!result.Success)
        {
            return BadRequest(result);
        }
        return Ok(result);
    }

    [HttpPatch("{id:int}/toggle-status")]
    [Authorize(Roles = "Admin")]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> ToggleCampaignStatus(int id)
    {
        var result = await _causeService.ToggleCauseStatusAsync(id, ActorUserId);
        if (!result.Success)
        {
            return result.Message.Contains("Không tìm thấy", StringComparison.OrdinalIgnoreCase)
                ? NotFound(result)
                : BadRequest(result);
        }
        return Ok(result);
    }
}
