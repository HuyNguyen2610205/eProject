using Content.Api.Data;
using Content.Api.Data.Entities;
using Content.Api.DTOs;
using Content.Api.Services.Interfaces;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;

namespace Content.Api.Services.Implementations;

public class ProgrammeService : IProgrammeService
{
    private const string ProgrammesCacheKey = "programmes:list:default";
    private static readonly TimeSpan CacheDuration = TimeSpan.FromMinutes(3);

    private readonly ContentDbContext _dbContext;
    private readonly ILogger<ProgrammeService> _logger;
    private readonly IMemoryCache _cache;
    private readonly INotificationClient? _notificationClient;

    public ProgrammeService(
        ContentDbContext dbContext,
        ILogger<ProgrammeService> logger,
        IMemoryCache cache,
        INotificationClient? notificationClient = null)
    {
        _dbContext = dbContext;
        _logger = logger;
        _cache = cache;
        _notificationClient = notificationClient;
    }

    public async Task<ApiResponse<List<ProgrammeResponse>>> GetAllProgrammesAsync(
        string? status = null,
        string? category = null,
        int? ngoId = null,
        bool? isFeatured = null,
        bool includeHidden = false)
    {
        // Chỉ cache truy vấn mặc định public (không filter)
        var useCache = !includeHidden
            && string.IsNullOrWhiteSpace(status)
            && string.IsNullOrWhiteSpace(category)
            && !ngoId.HasValue
            && !isFeatured.HasValue;

        if (useCache && _cache.TryGetValue(ProgrammesCacheKey, out List<ProgrammeResponse>? cached) && cached is not null)
        {
            return ApiResponse<List<ProgrammeResponse>>.Ok(cached);
        }

        var query = _dbContext.Programmes
            .AsNoTracking()
            .AsQueryable();

        if (!includeHidden)
        {
            query = query.Where(p => p.Ngo != null && p.Ngo.IsActive && p.Status != "Archived");
        }

        if (!string.IsNullOrWhiteSpace(status))
        {
            if (!ProgrammeStatuses.TryNormalize(status, out var filter))
                return ApiResponse<List<ProgrammeResponse>>.Ok([]);
            query = filter == "Ongoing"
                ? query.Where(p => p.Status == "Active" || p.Status == "Ongoing")
                : query.Where(p => p.Status == filter);
        }

        if (!string.IsNullOrWhiteSpace(category))
        {
            query = query.Where(p => p.Category == category.Trim());
        }

        if (ngoId.HasValue && ngoId.Value > 0)
        {
            query = query.Where(p => p.NgoId == ngoId.Value);
        }

        if (isFeatured.HasValue)
        {
            query = query.Where(p => p.IsFeatured == isFeatured.Value);
        }

        var programmes = await query
            .OrderByDescending(p => p.StartDate)
            .ThenBy(p => p.Id)
            .Select(p => new ProgrammeResponse
            {
                Id = p.Id,
                NgoId = p.NgoId,
                NgoName = p.Ngo != null ? p.Ngo.Name : string.Empty,
                NgoLogoUrl = p.Ngo != null ? p.Ngo.LogoUrl : null,
                Title = p.Title,
                Description = p.Description,
                Category = p.Category,
                Location = p.Location,
                StartDate = p.StartDate,
                EndDate = p.EndDate,
                ImageUrl = p.ImageUrl,
                Status = p.Status == "Active" ? "Ongoing" : p.Status,
                IsFeatured = p.IsFeatured,
                RegistrationsCount = p.Registrations.Count,
                CreatedAt = p.CreatedAt,
                UpdatedAt = p.UpdatedAt
            })
            .ToListAsync();

        if (useCache)
        {
            _cache.Set(ProgrammesCacheKey, programmes, CacheDuration);
        }

        return ApiResponse<List<ProgrammeResponse>>.Ok(programmes);
    }

