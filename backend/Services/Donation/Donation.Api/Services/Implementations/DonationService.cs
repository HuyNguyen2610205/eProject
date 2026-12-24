using System.Security.Cryptography;
using System.Text;
using Donation.Api.Data;
using Donation.Api.Data.Entities;
using Donation.Api.DTOs.Requests;
using Donation.Api.DTOs.Responses;
using Donation.Api.Services.Interfaces;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;

namespace Donation.Api.Services.Implementations;

public class DonationService : IDonationService
{
    private const int MaxTransactionCodeRetries = 5;

    private readonly DonationDbContext _dbContext;
    private readonly INotificationClient _notificationClient;
    private readonly ILogger<DonationService> _logger;
    private readonly ITransactionCodeGenerator _codeGenerator;
    private readonly IDonationFingerprintHelper _fingerprintHelper;
    private readonly TimeProvider _clock;

    public DonationService(
        DonationDbContext dbContext,
        INotificationClient notificationClient,
        ILogger<DonationService> logger,
        ITransactionCodeGenerator? codeGenerator = null,
        IDonationFingerprintHelper? fingerprintHelper = null,
        TimeProvider? clock = null)
    {
        _dbContext = dbContext;
        _notificationClient = notificationClient;
        _logger = logger;
        _codeGenerator = codeGenerator ?? new RandomTransactionCodeGenerator();
        _clock = clock ?? TimeProvider.System;
        _fingerprintHelper = fingerprintHelper ?? HmacDonationFingerprintHelper.CreateForTests(
            "unit-test-default-donation-fingerprint-key-32b", "fp-test");
    }

