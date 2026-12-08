using Donation.Api.Data;
using Donation.Api.Data.Entities;
using Donation.Api.DTOs.Requests;
using Donation.Api.DTOs.Responses;
using Donation.Api.Services.Interfaces;
using Microsoft.EntityFrameworkCore;
using System.Text.RegularExpressions;

namespace Donation.Api.Services.Implementations;

public class CauseService : ICauseService
{
    private readonly DonationDbContext _dbContext;
    private readonly ILogger<CauseService> _logger;

    public CauseService(DonationDbContext dbContext, ILogger<CauseService> logger)
    {
        _dbContext = dbContext;
        _logger = logger;
    }

    public async Task<ApiResponse<List<CauseResponse>>> GetAllCausesAsync(bool includeInactive = false)
    {
        var query = _dbContext.Causes.AsNoTracking();
        if (!includeInactive)
        {
            query = query.Where(c => c.IsActive && !c.IsArchived && c.ApprovalStatus == "Approved");
        }

        var causes = await query
            .OrderBy(c => c.DisplayOrder)
            .ThenBy(c => c.Name)
            .Select(c => new CauseResponse
            {
                Id = c.Id,
                Name = c.Name,
                Slug = c.Slug,
                Description = c.Description,
                IconUrl = c.IconUrl,
                ImageUrl = c.ImageUrl,
                IsActive = c.IsActive,
                IsArchived = c.IsArchived,
                FundingGoal = c.FundingGoal,
                StartDate = c.StartDate,
                EndDate = c.EndDate,
                ApprovalStatus = c.ApprovalStatus ?? "Approved",
                CreatorUserId = c.CreatorUserId,
                DisplayOrder = c.DisplayOrder,
                TotalRaised = c.Donations.Where(d => d.Status == "Successful").Sum(d => d.Amount),
                TotalDonationsCount = c.Donations.Count(d => d.Status == "Successful"),
                CreatedAt = c.CreatedAt,
                UpdatedAt = c.UpdatedAt
            })
            .ToListAsync();

        return ApiResponse<List<CauseResponse>>.Ok(causes);
    }

    public async Task<ApiResponse<List<CauseResponse>>> GetMyCausesAsync(Guid creatorUserId)
    {
        var causes = await _dbContext.Causes
            .AsNoTracking()
            .Where(c => c.CreatorUserId == creatorUserId)
            .OrderByDescending(c => c.CreatedAt)
            .Select(c => new CauseResponse
            {
                Id = c.Id,
                Name = c.Name,
                Slug = c.Slug,
                Description = c.Description,
                IconUrl = c.IconUrl,
                ImageUrl = c.ImageUrl,
                IsActive = c.IsActive,
                IsArchived = c.IsArchived,
                FundingGoal = c.FundingGoal,
                StartDate = c.StartDate,
                EndDate = c.EndDate,
                ApprovalStatus = c.ApprovalStatus ?? "PendingApproval",
                CreatorUserId = c.CreatorUserId,
                DisplayOrder = c.DisplayOrder,
                TotalRaised = c.Donations.Where(d => d.Status == "Successful").Sum(d => d.Amount),
                TotalDonationsCount = c.Donations.Count(d => d.Status == "Successful"),
                CreatedAt = c.CreatedAt,
                UpdatedAt = c.UpdatedAt
            })
            .ToListAsync();

        return ApiResponse<List<CauseResponse>>.Ok(causes);
    }