    public async Task<ApiResponse<ProgrammeResponse>> GetProgrammeByIdAsync(int id, bool includeHidden = false)
    {
        var query = _dbContext.Programmes
            .AsNoTracking()
            .Where(p => p.Id == id);

        if (!includeHidden)
        {
            query = query.Where(p => p.Ngo != null && p.Ngo.IsActive && p.Status != "Archived");
        }

        var programme = await query
            .Select(p => new ProgrammeResponse
            {
                Id = p.Id,
                NgoId = p.NgoId,
                NgoName = p.Ngo != null ? p.Ngo.Name : string.Empty,
                NgoLogoUrl = p.Ngo != null ? p.Ngo.LogoUrl : null,
                Title = p.Title,
                Description = p.Description,
                Category = p.Category,
                Location = p.Location,
                StartDate = p.StartDate,
                EndDate = p.EndDate,
                ImageUrl = p.ImageUrl,
                Status = p.Status == "Active" ? "Ongoing" : p.Status,
                IsFeatured = p.IsFeatured,
                RegistrationsCount = p.Registrations.Count,
                CreatedAt = p.CreatedAt,
                UpdatedAt = p.UpdatedAt
            })
            .FirstOrDefaultAsync();

        if (programme == null)
        {
            return ApiResponse<ProgrammeResponse>.Fail("Không tìm thấy chương trình.");
        }

        return ApiResponse<ProgrammeResponse>.Ok(programme);
    }

    public async Task<ApiResponse<ProgrammeResponse>> CreateProgrammeAsync(CreateProgrammeRequest request)
    {
        if (ProgrammeDates.Validate(request.StartDate, request.EndDate)?.ErrorMessage is string dateError)
            return ApiResponse<ProgrammeResponse>.Fail(dateError);

        if (!ProgrammeStatuses.TryNormalize(request.Status, out var normalizedStatus))
        {
            return ApiResponse<ProgrammeResponse>.Fail("Trạng thái chương trình không hợp lệ.");
        }

        var ngoExists = await _dbContext.Ngos.AnyAsync(n => n.Id == request.NgoId && n.IsActive);
        if (!ngoExists)
        {
            return ApiResponse<ProgrammeResponse>.Fail("Tổ chức NGO chủ trì không tồn tại hoặc đã bị ẩn.");
        }

        var programme = new Programme
        {
            NgoId = request.NgoId,
            Title = request.Title.Trim(),
            Description = request.Description?.Trim(),
            Category = request.Category?.Trim(),
            Location = request.Location?.Trim(),
            StartDate = request.StartDate,
            EndDate = request.EndDate,
            ImageUrl = request.ImageUrl?.Trim(),
            Status = normalizedStatus,
            IsFeatured = request.IsFeatured,
            CreatedAt = DateTime.UtcNow
        };

        _dbContext.Programmes.Add(programme);
        await _dbContext.SaveChangesAsync();

        _logger.LogInformation("Đã tạo chương trình mới: {Title} (ID: {Id})", programme.Title, programme.Id);
        _cache.Remove(ProgrammesCacheKey);
        return await GetProgrammeByIdAsync(programme.Id, includeHidden: true);
    }

    public async Task<ApiResponse<ProgrammeResponse>> UpdateProgrammeAsync(int id, UpdateProgrammeRequest request)
    {
        if (ProgrammeDates.Validate(request.StartDate, request.EndDate)?.ErrorMessage is string dateError)
            return ApiResponse<ProgrammeResponse>.Fail(dateError);

        if (!ProgrammeStatuses.TryNormalize(request.Status, out var normalizedStatus))
        {
            return ApiResponse<ProgrammeResponse>.Fail("Trạng thái chương trình không hợp lệ.");
        }

        var programme = await _dbContext.Programmes.FindAsync(id);
        if (programme == null)
        {
            return ApiResponse<ProgrammeResponse>.Fail("Không tìm thấy chương trình.");
        }

        var ngoExists = await _dbContext.Ngos.AnyAsync(n => n.Id == request.NgoId && n.IsActive);
        if (!ngoExists)
        {
            return ApiResponse<ProgrammeResponse>.Fail("Tổ chức NGO chủ trì không tồn tại hoặc đã bị ẩn.");
        }

        programme.NgoId = request.NgoId;
        programme.Title = request.Title.Trim();
        programme.Description = request.Description?.Trim();
        programme.Category = request.Category?.Trim();
        programme.Location = request.Location?.Trim();
        programme.StartDate = request.StartDate;
        programme.EndDate = request.EndDate;
        programme.ImageUrl = request.ImageUrl?.Trim();
        programme.Status = normalizedStatus;
        programme.IsFeatured = request.IsFeatured;
        programme.UpdatedAt = DateTime.UtcNow;

        await _dbContext.SaveChangesAsync();

        _logger.LogInformation("Đã cập nhật chương trình: {Title} (ID: {Id})", programme.Title, programme.Id);
        _cache.Remove(ProgrammesCacheKey);
        return await GetProgrammeByIdAsync(programme.Id, includeHidden: true);
    }