    public async Task<ApiResponse<DonationReceiptResponse>> ProcessDonationAsync(
        DonateRequest request,
        Guid? userId = null,
        string? idempotencyScope = null)
    {
        // 1. Kiểm tra danh mục quyên góp tồn tại, đã được phê duyệt, đang hoạt động và chưa lưu trữ
        var cause = await _dbContext.Causes
            .AsNoTracking()
            .FirstOrDefaultAsync(c => c.Id == request.CauseId);
        if (cause == null)
        {
            return ApiResponse<DonationReceiptResponse>.Fail("Danh mục quyên góp không tồn tại hoặc đã tạm dừng nhận đóng góp.");
        }

        // 2. Kiểm tra số tiền hợp lệ theo quy tắc USD ($1 -> $100,000 USD)
        if (request.Amount < 1m || request.Amount > 100000m)
        {
            return ApiResponse<DonationReceiptResponse>.Fail("Số tiền quyên góp phải nằm trong khoảng từ $1 đến $100.000 USD.");
        }

        if (!string.IsNullOrWhiteSpace(request.PaymentMethod) &&
            !string.Equals(request.PaymentMethod.Trim(), "MockCard", StringComparison.OrdinalIgnoreCase))
        {
            return ApiResponse<DonationReceiptResponse>.Fail("Hiện tại hệ thống chỉ hỗ trợ phương thức thanh toán giả lập MockCard.");
        }

        var rawFrequency = (request.Frequency ?? "OneTime").Trim();
        string normalizedFrequency;
        if (string.Equals(rawFrequency, "OneTime", StringComparison.OrdinalIgnoreCase))
        {
            normalizedFrequency = "OneTime";
        }
        else if (string.Equals(rawFrequency, "MonthlyPledge", StringComparison.OrdinalIgnoreCase))
        {
            normalizedFrequency = "MonthlyPledge";
        }
        else
        {
            return ApiResponse<DonationReceiptResponse>.Fail("Tần suất đóng góp chỉ chấp nhận OneTime hoặc MonthlyPledge.");
        }

        // 3. Kiểm tra thẻ giả lập: 16 chữ số + thuật toán Luhn + ngày hết hạn + CVV
        var cleanCardNumber = CardValidationHelper.NormalizeCardDigits(request.CardNumber);
        if (!CardValidationHelper.IsValidLuhn(cleanCardNumber))
        {
            return ApiResponse<DonationReceiptResponse>.Fail("Số thẻ không hợp lệ. Vui lòng nhập thẻ gồm 16 chữ số đạt chuẩn Luhn.");
        }

        if (!CardValidationHelper.IsValidExpiryDate(request.ExpiryDate))
        {
            return ApiResponse<DonationReceiptResponse>.Fail("Hạn thẻ không hợp lệ hoặc thẻ đã hết hạn.");
        }

        if (!CardValidationHelper.IsValidCvv(request.Cvv))
        {
            return ApiResponse<DonationReceiptResponse>.Fail("Mã bảo mật CVV phải gồm 3 hoặc 4 chữ số.");
        }

        var cardLastFour = cleanCardNumber[^4..];
        const string paymentMethod = "MockCard";

        // 4. Kịch bản mô phỏng giao dịch thanh toán (Q-02, FR-16)
        // Nếu chọn SimulateFailure hoặc thẻ kết thúc bằng 0000 thì mô phỏng thất bại
        var isPaymentSuccess = !request.SimulateFailure && cardLastFour != "0000";
        var transactionStatus = isPaymentSuccess ? "Successful" : "Failed";

        // 5. Chuẩn hóa IdempotencyScope (NOT NULL) & kiểm tra RequestFingerprint HMAC-SHA256
        var normalizedIdempotencyKey = string.IsNullOrWhiteSpace(request.IdempotencyKey)
            ? null
            : request.IdempotencyKey.Trim();

        var effectiveScope = ResolveEffectiveScope(userId, idempotencyScope, normalizedIdempotencyKey);
        if (effectiveScope == null)
        {
            return ApiResponse<DonationReceiptResponse>.Fail(
                "Phiên giao dịch ẩn danh cần Checkout Session hợp lệ để sử dụng IdempotencyKey.");
        }

        var (fingerprintKeyId, requestFingerprint) = _fingerprintHelper.Compute(request, paymentMethod, cardLastFour);

        if (normalizedIdempotencyKey != null)
        {
            var existing = await _dbContext.Donations
                .AsNoTracking()
                .Include(d => d.Cause)
                .FirstOrDefaultAsync(d => d.IdempotencyScope == effectiveScope && d.IdempotencyKey == normalizedIdempotencyKey);

            if (existing != null)
            {
                return BuildReplayOrConflictOutcome(existing, existing.Cause ?? cause, request, paymentMethod, cardLastFour);
            }
        }

        // 6. Sinh mã giao dịch duy nhất kèm retry có kiểm soát khi đụng Unique Constraint (2601/2627)
        // Thực hiện trong Transaction để chỉ ghi OutboxMessage sau khi dòng Donation đã vượt qua Unique Constraint,
        // tránh ChangeTracker.Clear() làm mất OutboxState của MassTransit khi retry.
        for (var attempt = 1; attempt <= MaxTransactionCodeRetries; attempt++)
        {
            var transactionCode = _codeGenerator.Generate();
            var (rawTrackingToken, trackingTokenHash) = GenerateTrackingTokenAndHash();

            var now = DateTime.UtcNow;
            var donation = new Data.Entities.Donation
            {
                Id = Guid.NewGuid(),
                TransactionCode = transactionCode,
                CauseId = cause.Id,
                UserId = userId,
                DonorName = request.DonorName.Trim(),
                DonorEmail = request.DonorEmail.Trim().ToLowerInvariant(),
                DonorPhone = string.IsNullOrWhiteSpace(request.DonorPhone) ? null : request.DonorPhone.Trim(),
                Amount = request.Amount,
                ProcessingFee = 0m,
                TotalCharged = request.Amount,
                IsAnonymous = request.IsAnonymous,
                Frequency = normalizedFrequency,
                PaymentMethod = paymentMethod,
                CardLastFour = cardLastFour,
                Status = transactionStatus,
                Notes = request.Notes?.Trim(),
                TrackingTokenHash = trackingTokenHash,
                IdempotencyKey = normalizedIdempotencyKey,
                IdempotencyScope = effectiveScope,
                RequestFingerprint = requestFingerprint,
                FingerprintKeyId = fingerprintKeyId,
                CreatedAt = now,
                CompletedAt = isPaymentSuccess ? now : null,
                FailedAt = isPaymentSuccess ? null : now
            };

            // Read the current state while holding the same transaction lock used by status changes.
            await using var transaction = await CampaignTransaction.BeginAsync(_dbContext, request.CauseId, exclusive: false);
            var current = await _dbContext.Causes.AsNoTracking().FirstOrDefaultAsync(c => c.Id == request.CauseId);
            if (current == null || CampaignLifecycle.Current(current) != CampaignLifecycle.Active ||
                current.ApprovalStatus != "Approved" || !CampaignLifecycle.Visible(current))
                return ApiResponse<DonationReceiptResponse>.Fail("Chiến dịch hiện không tiếp nhận quyên góp.");

            var todayUtc = _clock.GetUtcNow().UtcDateTime.Date;
            if (current.StartDate.HasValue && todayUtc < current.StartDate.Value.Date)
            {
                return ApiResponse<DonationReceiptResponse>.Fail("Chiến dịch chưa đến ngày bắt đầu nhận quyên góp.");
            }

            if (current.EndDate.HasValue && todayUtc > current.EndDate.Value.Date)
            {
                return ApiResponse<DonationReceiptResponse>.Fail("Chiến dịch đã hết hạn tiếp nhận quyên góp.");
            }

            _dbContext.Donations.Add(donation);

            try
            {
                await _dbContext.SaveChangesAsync();

                if (isPaymentSuccess)
                {
                    await _notificationClient.SendDonationThankYouEmailAsync(
                        donation.DonorEmail,
                        donation.DonorName,
                        donation.TransactionCode,
                        donation.Amount,
                        donation.ProcessingFee,
                        donation.TotalCharged,
                        cause.Name,
                        rawTrackingToken,
                        donation.Id);

                    await _dbContext.SaveChangesAsync();
                }

                if (transaction != null)
                {
                    await transaction.CommitAsync();
                }

                _logger.LogInformation("Đã xử lý quyên góp {Status}. Mã GD: {Code}, Số tiền: ${Amount:N0} USD.",
                    donation.Status, donation.TransactionCode, donation.Amount);

                // Theo FIX-01 / DEC-02: không trả raw TrackingToken trong HTTP response;
                // token chỉ được gửi qua email biên nhận (Outbox đã mã hóa).
                return BuildOutcomeResponse(donation, cause);
            }
            catch (DbUpdateException ex) when (IsUniqueConstraintViolation(ex))
            {
                if (transaction != null)
                {
                    await transaction.RollbackAsync();
                }

                _dbContext.ChangeTracker.Clear();

                if (normalizedIdempotencyKey != null)
                {
                    var existingAfterRace = await _dbContext.Donations
                        .AsNoTracking()
                        .Include(d => d.Cause)
                        .FirstOrDefaultAsync(d => d.IdempotencyScope == effectiveScope && d.IdempotencyKey == normalizedIdempotencyKey);

                    if (existingAfterRace != null)
                    {
                        return BuildReplayOrConflictOutcome(existingAfterRace, existingAfterRace.Cause ?? cause, request, paymentMethod, cardLastFour);
                    }
                }

                _logger.LogWarning(
                    "Phát hiện trùng TransactionCode (Attempt {Attempt}/{MaxRetries}). Đang tạo mã giao dịch mới.",
                    attempt,
                    MaxTransactionCodeRetries);

                if (attempt == MaxTransactionCodeRetries)
                {
                    _logger.LogError(ex, "Không thể tạo mã giao dịch duy nhất sau {MaxRetries} lần thử.", MaxTransactionCodeRetries);
                    return ApiResponse<DonationReceiptResponse>.Fail(
                        "Không thể khởi tạo mã giao dịch duy nhất. Vui lòng thử lại sau.");
                }
            }
        }

        return ApiResponse<DonationReceiptResponse>.Fail("Không thể xử lý giao dịch quyên góp lúc này.");
    }