    public async Task<ApiResponse<CauseResponse>> GetCauseByIdOrSlugAsync(string idOrSlug, bool includeUnpublished = false)
    {
        var isId = int.TryParse(idOrSlug, out var id);
        var normalizedSlug = idOrSlug.ToLower().Trim();

        var query = _dbContext.Causes
            .AsNoTracking()
            .Where(c => isId ? c.Id == id : c.Slug == normalizedSlug);

        if (!includeUnpublished)
        {
            query = query.Where(c => c.IsActive && !c.IsArchived && c.ApprovalStatus == "Approved");
        }

        var cause = await query
            .Select(c => new CauseResponse
            {
                Id = c.Id,
                Name = c.Name,
                Slug = c.Slug,
                Description = c.Description,
                IconUrl = c.IconUrl,
                ImageUrl = c.ImageUrl,
                IsActive = c.IsActive,
                IsArchived = c.IsArchived,
                FundingGoal = c.FundingGoal,
                StartDate = c.StartDate,
                EndDate = c.EndDate,
                ApprovalStatus = c.ApprovalStatus ?? "Approved",
                CreatorUserId = c.CreatorUserId,
                DisplayOrder = c.DisplayOrder,
                TotalRaised = c.Donations.Where(d => d.Status == "Successful").Sum(d => d.Amount),
                TotalDonationsCount = c.Donations.Count(d => d.Status == "Successful"),
                CreatedAt = c.CreatedAt,
                UpdatedAt = c.UpdatedAt
            })
            .FirstOrDefaultAsync();

        if (cause == null)
        {
            return ApiResponse<CauseResponse>.Fail("Không tìm thấy danh mục quyên góp.");
        }

        return ApiResponse<CauseResponse>.Ok(cause);
    }

    public async Task<ApiResponse<CauseResponse>> CreateCauseAsync(CreateCauseRequest request, Guid? creatorUserId = null, string approvalStatus = "Approved", bool? forceIsActive = null)
    {
        if (request.FundingGoal <= 0)
        {
            return ApiResponse<CauseResponse>.Fail("Mục tiêu gây quỹ phải lớn hơn 0.");
        }

        if (request.StartDate.HasValue && request.EndDate.HasValue && request.StartDate.Value.Date > request.EndDate.Value.Date)
        {
            return ApiResponse<CauseResponse>.Fail("Ngày bắt đầu không được lớn hơn ngày kết thúc chiến dịch.");
        }

        var slug = string.IsNullOrWhiteSpace(request.Slug)
            ? GenerateSlug(request.Name)
            : request.Slug.ToLower().Trim();

        var exists = await _dbContext.Causes.AnyAsync(c => c.Slug == slug);
        if (exists)
        {
            return ApiResponse<CauseResponse>.Fail("Mã định danh (Slug) của danh mục đã tồn tại.");
        }

        var effectiveApprovalStatus = request.SaveAsDraft ? "Draft" : approvalStatus;
        var isApproved = string.Equals(effectiveApprovalStatus, "Approved", StringComparison.OrdinalIgnoreCase);

        if (!TryValidateImageUrl(request.ImageUrl, out var normalizedImageUrl, out var imageUrlError))
        {
            return ApiResponse<CauseResponse>.Fail(imageUrlError!);
        }

        var cause = new Cause
        {
            Name = request.Name.Trim(),
            Slug = slug,
            Description = request.Description?.Trim(),
            IconUrl = request.IconUrl?.Trim(),
            ImageUrl = normalizedImageUrl,
            IsActive = !request.SaveAsDraft && isApproved && (forceIsActive ?? request.IsActive),
            IsArchived = false,
            FundingGoal = decimal.Round(request.FundingGoal, 2, MidpointRounding.AwayFromZero),
            StartDate = request.StartDate,
            EndDate = request.EndDate,
            ApprovalStatus = effectiveApprovalStatus,
            CreatorUserId = creatorUserId,
            DisplayOrder = request.DisplayOrder,
            CreatedAt = DateTime.UtcNow
        };

        _dbContext.Causes.Add(cause);
        await _dbContext.SaveChangesAsync();

        _logger.LogInformation("Đã tạo mới danh mục quyên góp: {Name} (ID: {Id}, Status: {Status})", cause.Name, cause.Id, cause.ApprovalStatus);

        var response = new CauseResponse
        {
            Id = cause.Id,
            Name = cause.Name,
            Slug = cause.Slug,
            Description = cause.Description,
            IconUrl = cause.IconUrl,
            ImageUrl = cause.ImageUrl,
            IsActive = cause.IsActive,
            IsArchived = cause.IsArchived,
            FundingGoal = cause.FundingGoal,
            StartDate = cause.StartDate,
            EndDate = cause.EndDate,
            ApprovalStatus = cause.ApprovalStatus,
            CreatorUserId = cause.CreatorUserId,
            DisplayOrder = cause.DisplayOrder,
            TotalRaised = 0,
            TotalDonationsCount = 0,
            CreatedAt = cause.CreatedAt
        };

        var msg = cause.ApprovalStatus == "PendingApproval"
            ? "Đề xuất chiến dịch đã được ghi nhận và đang chờ Admin phê duyệt trước khi công khai."
            : "Tạo danh mục quyên góp thành công.";

        return ApiResponse<CauseResponse>.Ok(response, msg);
    }