    public async Task<ApiResponse<bool>> DeleteProgrammeAsync(int id)
    {
        var programme = await _dbContext.Programmes
            .Include(p => p.Registrations)
            .Include(p => p.Galleries)
            .FirstOrDefaultAsync(p => p.Id == id);
        if (programme == null)
        {
            return ApiResponse<bool>.Fail("Không tìm thấy chương trình.");
        }

        if (programme.Registrations.Any() || programme.Galleries.Any())
        {
            programme.Status = "Archived";
            programme.UpdatedAt = DateTime.UtcNow;
            await _dbContext.SaveChangesAsync();
            _cache.Remove(ProgrammesCacheKey);

            _logger.LogInformation("Chương trình {Id} có dữ liệu liên quan, đã chuyển sang Archived để bảo toàn lịch sử.", id);
            return ApiResponse<bool>.Ok(true, "Chương trình đã có dữ liệu đăng ký hoặc thư viện ảnh nên đã được lưu trữ (Archived) thay vì xóa vật lý.");
        }

        _dbContext.Programmes.Remove(programme);
        await _dbContext.SaveChangesAsync();

        _logger.LogInformation("Đã xóa chương trình: {Title} (ID: {Id})", programme.Title, programme.Id);
        _cache.Remove(ProgrammesCacheKey);
        return ApiResponse<bool>.Ok(true, "Xóa chương trình thành công.");
    }

    private static string? RegistrationBlockReason(Programme? programme)
    {
        if (programme == null || programme.Ngo == null || !programme.Ngo.IsActive)
        {
            return "Chương trình không tồn tại hoặc tổ chức chủ trì đã tạm ngừng hoạt động.";
        }

        if (!ProgrammeStatuses.TryNormalize(programme.Status, out var status) || status is not ("Upcoming" or "Ongoing"))
        {
            return "Chương trình này đã kết thúc, bị hủy hoặc đã lưu trữ, không còn nhận đăng ký.";
        }

        var todayUtc = DateOnly.FromDateTime(DateTime.UtcNow);
        if (todayUtc > programme.EndDate)
        {
            return "Chương trình đã hết hạn đăng ký.";
        }

        return null;
    }