    public async Task<ApiResponse<PublicDonationTrackResponse>> TrackDonationAsync(
        string transactionCode,
        string? trackingToken,
        Guid? requesterUserId = null,
        bool isAdmin = false)
    {
        if (string.IsNullOrWhiteSpace(transactionCode))
        {
            return ApiResponse<PublicDonationTrackResponse>.Fail("Không tìm thấy thông tin giao dịch hoặc liên kết tra cứu không hợp lệ.");
        }

        var code = transactionCode.Trim().ToUpperInvariant();
        var donation = await _dbContext.Donations
            .AsNoTracking()
            .Include(d => d.Cause)
            .FirstOrDefaultAsync(d => d.TransactionCode == code);

        if (donation == null)
        {
            return ApiResponse<PublicDonationTrackResponse>.Fail("Không tìm thấy thông tin giao dịch hoặc liên kết tra cứu không hợp lệ.");
        }

        var isOwner = requesterUserId.HasValue && donation.UserId.HasValue && donation.UserId.Value == requesterUserId.Value;
        var hasValidToken = VerifyTrackingToken(trackingToken, donation.TrackingTokenHash);

        if (!isAdmin && !isOwner && !hasValidToken)
        {
            _logger.LogWarning("Từ chối truy cập tra cứu giao dịch {Code} do thiếu hoặc sai tracking token.", code);
            return ApiResponse<PublicDonationTrackResponse>.Fail("Không tìm thấy thông tin giao dịch hoặc liên kết tra cứu không hợp lệ.");
        }

        return ApiResponse<PublicDonationTrackResponse>.Ok(
            MapToPublicTrackResponse(donation, donation.Cause, isAdmin || isOwner));
    }

