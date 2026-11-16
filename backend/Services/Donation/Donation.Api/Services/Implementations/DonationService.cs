using Donation.Api.Data;
using Donation.Api.Data.Entities;
using Donation.Api.DTOs.Requests;
using Donation.Api.DTOs.Responses;
using Donation.Api.Services.Interfaces;
using Donation.Api.Background;
using Microsoft.EntityFrameworkCore;
using System.Security.Cryptography;

namespace Donation.Api.Services.Implementations;

public class DonationService : IDonationService
{
    private readonly DonationDbContext _dbContext;
    private readonly INotificationClient _notificationClient;
    private readonly ILogger<DonationService> _logger;
    private readonly BackgroundMailQueue _mailQueue;

    public DonationService(
        DonationDbContext dbContext,
        INotificationClient notificationClient,
        BackgroundMailQueue mailQueue,
        ILogger<DonationService> logger)
    {
        _dbContext = dbContext;
        _notificationClient = notificationClient;
        _mailQueue = mailQueue;
        _logger = logger;
    }

    public async Task<ApiResponse<DonationResponse>> ProcessDonationAsync(DonateRequest request, Guid? userId = null)
    {
        // 1. Kiểm tra danh mục quyên góp tồn tại và đang hoạt động
        var cause = await _dbContext.Causes.FirstOrDefaultAsync(c => c.Id == request.CauseId && c.IsActive);
        if (cause == null)
        {
            return ApiResponse<DonationResponse>.Fail("Danh mục quyên góp không tồn tại hoặc đã tạm dừng nhận đóng góp.");
        }

        // 2. Kiểm tra số tiền hợp lệ theo quy tắc USD ($1 -> $100,000 USD)
        if (request.Amount < 1m || request.Amount > 100000m)
        {
            return ApiResponse<DonationResponse>.Fail("Số tiền quyên góp phải nằm trong khoảng từ $1 đến $100.000 USD.");
        }

        // 3. Kiểm tra định dạng thẻ giả lập
        var cleanCardNumber = request.CardNumber.Replace(" ", "").Replace("-", "");
        if (cleanCardNumber.Length != 16 || !cleanCardNumber.All(char.IsDigit))
        {
            return ApiResponse<DonationResponse>.Fail("Số thẻ không hợp lệ. Vui lòng nhập thẻ giả lập gồm 16 chữ số.");
        }

        var cardLastFour = cleanCardNumber[^4..];

        // 4. Kịch bản mô phỏng giao dịch thanh toán (Q-02, FR-16)
        // Nếu chọn SimulateFailure hoặc thẻ kết thúc bằng 0000 thì mô phỏng thất bại
        var isPaymentSuccess = !request.SimulateFailure && cardLastFour != "0000";
        var transactionStatus = isPaymentSuccess ? "Successful" : "Failed";

        // 5. Sinh mã giao dịch duy nhất: GD-YYYYMMDD-XXXX
        var transactionCode = await GenerateUniqueTransactionCodeAsync();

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
            PaymentMethod = "MockCard",
            CardLastFour = cardLastFour,
            Status = transactionStatus,
            Notes = request.Notes?.Trim(),
            CreatedAt = DateTime.UtcNow,
            CompletedAt = DateTime.UtcNow
        };

        _dbContext.Donations.Add(donation);
        await _dbContext.SaveChangesAsync();

        _logger.LogInformation("Đã xử lý quyên góp {Status}. Mã GD: {Code}, Số tiền: ${Amount:N0} USD, Người gửi: {Email}",
            donation.Status, donation.TransactionCode, donation.Amount, donation.DonorEmail);

        // 6. Gửi email xác nhận nếu giao dịch thành công (S2S qua NotificationService)
        // Xử lý background qua BackgroundMailQueue thay vì Task.Run fire-and-forget
        // để email không bị mất khi ứng dụng shutdown giữa request.
        if (isPaymentSuccess)
        {
            _mailQueue.Enqueue(new ThankYouEmailJob(
                donation.DonorEmail,
                donation.DonorName,
                donation.TransactionCode,
                donation.Amount,
                cause.Name));
        }

        var response = MapToResponse(donation, cause);