    public async Task<ApiResponse<ProgrammeRegistrationResponse>> RegisterProgrammeAsync(
        int programmeId,
        RegisterProgrammeRequest request,
        Guid userId,
        string userEmail)
    {
        if (userId == Guid.Empty || string.IsNullOrWhiteSpace(userEmail))
        {
            return ApiResponse<ProgrammeRegistrationResponse>.Fail("Vui lòng đăng nhập bằng tài khoản đã xác thực email.");
        }

        await using var transaction = _dbContext.Database.IsRelational()
            ? await _dbContext.Database.BeginTransactionAsync(System.Data.IsolationLevel.RepeatableRead) : null;
        var programme = await _dbContext.Programmes.AsNoTracking()
            .Include(p => p.Ngo)
            .FirstOrDefaultAsync(p => p.Id == programmeId);
        if (RegistrationBlockReason(programme) is { } reason)
            return ApiResponse<ProgrammeRegistrationResponse>.Fail(reason);

        var cleanEmail = userEmail.Trim().ToLowerInvariant();
        // Chống đăng ký trùng lặp theo (ProgrammeId, UserId)
        var alreadyRegisteredUser = await _dbContext.ProgrammeRegistrations
            .AnyAsync(r => r.ProgrammeId == programmeId && r.UserId == userId);

        if (alreadyRegisteredUser)
        {
            return ApiResponse<ProgrammeRegistrationResponse>.Fail("Bạn đã đăng ký tham gia chương trình này trước đó.");
        }

        var registration = new ProgrammeRegistration
        {
            ProgrammeId = programmeId,
            UserId = userId,
            FullName = request.FullName.Trim(),
            Email = cleanEmail,
            Phone = string.IsNullOrWhiteSpace(request.Phone) ? null : request.Phone.Trim(),
            Motivation = request.Motivation?.Trim(),
            Status = "Pending",
            RegisteredAt = DateTime.UtcNow
        };

        _dbContext.ProgrammeRegistrations.Add(registration);
        try
        {
            await _dbContext.SaveChangesAsync();
            if (transaction != null) await transaction.CommitAsync();
        }
        catch (DbUpdateException ex) when (IsUniqueConstraintViolation(ex))
        {
            _dbContext.ChangeTracker.Clear();
            return ApiResponse<ProgrammeRegistrationResponse>.Fail("Bạn đã đăng ký tham gia chương trình này trước đó.");
        }

        _cache.Remove(ProgrammesCacheKey);
        _logger.LogInformation("Đăng ký chương trình thành công: UserId {UserId} cho Programme ID: {ProgrammeId}", userId, programmeId);

        return ApiResponse<ProgrammeRegistrationResponse>.Ok(
            MapRegistration(registration, programme!.Title),
            "Đăng ký tham gia chương trình thành công! Đơn của bạn đang chờ Quản trị viên xét duyệt.");
    }

    public async Task<ApiResponse<ProgrammeRegistrationResponse>> ReviewRegistrationAsync(
        int registrationId,
        bool approved,
        Guid adminUserId,
        string? rejectionReason = null)
    {
        var registration = await _dbContext.ProgrammeRegistrations
            .Include(r => r.Programme)
            .FirstOrDefaultAsync(r => r.Id == registrationId);

        if (registration == null)
        {
            return ApiResponse<ProgrammeRegistrationResponse>.Fail("Không tìm thấy đơn đăng ký tình nguyện.");
        }

        if (!string.Equals(registration.Status, "Pending", StringComparison.OrdinalIgnoreCase))
        {
            return ApiResponse<ProgrammeRegistrationResponse>.Fail("Đơn đăng ký này đã được xử lý trước đó.");
        }

        // Hold parent read locks until approval commits. Declining remains possible after closure.
        await using var transaction = approved && _dbContext.Database.IsRelational()
            ? await _dbContext.Database.BeginTransactionAsync(System.Data.IsolationLevel.RepeatableRead) : null;
        if (approved)
        {
            var programme = await _dbContext.Programmes.AsNoTracking().Include(p => p.Ngo)
                .SingleOrDefaultAsync(p => p.Id == registration.ProgrammeId);
            if (RegistrationBlockReason(programme) is { } reason)
                return ApiResponse<ProgrammeRegistrationResponse>.Fail(reason);
        }
        var nextStatus = approved ? "Approved" : "Rejected";
        var cleanReason = approved || string.IsNullOrWhiteSpace(rejectionReason) ? null : rejectionReason.Trim();

        registration.Status = nextStatus;
        registration.ReviewedBy = adminUserId;
        registration.ReviewedAt = DateTime.UtcNow;
        registration.RejectionReason = cleanReason;

        if (_notificationClient != null)
        {
            await _notificationClient.SendProgrammeRegistrationReviewedEmailAsync(
                registration.Email,
                registration.FullName,
                registration.Programme?.Title ?? "Programme",
                nextStatus,
                cleanReason);
        }

        try
        {
            await _dbContext.SaveChangesAsync();
            if (transaction != null) await transaction.CommitAsync();
        }
        catch (DbUpdateConcurrencyException)
        {
            // Discard the losing decision and its pending outbox message together.
            _dbContext.ChangeTracker.Clear();
            return ApiResponse<ProgrammeRegistrationResponse>.Fail("Đơn đăng ký này đã được xử lý trước đó.");
        }

        _logger.LogInformation(
            "Admin {AdminId} đã {Action} đơn đăng ký tình nguyện #{RegistrationId} (ProgrammeId={ProgrammeId}).",
            adminUserId,
            nextStatus,
            registration.Id,
            registration.ProgrammeId);

        return ApiResponse<ProgrammeRegistrationResponse>.Ok(
            MapRegistration(registration, registration.Programme?.Title ?? string.Empty),
            approved ? "Đã phê duyệt đơn đăng ký tình nguyện." : "Đã từ chối đơn đăng ký tình nguyện.");
    }