    public async Task<ApiResponse<TrackingTokenRotateResponse>> RotateTrackingTokenAsync(
        string transactionCode,
        Guid requesterUserId,
        bool isAdmin = false)
    {
        if (string.IsNullOrWhiteSpace(transactionCode))
        {
            return ApiResponse<TrackingTokenRotateResponse>.Fail("Mã giao dịch không hợp lệ.");
        }

        var code = transactionCode.Trim().ToUpperInvariant();
        var donation = await _dbContext.Donations
            .Include(d => d.Cause)
            .FirstOrDefaultAsync(d => d.TransactionCode == code);
        if (donation == null)
        {
            return ApiResponse<TrackingTokenRotateResponse>.Fail("Không tìm thấy thông tin giao dịch.");
        }

        var isOwner = donation.UserId.HasValue && donation.UserId.Value == requesterUserId;
        if (!isAdmin && !isOwner)
        {
            return ApiResponse<TrackingTokenRotateResponse>.Fail("Bạn không có quyền cấp lại liên kết tra cứu cho giao dịch này.");
        }

        var oldHash = donation.TrackingTokenHash;
        var (newRawToken, newHash) = GenerateTrackingTokenAndHash();

        await using var transaction = _dbContext.Database.IsRelational()
            ? await _dbContext.Database.BeginTransactionAsync()
            : null;

        try
        {
            donation.TrackingTokenHash = newHash;

            var queued = await _notificationClient.SendTrackingLinkRotatedEmailAsync(
                donation.DonorEmail,
                donation.DonorName,
                donation.TransactionCode,
                donation.Amount,
                donation.ProcessingFee,
                donation.TotalCharged > 0 ? donation.TotalCharged : donation.Amount + donation.ProcessingFee,
                donation.Cause?.Name ?? string.Empty,
                newRawToken,
                donation.Id);
            if (!queued)
            {
                throw new InvalidOperationException("Outbox từ chối tiếp nhận sự kiện cấp lại liên kết tra cứu.");
            }

            await _dbContext.SaveChangesAsync();

            if (transaction != null)
            {
                await transaction.CommitAsync();
            }
        }
        catch (Exception ex)
        {
            if (transaction != null)
            {
                await transaction.RollbackAsync();
            }

            donation.TrackingTokenHash = oldHash;
            _dbContext.ChangeTracker.Clear();
            _logger.LogError(ex, "Cấp lại liên kết tra cứu thất bại cho giao dịch {Code}; giữ nguyên liên kết hiện tại.", donation.TransactionCode);
            return ApiResponse<TrackingTokenRotateResponse>.Fail(
                "Không thể cấp lại liên kết tra cứu lúc này. Liên kết hiện tại vẫn được giữ nguyên.");
        }

        _logger.LogInformation("Đã ghi nhận yêu cầu cấp lại liên kết tra cứu cho giao dịch {Code} qua Outbox.", donation.TransactionCode);

        return ApiResponse<TrackingTokenRotateResponse>.Ok(new TrackingTokenRotateResponse
        {
            TransactionCode = donation.TransactionCode,
            RequestAccepted = true,
            TrackingLinkRequested = true
        }, "Đã thu hồi liên kết tra cứu cũ. Liên kết mới sẽ được gửi tới email giao dịch.");
    }

    public async Task<DonationHistoryResponse> GetUserDonationHistoryAsync(Guid userId, int page = 1, int pageSize = 20)
    {
        (_, pageSize, var offset) = NormalizePaging(page, pageSize);

        var history = _dbContext.Donations.AsNoTracking().Where(d => d.UserId == userId);
        // Aggregate before paging. Failed attempts remain in the log but never earn receipts.
        var summary = await history.GroupBy(d => d.UserId)
            .Select(g => new DonationHistorySummary
            {
                TotalCount = g.Count(),
                ReceiptCount = g.Count(d => d.Status == "Successful" || d.Status == "Completed"),
                TotalAmount = g.Sum(d => d.Status == "Successful" || d.Status == "Completed" ? d.Amount : 0m),
                CampaignCount = g.Where(d => d.Status == "Successful" || d.Status == "Completed")
                    .Select(d => d.CauseId).Distinct().Count()
            }).SingleOrDefaultAsync() ?? new DonationHistorySummary();

        var donations = offset >= summary.TotalCount
            ? []
            : await history.Include(d => d.Cause)
                .OrderByDescending(d => d.CreatedAt).ThenByDescending(d => d.Id)
                .Skip((int)offset)
                .Take(pageSize)
                .Select(d => MapToResponse(d, d.Cause))
                .ToListAsync();

        return new DonationHistoryResponse
        {
            Success = true,
            Message = "Lấy lịch sử quyên góp thành công.",
            Data = donations,
            Summary = summary
        };
    }

