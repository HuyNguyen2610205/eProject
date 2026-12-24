using System.Globalization;
using System.Security.Claims;
using Donation.Api.Data;
using Donation.Api.DTOs.Responses;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Donation.Api.Controllers;

public class PhilanthropistImpactSummaryResponse
{
    public decimal TotalDonatedAmount { get; set; }
    public int SuccessfulDonationsCount { get; set; }
    public int EstimatedMealsDelivered { get; set; }
    public int EstimatedChildrenSupported { get; set; }
    public string CertificateCode { get; set; } = string.Empty;
    public string DonorName { get; set; } = string.Empty;
    public string DonorEmail { get; set; } = string.Empty;
    public DateTime? VerifiedAt { get; set; }
    public int SponsoredCampaignsCount { get; set; }
}

[ApiController]
[Route("api/donations/philanthropist")]
public class PhilanthropyMetricsController : ControllerBase
{
    private readonly DonationDbContext _dbContext;
    private readonly ILogger<PhilanthropyMetricsController> _logger;

    public PhilanthropyMetricsController(
        DonationDbContext dbContext,
        ILogger<PhilanthropyMetricsController> logger)
    {
        _dbContext = dbContext;
        _logger = logger;
    }

    /// <summary>
    /// Lấy báo cáo tác động thiện nguyện đối soát trực tiếp từ cơ sở dữ liệu quyên góp (SQL Server)
    /// </summary>
    [HttpGet("impact-summary")]
    [Authorize(Roles = "Philanthropist,Admin")]
    [ProducesResponseType(typeof(ApiResponse<PhilanthropistImpactSummaryResponse>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<PhilanthropistImpactSummaryResponse>), StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> GetImpactSummary()
    {
        var userIdStr = User.FindFirst(ClaimTypes.NameIdentifier)?.Value
                     ?? User.FindFirst("sub")?.Value;

        if (!Guid.TryParse(userIdStr, out var userId))
        {
            return Unauthorized(ApiResponse<PhilanthropistImpactSummaryResponse>.Fail("Không xác định được danh tính nhà từ thiện."));
        }

        var donorName = User.FindFirst("name")?.Value ?? User.FindFirst(ClaimTypes.Name)?.Value ?? "Nhà hảo tâm";
        var donorEmail = User.FindFirst(ClaimTypes.Email)?.Value ?? string.Empty;

        // Đối soát trực tiếp từ bảng Donations (chỉ lấy giao dịch Thành công)
        var userDonations = await _dbContext.Donations
            .AsNoTracking()
            .Where(d => d.UserId == userId && (d.Status == "Successful" || d.Status == "Completed"))
            .ToListAsync();

        var totalAmount = userDonations.Sum(d => d.Amount);
        var donationsCount = userDonations.Count;

        // Công thức chuẩn hóa minh bạch theo đơn giá tác động:
        // - 1 bữa ăn dinh dưỡng học đường = $2.5
        // - 1 gói hỗ trợ học tập toàn diện cho trẻ em = $25.0
        var meals = (int)Math.Floor(totalAmount / 2.5m);
        var children = (int)Math.Floor(totalAmount / 25.0m);

        // Chỉ tính chiến dịch của nhà từ thiện đã được duyệt và chưa lưu trữ.
        var sponsoredCampaignsCount = await _dbContext.Causes
            .AsNoTracking()
            .CountAsync(c => c.CreatorUserId == userId && c.ApprovalStatus == "Approved" && !c.IsArchived);

        DateTime? verifiedAt = DateTime.TryParseExact(
            User.FindFirst(GiveAidClaimTypes.PhilanthropistVerifiedAt)?.Value,
            "O", CultureInfo.InvariantCulture, DateTimeStyles.RoundtripKind, out var approvedAt)
            ? approvedAt
            : null;
        var certCode = $"RT-PLT-{verifiedAt?.Year ?? DateTime.UtcNow.Year}-{userId.ToString()[..8].ToUpperInvariant()}";

        var response = new PhilanthropistImpactSummaryResponse
        {
            TotalDonatedAmount = totalAmount,
            SuccessfulDonationsCount = donationsCount,
            EstimatedMealsDelivered = meals,
            EstimatedChildrenSupported = children,
            CertificateCode = certCode,
            DonorName = donorName,
            DonorEmail = donorEmail,
            VerifiedAt = verifiedAt,
            SponsoredCampaignsCount = sponsoredCampaignsCount
        };

        _logger.LogInformation("Đã kết xuất báo cáo tác động cho Nhà từ thiện {UserId}: Tổng ${Amount}, {Count} lần đóng góp.", userId, totalAmount, donationsCount);

        return Ok(ApiResponse<PhilanthropistImpactSummaryResponse>.Ok(response, "Đối soát dữ liệu tác động thành công từ sổ cái quyên góp."));
    }
}