    public async Task<ApiResponse<CauseResponse>> UpdateCauseAsync(int id, UpdateCauseRequest request, bool allowPublishFromDraft = false)
    {
        if (request.FundingGoal <= 0)
        {
            return ApiResponse<CauseResponse>.Fail("Mục tiêu gây quỹ phải lớn hơn 0.");
        }

        if (request.StartDate.HasValue && request.EndDate.HasValue && request.StartDate.Value.Date > request.EndDate.Value.Date)
        {
            return ApiResponse<CauseResponse>.Fail("Ngày bắt đầu không được lớn hơn ngày kết thúc chiến dịch.");
        }

        var cause = await _dbContext.Causes.FindAsync(id);
        if (cause == null)
        {
            return ApiResponse<CauseResponse>.Fail("Không tìm thấy danh mục quyên góp.");
        }

        if (cause.IsArchived)
        {
            return ApiResponse<CauseResponse>.Fail("Chiến dịch đã được lưu trữ, không thể chỉnh sửa.");
        }

        var slug = string.IsNullOrWhiteSpace(request.Slug)
            ? GenerateSlug(request.Name)
            : request.Slug.ToLower().Trim();

        var slugExists = await _dbContext.Causes.AnyAsync(c => c.Slug == slug && c.Id != id);
        if (slugExists)
        {
            return ApiResponse<CauseResponse>.Fail("Mã định danh (Slug) này đã được sử dụng bởi danh mục khác.");
        }

        if (request.SaveAsDraft)
        {
            cause.ApprovalStatus = "Draft";
            cause.IsActive = false;
        }
        else if (allowPublishFromDraft && string.Equals(cause.ApprovalStatus, "Draft", StringComparison.OrdinalIgnoreCase))
        {
            cause.ApprovalStatus = "Approved";
            cause.IsActive = request.IsActive;
        }
        else if (request.IsActive && !string.Equals(cause.ApprovalStatus, "Approved", StringComparison.OrdinalIgnoreCase))
        {
            return ApiResponse<CauseResponse>.Fail("Không thể kích hoạt chiến dịch khi chưa được Admin phê duyệt.");
        }
        else
        {
            cause.IsActive = request.IsActive;
        }

        if (!TryValidateImageUrl(request.ImageUrl, out var normalizedImageUrl, out var imageUrlError))
        {
            return ApiResponse<CauseResponse>.Fail(imageUrlError!);
        }

        cause.Name = request.Name.Trim();
        cause.Slug = slug;
        cause.Description = request.Description?.Trim();
        cause.IconUrl = request.IconUrl?.Trim();
        cause.ImageUrl = normalizedImageUrl;
        cause.FundingGoal = decimal.Round(request.FundingGoal, 2, MidpointRounding.AwayFromZero);
        cause.StartDate = request.StartDate;
        cause.EndDate = request.EndDate;
        cause.DisplayOrder = request.DisplayOrder;
        cause.UpdatedAt = DateTime.UtcNow;

        await _dbContext.SaveChangesAsync();

        _logger.LogInformation("Đã cập nhật danh mục quyên góp: {Name} (ID: {Id})", cause.Name, cause.Id);

        var totalRaised = await _dbContext.Donations
            .Where(d => d.CauseId == id && d.Status == "Successful")
            .SumAsync(d => d.Amount);
        var donationCount = await _dbContext.Donations
            .Where(d => d.CauseId == id && d.Status == "Successful")
            .CountAsync();

        var response = new CauseResponse
        {
            Id = cause.Id,
            Name = cause.Name,
            Slug = cause.Slug,
            Description = cause.Description,
            IconUrl = cause.IconUrl,
            ImageUrl = cause.ImageUrl,
            IsActive = cause.IsActive,
            IsArchived = cause.IsArchived,
            FundingGoal = cause.FundingGoal,
            StartDate = cause.StartDate,
            EndDate = cause.EndDate,
            ApprovalStatus = cause.ApprovalStatus,
            CreatorUserId = cause.CreatorUserId,
            DisplayOrder = cause.DisplayOrder,
            TotalRaised = totalRaised,
            TotalDonationsCount = donationCount,
            CreatedAt = cause.CreatedAt,
            UpdatedAt = cause.UpdatedAt
        };

        return ApiResponse<CauseResponse>.Ok(response, "Cập nhật danh mục quyên góp thành công.");
    }