    public Task<List<DonationDayTotal>> GetDailyTotalsAsync(string windowsTimeZone, DateTime fromUtc, CancellationToken cancellationToken) =>
        _dbContext.Donations.AsNoTracking()
            .Where(d => d.CreatedAt >= fromUtc && (d.Status == "Successful" || d.Status == "Completed"))
            .GroupBy(d => EF.Functions.AtTimeZone(EF.Functions.AtTimeZone(d.CreatedAt, "UTC"), windowsTimeZone).Date)
            .OrderBy(group => group.Key)
            .Select(group => new DonationDayTotal(DateOnly.FromDateTime(group.Key), group.Sum(d => d.Amount)))
            .ToListAsync(cancellationToken);

    public async Task<ApiResponse<DonationSummaryResponse>> GetDonationSummaryAsync()
    {
        var statsView = await _dbContext.DonationStatistics.AsNoTracking().ToListAsync();

        var counts = await _dbContext.Donations
            .AsNoTracking()
            .GroupBy(_ => 1)
            .Select(g => new
            {
                Total = g.Count(),
                Failed = g.Count(d => d.Status == "Failed"),
                Pending = g.Count(d => d.Status == "Pending")
            })
            .SingleOrDefaultAsync();

        var summary = new DonationSummaryResponse
        {
            TotalAmountRaised = statsView.Sum(s => s.TotalAmountRaised),
            TotalDonationsCount = counts?.Total ?? 0,
            SuccessfulDonationsCount = statsView.Sum(s => s.SuccessfulDonations),
            PendingDonationsCount = counts?.Pending ?? 0,
            FailedDonationsCount = counts?.Failed ?? 0,
            CausesStats = statsView.Select(s => new CauseStatisticItemResponse
            {
                CauseId = s.CauseId,
                CauseName = s.CauseName,
                CauseSlug = s.CauseSlug,
                TotalDonations = s.TotalDonations,
                SuccessfulDonations = s.SuccessfulDonations,
                TotalAmountRaised = s.TotalAmountRaised
            }).ToList()
        };

        return ApiResponse<DonationSummaryResponse>.Ok(summary);
    }

    public async Task<ApiResponse<List<DonationResponse>>> GetAllDonationsAsync(string? status = null, int? causeId = null, int page = 1, int pageSize = 20)
    {
        (_, pageSize, var offset) = NormalizePaging(page, pageSize);
        if (offset > int.MaxValue)
        {
            return new DonationLedgerResponse { Success = true, Data = [], HasNextPage = false };
        }

        var query = _dbContext.Donations.AsNoTracking().Include(d => d.Cause).AsQueryable();

        if (!string.IsNullOrWhiteSpace(status))
        {
            var filter = status.Trim();
            query = filter.Equals("Successful", StringComparison.OrdinalIgnoreCase)
                || filter.Equals("Completed", StringComparison.OrdinalIgnoreCase)
                ? query.Where(d => d.Status == "Successful" || d.Status == "Completed")
                : query.Where(d => d.Status == filter);
        }

        if (causeId.HasValue && causeId.Value > 0)
        {
            query = query.Where(d => d.CauseId == causeId.Value);
        }

        var donations = await query
            .OrderByDescending(d => d.CreatedAt).ThenByDescending(d => d.Id)
            .Skip((int)offset)
            .Take(pageSize + 1)
            .Select(d => MapToResponse(d, d.Cause))
            .ToListAsync();

        return new DonationLedgerResponse { Success = true, Data = donations.Take(pageSize).ToList(), HasNextPage = donations.Count > pageSize };
    }

    public async Task<DonationResponse?> GetAdminReceiptAsync(Guid id)
    {
        var donation = await _dbContext.Donations.AsNoTracking().Include(d => d.Cause)
            .SingleOrDefaultAsync(d => d.Id == id && (d.Status == "Successful" || d.Status == "Completed"));
        return donation == null ? null : MapToResponse(donation, donation.Cause);
    }

