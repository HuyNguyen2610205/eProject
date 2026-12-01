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
    [ProducesResponseType(typeof(ApiResponse<List<CauseResponse>>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetAllCampaigns([FromQuery] bool includeInactive = false)
    {
        var result = await _causeService.GetAllCausesAsync(includeInactive);
        return Ok(result);
    }

    [HttpGet("{idOrSlug}")]
    [ProducesResponseType(typeof(ApiResponse<CauseResponse>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<CauseResponse>), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetCampaign(string idOrSlug)
    {
        var result = await _causeService.GetCauseByIdOrSlugAsync(idOrSlug);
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
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> ApproveCampaign(int id)
    {
        var result = await _causeService.ApproveCampaignAsync(id);
        if (!result.Success)
        {
            return NotFound(result);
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
        var result = await _causeService.UpdateCauseAsync(id, request);
        if (!result.Success)
        {
            return BadRequest(result);
        }
        return Ok(result);
    }

    [HttpPatch("{id:int}/toggle-status")]
    [Authorize(Roles = "Admin")]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> ToggleCampaignStatus(int id)
    {
        var result = await _causeService.ToggleCauseStatusAsync(id);
        if (!result.Success)
        {
            return NotFound(result);
        }
        return Ok(result);
    }
}