    public async Task<ApiResponse<List<ProgrammeRegistrationResponse>>> GetProgrammeRegistrationsAsync(int programmeId)
    {
        var registrations = await _dbContext.ProgrammeRegistrations
            .AsNoTracking()
            .Include(r => r.Programme)
            .Where(r => r.ProgrammeId == programmeId)
            .OrderByDescending(r => r.RegisteredAt)
            .Select(r => new ProgrammeRegistrationResponse
            {
                Id = r.Id,
                ProgrammeId = r.ProgrammeId,
                ProgrammeTitle = r.Programme != null ? r.Programme.Title : string.Empty,
                UserId = r.UserId,
                FullName = r.FullName,
                Email = r.Email,
                Phone = r.Phone,
                Motivation = r.Motivation,
                Status = r.Status,
                RegisteredAt = DateTime.SpecifyKind(r.RegisteredAt, DateTimeKind.Utc),
                ReviewedBy = r.ReviewedBy,
                ReviewedAt = r.ReviewedAt,
                RejectionReason = r.RejectionReason
            })
            .ToListAsync();

        return ApiResponse<List<ProgrammeRegistrationResponse>>.Ok(registrations);
    }

    public async Task<ApiResponse<List<ProgrammeRegistrationResponse>>> GetUserRegistrationsAsync(Guid userId)
    {
        var registrations = await _dbContext.ProgrammeRegistrations
            .AsNoTracking()
            .Include(r => r.Programme)
            .Where(r => r.UserId == userId)
            .OrderByDescending(r => r.RegisteredAt)
            .Select(r => new ProgrammeRegistrationResponse
            {
                Id = r.Id,
                ProgrammeId = r.ProgrammeId,
                ProgrammeTitle = r.Programme != null ? r.Programme.Title : string.Empty,
                UserId = r.UserId,
                FullName = r.FullName,
                Email = r.Email,
                Phone = r.Phone,
                Motivation = r.Motivation,
                Status = r.Status,
                RegisteredAt = DateTime.SpecifyKind(r.RegisteredAt, DateTimeKind.Utc),
                ReviewedBy = r.ReviewedBy,
                ReviewedAt = r.ReviewedAt,
                RejectionReason = r.RejectionReason
            })
            .ToListAsync();

        return ApiResponse<List<ProgrammeRegistrationResponse>>.Ok(registrations);
    }

    private static ProgrammeRegistrationResponse MapRegistration(ProgrammeRegistration r, string programmeTitle) => new()
    {
        Id = r.Id,
        ProgrammeId = r.ProgrammeId,
        ProgrammeTitle = programmeTitle,
        UserId = r.UserId,
        FullName = r.FullName,
        Email = r.Email,
        Phone = r.Phone,
        Motivation = r.Motivation,
        Status = r.Status,
        RegisteredAt = DateTime.SpecifyKind(r.RegisteredAt, DateTimeKind.Utc),
        ReviewedBy = r.ReviewedBy,
        ReviewedAt = r.ReviewedAt,
        RejectionReason = r.RejectionReason
    };

    private static bool IsUniqueConstraintViolation(DbUpdateException ex)
    {
        Exception? current = ex.InnerException;
        while (current != null)
        {
            if (current is SqlException sqlEx && (sqlEx.Number == 2601 || sqlEx.Number == 2627))
            {
                return true;
            }

            if (string.Equals(current.GetType().Name, "SqliteException", StringComparison.Ordinal))
            {
                var prop = current.GetType().GetProperty("SqliteErrorCode");
                if (prop?.GetValue(current) is int code && code == 19)
                {
                    return true;
                }
            }

            current = current.InnerException;
        }

        return false;
    }
}