    public async Task<PagedResult<DonorSummaryResponse>> GetDonorsAsync(
        DonorDirectoryQuery request, CancellationToken cancellationToken)
    {
        var gifts = SuccessfulGifts();
        var summaries = gifts.GroupBy(gift => gift.DonorKey).Select(group => new
        {
            DonorKey = group.Key,
            Total = group.Sum(gift => gift.Donation.Amount),
            Count = group.Count(),
            LastGiftAt = group.Max(gift => gift.Donation.CreatedAt),
            MonthlyCount = group.Count(gift => gift.Donation.Frequency == "MonthlyPledge")
        });

        if (request.Days is int days)
        {
            var cutoff = _clock.GetUtcNow().UtcDateTime.AddDays(-days);
            summaries = summaries.Where(donor => donor.LastGiftAt >= cutoff);
        }

        summaries = request.Tier switch
        {
            "Gold" => summaries.Where(donor => donor.Total >= 5_000m),
            "Silver" => summaries.Where(donor => donor.Total >= 1_000m && donor.Total < 5_000m),
            "Bronze" => summaries.Where(donor => donor.Total >= 250m && donor.Total < 1_000m),
            "Supporter" => summaries.Where(donor => donor.Total < 250m),
            _ => summaries
        };

        // Pick one gift deterministically, including when a donor has equal timestamps.
        var directory = from donor in summaries
                        from latest in gifts
                            .Where(gift => gift.DonorKey == donor.DonorKey && gift.Donation.CreatedAt == donor.LastGiftAt)
                            .OrderByDescending(gift => gift.Donation.Id)
                            .Take(1)
                        select new { donor, Donation = latest.Donation };

        if (!string.IsNullOrWhiteSpace(request.Search))
        {
            var keyword = request.Search.Trim().ToLowerInvariant();
            directory = directory.Where(row => row.Donation.DonorEmail.ToLower().Contains(keyword)
                || (!row.Donation.IsAnonymous && row.Donation.DonorName.ToLower().Contains(keyword)));
        }

        var totalCount = await directory.CountAsync(cancellationToken);
        var rows = await directory.OrderByDescending(row => row.donor.Total)
            .ThenBy(row => row.donor.DonorKey)
            .Skip((request.Page - 1) * request.PageSize).Take(request.PageSize)
            .Select(row => new
            {
                row.donor.Total, row.donor.Count, row.donor.LastGiftAt, row.donor.MonthlyCount,
                row.Donation.Id, row.Donation.DonorName, row.Donation.DonorEmail,
                row.Donation.IsAnonymous, row.Donation.Amount
            })
            .ToListAsync(cancellationToken);

        return new PagedResult<DonorSummaryResponse>
        {
            Page = request.Page,
            PageSize = request.PageSize,
            TotalCount = totalCount,
            Items = rows.Select(row => new DonorSummaryResponse(
                row.Id, row.IsAnonymous ? string.Empty : row.DonorName, row.DonorEmail.Trim(),
                row.IsAnonymous, row.Total, row.Count,
                Math.Round(row.Total / row.Count, 2, MidpointRounding.AwayFromZero),
                row.Amount, DateTime.SpecifyKind(row.LastGiftAt, DateTimeKind.Utc),
                row.MonthlyCount == 0 ? "OneTime" : row.MonthlyCount == row.Count ? "MonthlyPledge" : "Mixed",
                row.Total >= 5_000m ? "Gold" : row.Total >= 1_000m ? "Silver" : row.Total >= 250m ? "Bronze" : "Supporter"))
                .ToList()
        };
    }

    public async Task<PagedResult<DonorGiftResponse>?> GetDonorGiftsAsync(
        Guid id, int page, int pageSize, CancellationToken cancellationToken)
    {
        (page, pageSize, var offset) = NormalizePaging(page, pageSize);
        var gifts = SuccessfulGifts();
        var donorKey = await gifts.Where(gift => gift.Donation.Id == id)
            .Select(gift => gift.DonorKey).SingleOrDefaultAsync(cancellationToken);
        if (donorKey == null)
        {
            return null;
        }

        var history = gifts.Where(gift => gift.DonorKey == donorKey);
        var totalCount = await history.CountAsync(cancellationToken);
        var items = offset >= totalCount
            ? []
            : await history.OrderByDescending(gift => gift.Donation.CreatedAt)
                .ThenByDescending(gift => gift.Donation.Id)
                .Skip((int)offset).Take(pageSize)
                .Select(gift => new DonorGiftResponse(gift.Donation.Id, gift.Donation.TransactionCode,
                    gift.Donation.Cause == null ? string.Empty : gift.Donation.Cause.Name, gift.Donation.Amount,
                    gift.Donation.CreatedAt, gift.Donation.Frequency))
                .ToListAsync(cancellationToken);

        return new PagedResult<DonorGiftResponse>
        {
            Page = page,
            PageSize = pageSize,
            TotalCount = totalCount,
            Items = items.Select(gift => gift with { CreatedAt = DateTime.SpecifyKind(gift.CreatedAt, DateTimeKind.Utc) }).ToList()
        };
    }

