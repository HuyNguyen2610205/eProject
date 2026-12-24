using Donation.Api.Data;
using Donation.Api.Data.Entities;
using Donation.Api.DTOs.Requests;
using Donation.Api.DTOs.Responses;
using Donation.Api.Services.Interfaces;
using Microsoft.Data.SqlClient;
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

    public async Task<CampaignListResponse> GetAllCausesAsync(bool includeInactive = false)
    {
        var query = _dbContext.Causes.AsNoTracking();
        if (!includeInactive)
        {
            query = query.Where(c => c.ApprovalStatus == "Approved" && (c.IsVisible ?? (c.IsActive && !c.IsArchived)));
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
                Category = c.Category,
                ShortDescription = c.ShortDescription,
                MetaTitle = c.MetaTitle,
                NotifyEmail = c.NotifyEmail,
                NotifyFacebook = c.NotifyFacebook,

                IconUrl = c.IconUrl,
                ImageUrl = c.ImageUrl,
                IsActive = c.IsActive,
                IsArchived = c.IsArchived,
                Status = c.LifecycleStatus ?? (c.IsArchived ? "ARCHIVED" : c.ApprovalStatus != "Approved" ? "DRAFT" : c.IsActive ? "ACTIVE" : "PAUSED"),
                IsVisible = c.IsVisible ?? (c.IsActive && !c.IsArchived && c.ApprovalStatus == "Approved"),
                FundingGoal = c.FundingGoal,
                StartDate = c.StartDate,
                EndDate = c.EndDate,
                ApprovalStatus = c.ApprovalStatus ?? "Approved",
                CreatorUserId = c.CreatorUserId,
                DisplayOrder = c.DisplayOrder,
                TotalRaised = c.Donations.Where(d => (d.Status == "Successful" || d.Status == "Completed")).Sum(d => d.Amount),
                TotalDonationsCount = c.Donations.Count(d => (d.Status == "Successful" || d.Status == "Completed")),
                DistinctDonors = c.Donations.Where(d => (d.Status == "Successful" || d.Status == "Completed"))
                    .Select(d => d.UserId.HasValue ? d.UserId.Value.ToString() : d.DonorEmail.Trim().ToLower()).Distinct().Count(),
                CreatedAt = DateTime.SpecifyKind(c.CreatedAt, DateTimeKind.Utc),
                UpdatedAt = c.UpdatedAt
            })
            .ToListAsync();

        // A supporter may give to several campaigns. Count across the same visible set.
        var distinctDonors = await query.SelectMany(c => c.Donations)
            .Where(d => (d.Status == "Successful" || d.Status == "Completed"))
            .Select(d => d.UserId.HasValue ? d.UserId.Value.ToString() : d.DonorEmail.Trim().ToLower())
            .Distinct().CountAsync();

        return new CampaignListResponse { Success = true, Message = "Thành công", Data = causes, DistinctDonors = distinctDonors };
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
                Category = c.Category,
                ShortDescription = c.ShortDescription,
                MetaTitle = c.MetaTitle,
                NotifyEmail = c.NotifyEmail,
                NotifyFacebook = c.NotifyFacebook,

                IconUrl = c.IconUrl,
                ImageUrl = c.ImageUrl,
                IsActive = c.IsActive,
                IsArchived = c.IsArchived,
                Status = c.LifecycleStatus ?? (c.IsArchived ? "ARCHIVED" : c.ApprovalStatus != "Approved" ? "DRAFT" : c.IsActive ? "ACTIVE" : "PAUSED"),
                IsVisible = c.IsVisible ?? (c.IsActive && !c.IsArchived && c.ApprovalStatus == "Approved"),
                FundingGoal = c.FundingGoal,
                StartDate = c.StartDate,
                EndDate = c.EndDate,
                ApprovalStatus = c.ApprovalStatus ?? "PendingApproval",
                CreatorUserId = c.CreatorUserId,
                DisplayOrder = c.DisplayOrder,
                TotalRaised = c.Donations.Where(d => (d.Status == "Successful" || d.Status == "Completed")).Sum(d => d.Amount),
                TotalDonationsCount = c.Donations.Count(d => (d.Status == "Successful" || d.Status == "Completed")),
                DistinctDonors = c.Donations.Where(d => (d.Status == "Successful" || d.Status == "Completed"))
                    .Select(d => d.UserId.HasValue ? d.UserId.Value.ToString() : d.DonorEmail.Trim().ToLower()).Distinct().Count(),
                CreatedAt = DateTime.SpecifyKind(c.CreatedAt, DateTimeKind.Utc),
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
            query = query.Where(c => c.ApprovalStatus == "Approved" && (c.IsVisible ?? (c.IsActive && !c.IsArchived)));
        }

        var cause = await query
            .Select(c => new CauseResponse
            {
                Id = c.Id,
                Name = c.Name,
                Slug = c.Slug,
                Description = c.Description,
                Category = c.Category,
                ShortDescription = c.ShortDescription,
                MetaTitle = c.MetaTitle,
                NotifyEmail = c.NotifyEmail,
                NotifyFacebook = c.NotifyFacebook,

                IconUrl = c.IconUrl,
                ImageUrl = c.ImageUrl,
                IsActive = c.IsActive,
                IsArchived = c.IsArchived,
                Status = c.LifecycleStatus ?? (c.IsArchived ? "ARCHIVED" : c.ApprovalStatus != "Approved" ? "DRAFT" : c.IsActive ? "ACTIVE" : "PAUSED"),
                IsVisible = c.IsVisible ?? (c.IsActive && !c.IsArchived && c.ApprovalStatus == "Approved"),
                FundingGoal = c.FundingGoal,
                StartDate = c.StartDate,
                EndDate = c.EndDate,
                ApprovalStatus = c.ApprovalStatus ?? "Approved",
                CreatorUserId = c.CreatorUserId,
                DisplayOrder = c.DisplayOrder,
                TotalRaised = c.Donations.Where(d => (d.Status == "Successful" || d.Status == "Completed")).Sum(d => d.Amount),
                TotalDonationsCount = c.Donations.Count(d => (d.Status == "Successful" || d.Status == "Completed")),
                DistinctDonors = c.Donations.Where(d => (d.Status == "Successful" || d.Status == "Completed"))
                    .Select(d => d.UserId.HasValue ? d.UserId.Value.ToString() : d.DonorEmail.Trim().ToLower()).Distinct().Count(),
                CreatedAt = DateTime.SpecifyKind(c.CreatedAt, DateTimeKind.Utc),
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

        const string duplicateSlug = "Mã định danh (Slug) của danh mục đã tồn tại.";
        var exists = await _dbContext.Causes.AnyAsync(c => c.Slug == slug);
        if (exists)
        {
            return ApiResponse<CauseResponse>.Fail(duplicateSlug);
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
            Category = request.Category?.Trim(),
            ShortDescription = request.ShortDescription?.Trim(),
            MetaTitle = request.MetaTitle?.Trim(),
            NotifyEmail = request.NotifyEmail,
            NotifyFacebook = request.NotifyFacebook,

            IconUrl = request.IconUrl?.Trim(),
            ImageUrl = normalizedImageUrl,
            FundingGoal = decimal.Round(request.FundingGoal, 2, MidpointRounding.AwayFromZero),
            StartDate = request.StartDate,
            EndDate = request.EndDate,
            ApprovalStatus = effectiveApprovalStatus,
            CreatorUserId = creatorUserId,
            DisplayOrder = request.DisplayOrder,
            CreatedAt = DateTime.UtcNow
        };

        var status = !request.SaveAsDraft && isApproved && (forceIsActive ?? request.IsActive)
            ? CampaignLifecycle.Active : CampaignLifecycle.Draft;
        CampaignLifecycle.Set(cause, status);
        await using var transaction = _dbContext.Database.IsRelational()
            ? await _dbContext.Database.BeginTransactionAsync() : null;
        _dbContext.Causes.Add(cause);
        try
        {
            await _dbContext.SaveChangesAsync();
        }
        catch (DbUpdateException ex) when (ex.InnerException is SqlException { Number: 2601 or 2627 } sql &&
            sql.Message.Contains("IX_Causes_Slug", StringComparison.OrdinalIgnoreCase))
        {
            // A concurrent insert can win after the slug check. Disposal rolls back this transaction.
            _dbContext.Entry(cause).State = EntityState.Detached;
            return ApiResponse<CauseResponse>.Fail(duplicateSlug);
        }
        RecordStatus(cause, null, status, "create", creatorUserId);
        await _dbContext.SaveChangesAsync();
        if (transaction != null) await transaction.CommitAsync();

        _logger.LogInformation("Đã tạo mới danh mục quyên góp: {Name} (ID: {Id}, Status: {Status})", cause.Name, cause.Id, cause.ApprovalStatus);

        var response = new CauseResponse
        {
            Id = cause.Id,
            Name = cause.Name,
            Slug = cause.Slug,
            Description = cause.Description,
                Category = cause.Category,
                ShortDescription = cause.ShortDescription,
                MetaTitle = cause.MetaTitle,
                NotifyEmail = cause.NotifyEmail,
                NotifyFacebook = cause.NotifyFacebook,

            IconUrl = cause.IconUrl,
            ImageUrl = cause.ImageUrl,
            IsActive = cause.IsActive,
            IsArchived = cause.IsArchived,
            Status = CampaignLifecycle.Current(cause),
            IsVisible = CampaignLifecycle.Visible(cause),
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

    public async Task<ApiResponse<CauseResponse>> UpdateCauseAsync(int id, UpdateCauseRequest request, bool allowPublishFromDraft = false, Guid? actorUserId = null)
    {
        if (request.FundingGoal <= 0)
        {
            return ApiResponse<CauseResponse>.Fail("Mục tiêu gây quỹ phải lớn hơn 0.");
        }

        if (request.StartDate.HasValue && request.EndDate.HasValue && request.StartDate.Value.Date > request.EndDate.Value.Date)
        {
            return ApiResponse<CauseResponse>.Fail("Ngày bắt đầu không được lớn hơn ngày kết thúc chiến dịch.");
        }

        await using var transaction = await CampaignTransaction.BeginAsync(_dbContext, id, exclusive: true);
        var cause = await _dbContext.Causes.FindAsync(id);
        if (cause == null)
        {
            return ApiResponse<CauseResponse>.Fail("Không tìm thấy danh mục quyên góp.");
        }

        if (CampaignLifecycle.Current(cause) is CampaignLifecycle.Completed or CampaignLifecycle.Archived)
        {
            return ApiResponse<CauseResponse>.Fail("Chỉ có thể xem chiến dịch đã kết thúc hoặc lưu trữ.");
        }

        var slug = string.IsNullOrWhiteSpace(request.Slug)
            ? GenerateSlug(request.Name)
            : request.Slug.ToLower().Trim();

        var slugExists = await _dbContext.Causes.AnyAsync(c => c.Slug == slug && c.Id != id);
        if (slugExists)
        {
            return ApiResponse<CauseResponse>.Fail("Mã định danh (Slug) này đã được sử dụng bởi danh mục khác.");
        }

        var previousStatus = CampaignLifecycle.Current(cause);
        if (request.SaveAsDraft && previousStatus != CampaignLifecycle.Draft)
            return ApiResponse<CauseResponse>.Fail("Không thể đưa chiến dịch đã công bố về bản nháp.");
        if (request.IsActive == true && previousStatus == CampaignLifecycle.Draft && !CanPublish(cause))
            return ApiResponse<CauseResponse>.Fail("Chiến dịch chưa được phê duyệt.");

        if (!TryValidateImageUrl(request.ImageUrl, out var normalizedImageUrl, out var imageUrlError))
        {
            return ApiResponse<CauseResponse>.Fail(imageUrlError!);
        }

        if (!request.SaveAsDraft && request.IsActive == true && allowPublishFromDraft &&
            previousStatus == CampaignLifecycle.Draft && CanPublish(cause))
        {
            cause.ApprovalStatus = "Approved";
            CampaignLifecycle.Set(cause, CampaignLifecycle.Active);
            RecordStatus(cause, previousStatus, CampaignLifecycle.Active, "publish", actorUserId);
        }
        cause.Name = request.Name.Trim();
        cause.Slug = slug;
        cause.Description = request.Description?.Trim();
        cause.Category = request.Category?.Trim() ?? cause.Category;
        cause.ShortDescription = request.ShortDescription?.Trim() ?? cause.ShortDescription;
        cause.MetaTitle = request.MetaTitle?.Trim() ?? cause.MetaTitle;
        cause.NotifyEmail = request.NotifyEmail ?? cause.NotifyEmail;
        cause.NotifyFacebook = request.NotifyFacebook ?? cause.NotifyFacebook;

        cause.IconUrl = request.IconUrl?.Trim();
        cause.ImageUrl = normalizedImageUrl;
        cause.FundingGoal = decimal.Round(request.FundingGoal, 2, MidpointRounding.AwayFromZero);
        cause.StartDate = request.StartDate;
        cause.EndDate = request.EndDate;
        cause.DisplayOrder = request.DisplayOrder;
        cause.UpdatedAt = DateTime.UtcNow;

        await _dbContext.SaveChangesAsync();

        if (transaction != null) await transaction.CommitAsync();

        _logger.LogInformation("Đã cập nhật danh mục quyên góp: {Name} (ID: {Id})", cause.Name, cause.Id);

        var gifts = _dbContext.Donations.Where(d => d.CauseId == id && (d.Status == "Successful" || d.Status == "Completed"));
        var totalRaised = await gifts.SumAsync(d => d.Amount);
        var donationCount = await gifts.CountAsync();
        var distinctDonors = await gifts.Select(d => d.UserId.HasValue ? d.UserId.Value.ToString() : d.DonorEmail.Trim().ToLower())
            .Distinct().CountAsync();

        var response = new CauseResponse
        {
            Id = cause.Id,
            Name = cause.Name,
            Slug = cause.Slug,
            Description = cause.Description,
                Category = cause.Category,
                ShortDescription = cause.ShortDescription,
                MetaTitle = cause.MetaTitle,
                NotifyEmail = cause.NotifyEmail,
                NotifyFacebook = cause.NotifyFacebook,

            IconUrl = cause.IconUrl,
            ImageUrl = cause.ImageUrl,
            IsActive = cause.IsActive,
            IsArchived = cause.IsArchived,
            Status = CampaignLifecycle.Current(cause),
            IsVisible = CampaignLifecycle.Visible(cause),
            FundingGoal = cause.FundingGoal,
            StartDate = cause.StartDate,
            EndDate = cause.EndDate,
            ApprovalStatus = cause.ApprovalStatus,
            CreatorUserId = cause.CreatorUserId,
            DisplayOrder = cause.DisplayOrder,
            TotalRaised = totalRaised,
            TotalDonationsCount = donationCount,
            DistinctDonors = distinctDonors,
            CreatedAt = cause.CreatedAt,
            UpdatedAt = cause.UpdatedAt
        };

        return ApiResponse<CauseResponse>.Ok(response, "Cập nhật danh mục quyên góp thành công.");
    }

    public Task<ApiResponse<bool>> ToggleCauseStatusAsync(int id, Guid? actorUserId = null) =>
        ChangeStatusAsync(id, "toggle", actorUserId);
    public Task<ApiResponse<bool>> ApproveCampaignAsync(int id, Guid? actorUserId = null) =>
        ChangeStatusAsync(id, "approve", actorUserId);
    public Task<ApiResponse<bool>> RejectCampaignAsync(int id, Guid? actorUserId = null) =>
        ChangeStatusAsync(id, "reject", actorUserId);
    public Task<ApiResponse<bool>> ArchiveCampaignAsync(int id, Guid? actorUserId = null) =>
        ChangeStatusAsync(id, "archive", actorUserId);
    public Task<ApiResponse<bool>> SubmitForApprovalAsync(int id, Guid creatorUserId) =>
        ChangeStatusAsync(id, "submit", creatorUserId);

    public async Task<ApiResponse<bool>> ChangeStatusAsync(int id, string action, Guid? actorUserId, string? expectedStatus = null)
    {
        await using var transaction = await CampaignTransaction.BeginAsync(_dbContext, id, exclusive: true);
        var cause = await _dbContext.Causes.FindAsync(id);
        if (cause == null)
            return ApiResponse<bool>.Fail("Không tìm thấy chiến dịch.");

        var previous = CampaignLifecycle.Current(cause);
        if (expectedStatus != null && previous != expectedStatus)
            return ApiResponse<bool>.Fail("Trạng thái đã thay đổi. Vui lòng tải lại danh sách.");
        var legacyToggle = action == "toggle";
        if (legacyToggle)
            action = previous == CampaignLifecycle.Active ? "pause" : "resume";
        if (action == "archive" && previous == CampaignLifecycle.Archived)
            return ApiResponse<bool>.Ok(true, "Chiến dịch đã được lưu trữ.");

        var next = action switch
        {
            "publish" when previous == CampaignLifecycle.Draft && CanPublish(cause) => CampaignLifecycle.Active,
            "approve" when previous == CampaignLifecycle.Draft && cause.ApprovalStatus == "PendingApproval" => CampaignLifecycle.Active,
            "reject" when previous == CampaignLifecycle.Draft && cause.ApprovalStatus == "PendingApproval" => CampaignLifecycle.Draft,
            "submit" when previous == CampaignLifecycle.Draft && cause.ApprovalStatus == "Draft" &&
                actorUserId.HasValue && cause.CreatorUserId == actorUserId => CampaignLifecycle.Draft,
            "pause" when previous == CampaignLifecycle.Active => CampaignLifecycle.Paused,
            "resume" when previous == CampaignLifecycle.Paused && cause.ApprovalStatus == "Approved" => CampaignLifecycle.Active,
            "complete" when previous is CampaignLifecycle.Active or CampaignLifecycle.Paused => CampaignLifecycle.Completed,
            "archive" when previous == CampaignLifecycle.Completed => CampaignLifecycle.Archived,
            "restore" when previous == CampaignLifecycle.Archived => await GetRestoreStatusAsync(id),
            "delete" when previous == CampaignLifecycle.Draft && cause.ApprovalStatus != "PendingApproval" => null,
            _ => ""
        };
        if (next == "")
            return ApiResponse<bool>.Fail("Thao tác không hợp lệ đối với trạng thái hiện tại của chiến dịch.");

        if (action == "delete")
        {
            if (await _dbContext.Donations.AnyAsync(d => d.CauseId == id))
                return ApiResponse<bool>.Fail("Không thể xóa chiến dịch đã phát sinh giao dịch quyên góp.");
            _dbContext.Causes.Remove(cause);
        }
        else
        {
            cause.ApprovalStatus = action switch
            {
                "publish" or "approve" => "Approved",
                "reject" => "Rejected",
                "submit" => "PendingApproval",
                _ => cause.ApprovalStatus
            };
            CampaignLifecycle.Set(cause, next!);
            if (legacyToggle && next == CampaignLifecycle.Paused) cause.IsVisible = false;
            cause.UpdatedAt = DateTime.UtcNow;
        }
        RecordStatus(cause, previous, next, action, actorUserId);
        await _dbContext.SaveChangesAsync();
        if (transaction != null) await transaction.CommitAsync();
        return ApiResponse<bool>.Ok(true, action == "delete" ? "Đã xóa bản nháp." : "Đã cập nhật trạng thái chiến dịch.");
    }

    public async Task<List<CampaignStatusHistory>> GetStatusHistoryAsync(int id) =>
        await _dbContext.CampaignStatusHistory.AsNoTracking().Where(h => h.CampaignId == id)
            .OrderByDescending(h => h.Id).ToListAsync();

    private async Task<string> GetRestoreStatusAsync(int id)
    {
        var previous = await _dbContext.CampaignStatusHistory
            .Where(h => h.CampaignId == id && h.Action == "archive").OrderByDescending(h => h.Id)
            .Select(h => h.PreviousStatus).FirstOrDefaultAsync();
        return previous == CampaignLifecycle.Completed ? CampaignLifecycle.Completed : CampaignLifecycle.Draft;
    }

    private static bool CanPublish(Cause cause) => cause.ApprovalStatus is "Approved" or "Draft";

    private void RecordStatus(Cause cause, string? previous, string? next, string action, Guid? actorUserId) =>
        _dbContext.CampaignStatusHistory.Add(new CampaignStatusHistory
        {
            CampaignId = cause.Id, CampaignName = cause.Name, PreviousStatus = previous,
            NewStatus = next, Action = action, ActorUserId = actorUserId, ChangedAt = DateTime.UtcNow
        });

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