    public async Task<ApiResponse<bool>> ToggleCauseStatusAsync(int id)
    {
        var cause = await _dbContext.Causes.FindAsync(id);
        if (cause == null)
        {
            return ApiResponse<bool>.Fail("Không tìm thấy danh mục quyên góp.");
        }

        if (!cause.IsActive && !string.Equals(cause.ApprovalStatus, "Approved", StringComparison.OrdinalIgnoreCase))
        {
            return ApiResponse<bool>.Fail("Không thể kích hoạt chiến dịch khi chưa được Admin phê duyệt.");
        }

        cause.IsActive = !cause.IsActive;
        cause.UpdatedAt = DateTime.UtcNow;
        await _dbContext.SaveChangesAsync();

        _logger.LogInformation("Đã đổi trạng thái danh mục {Id} sang {Status}", id, cause.IsActive ? "Hoạt động" : "Tạm ẩn");
        return ApiResponse<bool>.Ok(cause.IsActive, $"Đã {(cause.IsActive ? "kích hoạt" : "ẩn")} danh mục thành công.");
    }

    public async Task<ApiResponse<bool>> ApproveCampaignAsync(int id)
    {
        var cause = await _dbContext.Causes.FindAsync(id);
        if (cause == null)
        {
            return ApiResponse<bool>.Fail("Không tìm thấy chiến dịch.");
        }

        if (!string.Equals(cause.ApprovalStatus, "PendingApproval", StringComparison.OrdinalIgnoreCase))
        {
            return ApiResponse<bool>.Fail("Chỉ có thể phê duyệt chiến dịch đang ở trạng thái chờ duyệt (PendingApproval).");
        }

        cause.IsActive = true;
        cause.ApprovalStatus = "Approved";
        cause.UpdatedAt = DateTime.UtcNow;
        await _dbContext.SaveChangesAsync();

        _logger.LogInformation("Admin đã phê duyệt và xuất bản chiến dịch {Id}: {Name}", cause.Id, cause.Name);
        return ApiResponse<bool>.Ok(true, $"Đã phê duyệt và xuất bản chiến dịch '{cause.Name}' thành công.");
    }

    public async Task<ApiResponse<bool>> RejectCampaignAsync(int id)
    {
        var cause = await _dbContext.Causes.FindAsync(id);
        if (cause == null)
        {
            return ApiResponse<bool>.Fail("Không tìm thấy chiến dịch.");
        }

        if (!string.Equals(cause.ApprovalStatus, "PendingApproval", StringComparison.OrdinalIgnoreCase))
        {
            return ApiResponse<bool>.Fail("Chỉ có thể từ chối chiến dịch đang ở trạng thái chờ duyệt (PendingApproval).");
        }

        cause.IsActive = false;
        cause.ApprovalStatus = "Rejected";
        cause.UpdatedAt = DateTime.UtcNow;
        await _dbContext.SaveChangesAsync();

        _logger.LogInformation("Admin đã từ chối chiến dịch {Id}: {Name}", cause.Id, cause.Name);
        return ApiResponse<bool>.Ok(true, $"Đã từ chối chiến dịch '{cause.Name}'.");
    }

