using System.Security.Claims;
using Donation.Api.DTOs.Requests;
using Donation.Api.DTOs.Responses;
using Donation.Api.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace Donation.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class DonationsController : ControllerBase
{
    private readonly IDonationService _donationService;

    public DonationsController(IDonationService donationService)
    {
        _donationService = donationService;
    }

    [HttpPost]
    [Authorize]
    [ProducesResponseType(typeof(ApiResponse<DonationReceiptResponse>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<DonationReceiptResponse>), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ApiResponse<DonationReceiptResponse>), StatusCodes.Status409Conflict)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> Donate([FromBody] DonateRequest request)
    {
        var userIdClaim = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
        if (!Guid.TryParse(userIdClaim, out var userId))
        {
            return Unauthorized(ApiResponse<DonationReceiptResponse>.Fail("Vui lòng đăng nhập hoặc tạo tài khoản để thực hiện quyên góp."));
        }

        if (string.IsNullOrWhiteSpace(request.IdempotencyKey) &&
            Request.Headers.TryGetValue("Idempotency-Key", out var headerKey))
        {
            request.IdempotencyKey = headerKey.FirstOrDefault();
            if (request.IdempotencyKey?.Length > DonateRequest.MaxIdempotencyKeyLength)
            {
                return BadRequest(ApiResponse<DonationReceiptResponse>.Fail(DonateRequest.IdempotencyKeyLengthError));
            }
        }

        var idempotencyScope = $"user:{userId:D}";
        var result = await _donationService.ProcessDonationAsync(request, userId, idempotencyScope);
        if (!result.Success)
        {
            if (result.Errors?.Contains("IDEMPOTENCY_KEY_CONFLICT") == true)
            {
                return Conflict(result);
            }

            if (result.Errors?.Contains("PAYMENT_SIMULATION_FAILED") == true)
            {
                return StatusCode(StatusCodes.Status402PaymentRequired, result);
            }

            return BadRequest(result);
        }

        return Ok(result);
    }

    [HttpGet("track/{transactionCode}")]
    [AllowAnonymous]
    [EnableRateLimiting("tracking-limit")]
    [ProducesResponseType(typeof(ApiResponse<PublicDonationTrackResponse>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<PublicDonationTrackResponse>), StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status429TooManyRequests)]
    public async Task<IActionResult> TrackDonation(string transactionCode, [FromQuery] string? token = null)
    {
        Guid? requesterUserId = null;
        var isAdmin = false;

        if (User.Identity?.IsAuthenticated == true)
        {
            var userIdClaim = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
            if (Guid.TryParse(userIdClaim, out var parsedId))
            {
                requesterUserId = parsedId;
            }
            isAdmin = User.IsInRole("Admin");
        }

        var result = await _donationService.TrackDonationAsync(transactionCode, token, requesterUserId, isAdmin);
        if (!result.Success)
        {
            return NotFound(result);
        }

        return Ok(result);
    }

    [HttpPost("track/{transactionCode}/rotate-token")]
    [Authorize]
    [EnableRateLimiting("tracking-limit")]
    [ProducesResponseType(typeof(ApiResponse<TrackingTokenRotateResponse>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<TrackingTokenRotateResponse>), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ApiResponse<TrackingTokenRotateResponse>), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> RotateTrackingToken(string transactionCode)
    {
        var userIdClaim = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
        if (!Guid.TryParse(userIdClaim, out var requesterUserId))
        {
            return Unauthorized(ApiResponse<TrackingTokenRotateResponse>.Fail("Không thể xác thực thông tin người dùng."));
        }

        var isAdmin = User.IsInRole("Admin");
        var result = await _donationService.RotateTrackingTokenAsync(transactionCode, requesterUserId, isAdmin);
        if (!result.Success)
        {
            if (result.Message.Contains("không có quyền", StringComparison.OrdinalIgnoreCase))
            {
                return StatusCode(StatusCodes.Status403Forbidden, result);
            }
            if (result.Message.Contains("không hợp lệ", StringComparison.OrdinalIgnoreCase))
            {
                return BadRequest(result);
            }
            if (result.Message.Contains("Không thể cấp lại", StringComparison.OrdinalIgnoreCase))
            {
                return StatusCode(StatusCodes.Status500InternalServerError, result);
            }
            return NotFound(result);
        }

        return Ok(result);
    }

    [HttpGet("my-history")]
    [Authorize]
    [ProducesResponseType(typeof(DonationHistoryResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> GetMyDonationHistory([FromQuery] int page = 1, [FromQuery] int pageSize = 20)
    {
        var userIdClaim = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
        if (!Guid.TryParse(userIdClaim, out var userId))
        {
            return Unauthorized(ApiResponse<List<DonationResponse>>.Fail("Không thể xác thực thông tin định danh người dùng."));
        }

        var result = await _donationService.GetUserDonationHistoryAsync(userId, page, pageSize);
        return Ok(result);
    }

    [HttpGet("admin/stats")]
    [Authorize(Roles = "Admin")]
    [ProducesResponseType(typeof(ApiResponse<DonationSummaryResponse>), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    public async Task<IActionResult> GetDonationStats()
    {
        var result = await _donationService.GetDonationSummaryAsync();
        return Ok(result);
    }

    [HttpGet("admin/trends")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> GetDonationTrends([FromQuery] string timeZone, CancellationToken cancellationToken)
    {
        if (!TimeZoneInfo.TryFindSystemTimeZoneById(timeZone, out var zone))
            return BadRequest(ApiResponse<List<DonationDayTotal>>.Fail("Unknown time zone."));

        var windowsId = zone.Id;
        if (zone.HasIanaId && !TimeZoneInfo.TryConvertIanaIdToWindowsId(zone.Id, out windowsId))
            return BadRequest(ApiResponse<List<DonationDayTotal>>.Fail("Unsupported time zone."));

        var localYear = TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, zone).Year;
        // Include every local day in the four calendar years shown on the dashboard.
        var fromUtc = new DateTime(localYear - 3, 1, 1, 0, 0, 0, DateTimeKind.Utc).AddDays(-1);
        var totals = await _donationService.GetDailyTotalsAsync(windowsId, fromUtc, cancellationToken);
        return Ok(ApiResponse<List<DonationDayTotal>>.Ok(totals));
    }

    [HttpGet("admin/receipts/{id:guid}")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> GetAdminReceipt(Guid id)
    {
        var receipt = await _donationService.GetAdminReceiptAsync(id);
        return receipt == null ? NotFound() : Ok(ApiResponse<DonationResponse>.Ok(receipt));
    }

    [HttpGet("admin/all")]
    [Authorize(Roles = "Admin")]
    [ProducesResponseType(typeof(ApiResponse<List<DonationResponse>>), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    public async Task<IActionResult> GetAllDonations(
        [FromQuery] string? status = null,
        [FromQuery] int? causeId = null,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20)
    {
        var result = await _donationService.GetAllDonationsAsync(status, causeId, page, pageSize);
        return Ok(result);
    }

    [HttpGet("admin/donors")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> GetDonors([FromQuery] DonorDirectoryQuery request, CancellationToken cancellationToken)
    {
        var result = await _donationService.GetDonorsAsync(request, cancellationToken);
        return Ok(ApiResponse<PagedResult<DonorSummaryResponse>>.Ok(result));
    }

    [HttpGet("admin/donors/{id:guid}/gifts")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> GetDonorGifts(Guid id, CancellationToken cancellationToken,
        [FromQuery] int page = 1, [FromQuery] int pageSize = 15)
    {
        var result = await _donationService.GetDonorGiftsAsync(id, page, pageSize, cancellationToken);
        return result == null
            ? NotFound(ApiResponse<PagedResult<DonorGiftResponse>>.Fail("Không tìm thấy nhà hảo tâm."))
            : Ok(ApiResponse<PagedResult<DonorGiftResponse>>.Ok(result));
    }
}