        if (!isPaymentSuccess)
        {
            return ApiResponse<DonationResponse>.Fail("Thanh toán giả lập không thành công. Vui lòng kiểm tra lại thông tin thẻ kiểm thử hoặc thử lại sau.", 
                new List<string> { "Giao dịch mô phỏng bị từ chối bởi kịch bản kiểm thử thanh toán." });
        }

        return ApiResponse<DonationResponse>.Ok(response, "Quyên góp thành công! Cảm ơn tấm lòng hảo tâm của bạn.");
    }

    public async Task<ApiResponse<DonationResponse>> GetDonationByCodeAsync(string transactionCode)
    {
        var code = transactionCode.Trim().ToUpperInvariant();
        var donation = await _dbContext.Donations
            .AsNoTracking()
            .Include(d => d.Cause)
            .FirstOrDefaultAsync(d => d.TransactionCode == code);

        if (donation == null)
        {
            return ApiResponse<DonationResponse>.Fail("Không tìm thấy thông tin giao dịch với mã quyên góp đã cung cấp.");
        }

        return ApiResponse<DonationResponse>.Ok(MapToResponse(donation, donation.Cause));
    }

    public async Task<ApiResponse<List<DonationResponse>>> GetUserDonationHistoryAsync(Guid userId, int page = 1, int pageSize = 20)
    {
        (page, pageSize) = NormalizePaging(page, pageSize);

        var donations = await _dbContext.Donations
            .AsNoTracking()
            .Include(d => d.Cause)
            .Where(d => d.UserId == userId)
            .OrderByDescending(d => d.CreatedAt)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(d => MapToResponse(d, d.Cause))
            .ToListAsync();

        return ApiResponse<List<DonationResponse>>.Ok(donations, "Lấy lịch sử quyên góp thành công.");
    }

    public async Task<ApiResponse<DonationSummaryResponse>> GetDonationSummaryAsync()
    {
        var statsView = await _dbContext.DonationStatistics.AsNoTracking().ToListAsync();

        // Gom toàn bộ đếm về 1 query thay vì 3 lượt CountAsync riêng biệt
        var counts = await _dbContext.Donations
            .AsNoTracking()
            .GroupBy(_ => 1)
            .Select(g => new
            {
                Total = g.Count(),
                Failed = g.Count(d => d.Status == "Failed"),
                Pending = g.Count(d => d.Status == "Pending")
            })
            .FirstOrDefaultAsync();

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
        (page, pageSize) = NormalizePaging(page, pageSize);

        var query = _dbContext.Donations.AsNoTracking().Include(d => d.Cause).AsQueryable();

        if (!string.IsNullOrWhiteSpace(status))
        {
            query = query.Where(d => d.Status == status.Trim());
        }

        if (causeId.HasValue && causeId.Value > 0)
        {
            query = query.Where(d => d.CauseId == causeId.Value);
        }

        var donations = await query
            .OrderByDescending(d => d.CreatedAt)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(d => MapToResponse(d, d.Cause))
            .ToListAsync();

        return ApiResponse<List<DonationResponse>>.Ok(donations);
    }

    private async Task<string> GenerateUniqueTransactionCodeAsync()
    {
        // 6 chữ số ngẫu nhiên + unique index ở DB (đã thêm trong Database script)
        // là lớp bảo vệ cuối cùng chống trùng mã khi insert đồng thời.
        var datePart = DateTime.UtcNow.ToString("yyyyMMdd");
        var randomNum = RandomNumberGenerator.GetInt32(100000, 999999);
        return $"GD-{datePart}-{randomNum}";
    }

    private static (int page, int pageSize) NormalizePaging(int page, int pageSize)
    {
        if (page < 1) page = 1;
        if (pageSize < 1) pageSize = 20;
        if (pageSize > 100) pageSize = 100;
        return (page, pageSize);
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
            PaymentMethod = d.PaymentMethod,
            CardLastFour = d.CardLastFour,
            Status = d.Status,
            Notes = d.Notes,
            CreatedAt = DateTime.SpecifyKind(d.CreatedAt, DateTimeKind.Utc),
            CompletedAt = d.CompletedAt.HasValue ? DateTime.SpecifyKind(d.CompletedAt.Value, DateTimeKind.Utc) : null
        };
    }
}