    public async Task<ApiResponse<bool>> ArchiveCampaignAsync(int id)
    {
        var cause = await _dbContext.Causes.FindAsync(id);
        if (cause == null)
        {
            return ApiResponse<bool>.Fail("Không tìm thấy chiến dịch.");
        }

        if (cause.IsArchived)
        {
            return ApiResponse<bool>.Ok(true, "Chiến dịch đã ở trạng thái lưu trữ.");
        }

        cause.IsArchived = true;
        cause.IsActive = false;
        cause.UpdatedAt = DateTime.UtcNow;
        await _dbContext.SaveChangesAsync();

        _logger.LogInformation("Admin đã lưu trữ (archive) chiến dịch {Id}: {Name}", cause.Id, cause.Name);
        return ApiResponse<bool>.Ok(true, $"Đã lưu trữ chiến dịch '{cause.Name}' an toàn (giữ nguyên lịch sử quyên góp).");
    }

    public async Task<ApiResponse<bool>> SubmitForApprovalAsync(int id, Guid creatorUserId)
    {
        var cause = await _dbContext.Causes.FindAsync(id);
        if (cause == null)
        {
            return ApiResponse<bool>.Fail("Không tìm thấy chiến dịch.");
        }

        if (cause.CreatorUserId != creatorUserId)
        {
            return ApiResponse<bool>.Fail("Bạn không có quyền gửi duyệt chiến dịch này.");
        }

        if (cause.IsArchived)
        {
            return ApiResponse<bool>.Fail("Chiến dịch đã được lưu trữ, không thể gửi duyệt.");
        }

        if (!string.Equals(cause.ApprovalStatus, "Draft", StringComparison.OrdinalIgnoreCase))
        {
            return ApiResponse<bool>.Fail("Chỉ có thể gửi duyệt chiến dịch đang ở trạng thái Bản nháp (Draft).");
        }

        cause.ApprovalStatus = "PendingApproval";
        cause.IsActive = false;
        cause.UpdatedAt = DateTime.UtcNow;
        await _dbContext.SaveChangesAsync();

        return ApiResponse<bool>.Ok(true, "Đã gửi chiến dịch chờ Admin phê duyệt.");
    }

    private static string GenerateSlug(string phrase)
    {
        var str = phrase.ToLower().Trim();
        str = Regex.Replace(str, @"[àáạảãâầấậẩẫăằắặẳẵ]", "a");
        str = Regex.Replace(str, @"[èéẹẻẽêềếệểễ]", "e");
        str = Regex.Replace(str, @"[ìíịỉĩ]", "i");
        str = Regex.Replace(str, @"[òóọỏõôồốộổỗơờớợởỡ]", "o");
        str = Regex.Replace(str, @"[ùúụủũưừứựửữ]", "u");
        str = Regex.Replace(str, @"[ỳýỵỷỹ]", "y");
        str = Regex.Replace(str, @"[đ]", "d");
        str = Regex.Replace(str, @"[^a-z0-9\s-]", "");
        str = Regex.Replace(str, @"\s+", " ").Trim();
        str = Regex.Replace(str, @"\s", "-");
        return str;
    }

    private static bool TryValidateImageUrl(string? imageUrl, out string? normalizedUrl, out string? errorMessage)
    {
        if (string.IsNullOrWhiteSpace(imageUrl))
        {
            normalizedUrl = null;
            errorMessage = null;
            return true;
        }

        var trimmed = imageUrl.Trim();
        if (trimmed.Length > 500)
        {
            normalizedUrl = null;
            errorMessage = "URL ảnh bìa không được vượt quá 500 ký tự.";
            return false;
        }

        if (!Uri.TryCreate(trimmed, UriKind.Absolute, out var uri) ||
            (uri.Scheme != Uri.UriSchemeHttp && uri.Scheme != Uri.UriSchemeHttps))
        {
            normalizedUrl = null;
            errorMessage = "URL ảnh bìa phải là đường dẫn tuyệt đối hợp lệ bắt đầu bằng http:// hoặc https://.";
            return false;
        }

        normalizedUrl = trimmed;
        errorMessage = null;
        return true;
    }
}