    private IQueryable<SuccessfulGift> SuccessfulGifts() => _dbContext.Donations.AsNoTracking()
        .Where(donation => donation.Status == "Successful" || donation.Status == "Completed")
        .Select(donation => new SuccessfulGift
        {
            Donation = donation,
            DonorKey = donation.DonorEmail.Trim() == "" ? donation.Id.ToString() : donation.DonorEmail.Trim().ToLower()
        });

    private sealed class SuccessfulGift
    {
        public required string DonorKey { get; init; }
        public required Data.Entities.Donation Donation { get; init; }
    }

    private static string? ResolveEffectiveScope(Guid? userId, string? explicitScope, string? normalizedIdempotencyKey)
    {
        if (!string.IsNullOrWhiteSpace(explicitScope))
        {
            return explicitScope.Trim();
        }

        if (userId.HasValue && userId.Value != Guid.Empty)
        {
            return $"user:{userId.Value:D}";
        }

        if (normalizedIdempotencyKey != null)
        {
            // Anonymous requests using an IdempotencyKey MUST supply an opaque server-issued checkout session scope
            return null;
        }

        return $"anon:ephemeral:{Guid.NewGuid():N}";
    }

    private ApiResponse<DonationReceiptResponse> BuildReplayOrConflictOutcome(
        Data.Entities.Donation existing,
        Cause cause,
        DonateRequest request,
        string paymentMethod,
        string cardLastFour)
    {
        if (!_fingerprintHelper.Verify(
                request,
                paymentMethod,
                cardLastFour,
                existing.FingerprintKeyId,
                existing.RequestFingerprint))
        {
            _logger.LogWarning(
                "Phát hiện xung đột IdempotencyKey (payload khác với giao dịch gốc {Code}).",
                existing.TransactionCode);
            return ApiResponse<DonationReceiptResponse>.Fail(
                "Khóa giao dịch (IdempotencyKey) đã được sử dụng cho một giao dịch có thông tin khác.",
                new List<string> { "IDEMPOTENCY_KEY_CONFLICT" });
        }

        _logger.LogInformation("Idempotent replay cho giao dịch {Code}.", existing.TransactionCode);
        return BuildOutcomeResponse(existing, cause);
    }

    private static ApiResponse<DonationReceiptResponse> BuildOutcomeResponse(
        Data.Entities.Donation donation,
        Cause cause)
    {
        var response = MapToReceiptResponse(donation, cause);
        if (!string.Equals(donation.Status, "Successful", StringComparison.OrdinalIgnoreCase))
        {
            return new ApiResponse<DonationReceiptResponse>
            {
                Success = false,
                Message = "Thanh toán giả lập không thành công. Vui lòng kiểm tra lại thông tin thẻ kiểm thử hoặc thử lại sau.",
                Data = response,
                Errors = new List<string>
                {
                    "PAYMENT_SIMULATION_FAILED",
                    "Giao dịch mô phỏng bị từ chối bởi kịch bản kiểm thử thanh toán."
                }
            };
        }

        return ApiResponse<DonationReceiptResponse>.Ok(response, "Quyên góp thành công! Cảm ơn tấm lòng hảo tâm của bạn.");
    }

    internal static bool IsUniqueConstraintViolation(DbUpdateException ex)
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

    private static (string rawToken, byte[] tokenHash) GenerateTrackingTokenAndHash()
    {
        var tokenBytes = RandomNumberGenerator.GetBytes(32);
        var rawToken = Convert.ToBase64String(tokenBytes)
            .Replace('+', '-')
            .Replace('/', '_')
            .TrimEnd('=');
        var tokenHash = SHA256.HashData(Encoding.UTF8.GetBytes(rawToken));
        return (rawToken, tokenHash);
    }

    private static bool VerifyTrackingToken(string? providedToken, byte[]? storedHash)
    {
        if (string.IsNullOrWhiteSpace(providedToken) || storedHash == null || storedHash.Length != 32)
        {
            return false;
        }

        var providedHash = SHA256.HashData(Encoding.UTF8.GetBytes(providedToken.Trim()));
        return CryptographicOperations.FixedTimeEquals(providedHash, storedHash);
    }

    private static (int page, int pageSize, long offset) NormalizePaging(int page, int pageSize)
    {
        if (page < 1) page = 1;
        if (pageSize < 1) pageSize = 20;
        if (pageSize > 100) pageSize = 100;
        return (page, pageSize, (long)(page - 1) * pageSize);
    }

    private static PublicDonationTrackResponse MapToPublicTrackResponse(
        Data.Entities.Donation d,
        Cause? cause,
        bool canViewIdentity = false)
    {
        return new PublicDonationTrackResponse
        {
            TransactionCode = d.TransactionCode,
            CauseName = cause?.Name ?? string.Empty,
            CauseSlug = cause?.Slug ?? string.Empty,
            DonorDisplayName = d.IsAnonymous
                ? (canViewIdentity ? d.DonorName : "Anonymous Supporter")
                : (canViewIdentity ? d.DonorName : null),
            Amount = d.Amount,
            ProcessingFee = d.ProcessingFee,
            TotalCharged = d.TotalCharged > 0 ? d.TotalCharged : d.Amount + d.ProcessingFee,
            IsAnonymous = d.IsAnonymous,
            Frequency = string.IsNullOrWhiteSpace(d.Frequency) ? "OneTime" : d.Frequency,
            Status = d.Status,
            CreatedAt = DateTime.SpecifyKind(d.CreatedAt, DateTimeKind.Utc),
            CompletedAt = d.CompletedAt.HasValue ? DateTime.SpecifyKind(d.CompletedAt.Value, DateTimeKind.Utc) : null,
            FailedAt = d.FailedAt.HasValue ? DateTime.SpecifyKind(d.FailedAt.Value, DateTimeKind.Utc) : null
        };
    }

    private static DonationReceiptResponse MapToReceiptResponse(Data.Entities.Donation d, Cause? cause)
    {
        return new DonationReceiptResponse
        {
            Id = d.Id,
            TransactionCode = d.TransactionCode,
            CauseId = d.CauseId,
            CauseName = cause?.Name ?? string.Empty,
            CauseSlug = cause?.Slug ?? string.Empty,
            UserId = d.UserId,
            DonorName = d.DonorName,
            DonorEmail = d.DonorEmail,
            DonorPhone = d.DonorPhone,
            Amount = d.Amount,
            ProcessingFee = d.ProcessingFee,
            TotalCharged = d.TotalCharged > 0 ? d.TotalCharged : d.Amount + d.ProcessingFee,
            IsAnonymous = d.IsAnonymous,
            Frequency = string.IsNullOrWhiteSpace(d.Frequency) ? "OneTime" : d.Frequency,
            PaymentMethod = d.PaymentMethod,
            CardLastFour = d.CardLastFour,
            Status = d.Status,
            Notes = d.Notes,
            CreatedAt = DateTime.SpecifyKind(d.CreatedAt, DateTimeKind.Utc),
            CompletedAt = d.CompletedAt.HasValue ? DateTime.SpecifyKind(d.CompletedAt.Value, DateTimeKind.Utc) : null,
            FailedAt = d.FailedAt.HasValue ? DateTime.SpecifyKind(d.FailedAt.Value, DateTimeKind.Utc) : null
        };
    }

    private static DonationResponse MapToResponse(Data.Entities.Donation d, Cause? cause)
    {
        return new DonationResponse
        {
            Id = d.Id,
            TransactionCode = d.TransactionCode,
            CauseId = d.CauseId,
            CauseName = cause?.Name ?? string.Empty,
            CauseSlug = cause?.Slug ?? string.Empty,
            UserId = d.UserId,
            DonorName = d.DonorName,
            DonorEmail = d.DonorEmail,
            DonorPhone = d.DonorPhone,
            Amount = d.Amount,
            ProcessingFee = d.ProcessingFee,
            TotalCharged = d.TotalCharged > 0 ? d.TotalCharged : d.Amount + d.ProcessingFee,
            IsAnonymous = d.IsAnonymous,
            Frequency = string.IsNullOrWhiteSpace(d.Frequency) ? "OneTime" : d.Frequency,
            PaymentMethod = d.PaymentMethod,
            CardLastFour = d.CardLastFour,
            Status = d.Status,
            Notes = d.Notes,
            CreatedAt = DateTime.SpecifyKind(d.CreatedAt, DateTimeKind.Utc),
            CompletedAt = d.CompletedAt.HasValue ? DateTime.SpecifyKind(d.CompletedAt.Value, DateTimeKind.Utc) : null,
            FailedAt = d.FailedAt.HasValue ? DateTime.SpecifyKind(d.FailedAt.Value, DateTimeKind.Utc) : null
        };
    }
}
