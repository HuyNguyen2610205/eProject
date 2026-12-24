using Content.Api.Data;
using Content.Api.Data.Entities;
using Content.Api.DTOs;
using Content.Api.Services.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace Content.Api.Services.Implementations;

public class QueryService : IQueryService
{
    public static readonly string[] AllowedStatuses = ["Open", "InProgress", "Resolved"];

    private readonly ContentDbContext _dbContext;
    private readonly INotificationClient _notificationClient;
    private readonly ILogger<QueryService> _logger;

    public QueryService(
        ContentDbContext dbContext,
        INotificationClient notificationClient,
        ILogger<QueryService> logger)
    {
        _dbContext = dbContext;
        _notificationClient = notificationClient;
        _logger = logger;
    }

    public async Task<ApiResponse<QueryResponse>> SubmitQueryAsync(CreateQueryRequest request, Guid? userId = null)
    {
        var now = DateTime.UtcNow;
        var query = new Query
        {
            UserId = userId,
            FullName = request.FullName.Trim(),
            Email = request.Email.Trim().ToLowerInvariant(),
            Phone = string.IsNullOrWhiteSpace(request.Phone) ? null : request.Phone.Trim(),
            Subject = request.Subject.Trim(),
            Message = request.Message.Trim(),
            Status = "Open",
            CreatedAt = now,
            ResolvedAt = null
        };

        query.StatusHistories.Add(new QueryStatusHistory
        {
            FromStatus = null,
            ToStatus = "Open",
            ActorUserId = userId,
            Reason = "Submitted",
            CreatedAt = now
        });

        _dbContext.Queries.Add(query);
        await _dbContext.SaveChangesAsync();

        _logger.LogInformation("Đã tiếp nhận câu hỏi hỗ trợ mới (ID: {Id}, Authenticated: {IsAuthenticated})", query.Id, userId.HasValue);
        return await GetQueryByIdAsync(query.Id);
    }

    public async Task<ApiResponse<List<QueryResponse>>> GetAllQueriesAsync(string? status = null, int page = 1, int pageSize = 20)
    {
        page = Math.Max(1, page);
        pageSize = Math.Clamp(pageSize, 1, 100);

        var offset = (long)(page - 1) * pageSize;
        if (offset > int.MaxValue)
        {
            return ApiResponse<List<QueryResponse>>.Fail("Số trang vượt quá giới hạn phân trang.");
        }

        var queryable = _dbContext.Queries
            .AsNoTracking()
            .Include(q => q.Replies)
            .Include(q => q.StatusHistories)
            .AsQueryable();

        if (!string.IsNullOrWhiteSpace(status))
        {
            var normalizedStatus = NormalizeStatusFilter(status);
            if (normalizedStatus == null)
            {
                return ApiResponse<List<QueryResponse>>.Fail("Trạng thái lọc không hợp lệ. Chỉ chấp nhận: Open, InProgress, Resolved.");
            }
            queryable = queryable.Where(q => q.Status == normalizedStatus);
        }

        var queries = await queryable
            .OrderByDescending(q => q.CreatedAt)
            .Skip((int)offset)
            .Take(pageSize)
            .Select(q => MapToResponse(q))
            .ToListAsync();

        return ApiResponse<List<QueryResponse>>.Ok(queries);
    }

    public async Task<QueryInboxPage> GetInboxAsync(string? search, string? status, int page, int pageSize, CancellationToken cancellationToken)
    {
        var queries = _dbContext.Queries.AsNoTracking().Select(q => new
        {
            Ticket = q,
            Bucket = q.Status == "Resolved" ? "resolved" :
                q.Status == "InProgress" || q.Status == "Answered" ? "answered" : "pending"
        });
        var counts = await queries.GroupBy(q => q.Bucket)
            .Select(group => new { Bucket = group.Key, Count = group.Count() })
            .ToDictionaryAsync(row => row.Bucket, row => row.Count, cancellationToken);

        if (status != null) queries = queries.Where(q => q.Bucket == status);
        var tickets = queries.Select(q => q.Ticket);
        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim();
            tickets = tickets.Where(q => q.Email.Contains(term) || q.FullName.Contains(term)
                || q.Subject.Contains(term) || q.Message.Contains(term));
        }

        int totalCount = await tickets.CountAsync(cancellationToken);
        pageSize = Math.Clamp(pageSize, 1, 100);
        page = Math.Clamp(page, 1, Math.Max(1, (int)Math.Ceiling(totalCount / (double)pageSize)));
        var items = await tickets.Include(q => q.Replies).Include(q => q.StatusHistories).AsSplitQuery()
            .OrderByDescending(q => q.CreatedAt).ThenByDescending(q => q.Id)
            .Skip((page - 1) * pageSize).Take(pageSize).ToListAsync(cancellationToken);
        return new QueryInboxPage
        {
            Items = items.Select(MapToResponse).ToList(),
            Page = page,
            PageSize = pageSize,
            TotalCount = totalCount,
            PendingCount = counts.GetValueOrDefault("pending"),
            AnsweredCount = counts.GetValueOrDefault("answered"),
            ResolvedCount = counts.GetValueOrDefault("resolved")
        };
    }

    public async Task<ApiResponse<QueryResponse>> GetQueryByIdAsync(int id)
    {
        var query = await _dbContext.Queries
            .AsNoTracking()
            .Include(q => q.Replies)
            .Include(q => q.StatusHistories)
            .FirstOrDefaultAsync(q => q.Id == id);

        if (query == null)
        {
            return ApiResponse<QueryResponse>.Fail("Không tìm thấy câu hỏi hoặc yêu cầu hỗ trợ.");
        }

        return ApiResponse<QueryResponse>.Ok(MapToResponse(query));
    }

    public async Task<ApiResponse<List<QueryResponse>>> GetUserQueriesAsync(Guid userId)
    {
        var queries = await _dbContext.Queries
            .AsNoTracking()
            .Include(q => q.Replies)
            .Include(q => q.StatusHistories)
            .Where(q => q.UserId == userId)
            .OrderByDescending(q => q.CreatedAt)
            .Select(q => MapToResponse(q))
            .ToListAsync();

        return ApiResponse<List<QueryResponse>>.Ok(queries);
    }

    public async Task<ApiResponse<QueryResponse>> ReplyToQueryAsync(int id, ReplyQueryRequest request, Guid responderUserId)
    {
        var query = await _dbContext.Queries
            .Include(q => q.Replies)
            .Include(q => q.StatusHistories)
            .FirstOrDefaultAsync(q => q.Id == id);

        if (query == null)
        {
            return ApiResponse<QueryResponse>.Fail("Không tìm thấy câu hỏi cần phản hồi.");
        }

        var now = DateTime.UtcNow;
        var previousStatus = query.Status;
        var nextStatus = request.MarkAsResolved ? "Resolved" : "InProgress";

        var reply = new QueryReply
        {
            QueryId = id,
            ResponderUserId = responderUserId,
            ReplyMessage = request.ReplyMessage.Trim(),
            CreatedAt = now
        };

        query.Replies.Add(reply);
        query.Status = nextStatus;
        query.ResolvedAt = request.MarkAsResolved ? now : null;

        if (!string.Equals(previousStatus, nextStatus, StringComparison.Ordinal))
        {
            query.StatusHistories.Add(new QueryStatusHistory
            {
                QueryId = id,
                FromStatus = previousStatus,
                ToStatus = nextStatus,
                ActorUserId = responderUserId,
                Reason = request.MarkAsResolved ? "Admin replied and resolved" : "Admin replied (in progress)",
                CreatedAt = now
            });
        }

        // Đưa QueryRepliedEvent vào Transactional Outbox cùng transaction SQL với QueryReply
        await _notificationClient.SendQueryReplyEmailAsync(
            query.Email,
            query.FullName,
            query.Subject,
            reply.ReplyMessage);

        if (!await SaveDecisionAsync(query)) return DecisionConflict();

        _logger.LogInformation("Admin {AdminId} đã phản hồi câu hỏi ID {QueryId}. Trạng thái: {Status}", responderUserId, id, query.Status);

        return await GetQueryByIdAsync(id);
    }

    public async Task<ApiResponse<QueryResponse>> ReopenQueryAsync(int id, Guid adminUserId, string? reason = null)
    {
        var query = await _dbContext.Queries
            .Include(q => q.StatusHistories)
            .FirstOrDefaultAsync(q => q.Id == id);

        if (query == null)
        {
            return ApiResponse<QueryResponse>.Fail("Không tìm thấy câu hỏi cần mở lại.");
        }

        if (!string.Equals(query.Status, "Resolved", StringComparison.OrdinalIgnoreCase))
        {
            return ApiResponse<QueryResponse>.Fail("Chỉ có thể mở lại câu hỏi đang ở trạng thái Resolved.");
        }

        var now = DateTime.UtcNow;
        var previousStatus = query.Status;
        query.Status = "InProgress";
        query.ResolvedAt = null;

        query.StatusHistories.Add(new QueryStatusHistory
        {
            QueryId = id,
            FromStatus = previousStatus,
            ToStatus = "InProgress",
            ActorUserId = adminUserId,
            Reason = string.IsNullOrWhiteSpace(reason) ? "Admin reopened query" : reason.Trim(),
            CreatedAt = now
        });

        if (!await SaveDecisionAsync(query)) return DecisionConflict();

        _logger.LogInformation("Admin {AdminId} đã mở lại câu hỏi ID {QueryId}.", adminUserId, id);
        return await GetQueryByIdAsync(id);
    }

    private async Task<bool> SaveDecisionAsync(Query query)
    {
        // Even a reply that keeps InProgress must check for a concurrent resolution.
        _dbContext.Entry(query).Property(q => q.Status).IsModified = true;
        try
        {
            await _dbContext.SaveChangesAsync();
            return true;
        }
        catch (DbUpdateConcurrencyException)
        {
            _dbContext.ChangeTracker.Clear();
            return false;
        }
    }

    private static ApiResponse<QueryResponse> DecisionConflict() =>
        ApiResponse<QueryResponse>.Fail("Trạng thái câu hỏi đã thay đổi. Vui lòng tải lại trước khi xử lý.");

    private static string? NormalizeStatusFilter(string status)
    {
        var trimmed = status.Trim();
        return AllowedStatuses.FirstOrDefault(s => string.Equals(s, trimmed, StringComparison.OrdinalIgnoreCase));
    }

    private static QueryResponse MapToResponse(Query q)
    {
        return new QueryResponse
        {
            Id = q.Id,
            UserId = q.UserId,
            FullName = q.FullName,
            Email = q.Email,
            Phone = q.Phone,
            Subject = q.Subject,
            Message = q.Message,
            Status = q.Status,
            CreatedAt = q.CreatedAt,
            ResolvedAt = q.ResolvedAt,
            Replies = q.Replies
                .OrderBy(r => r.CreatedAt)
                .Select(r => new QueryReplyResponse
                {
                    Id = r.Id,
                    QueryId = r.QueryId,
                    ResponderUserId = r.ResponderUserId,
                    ReplyMessage = r.ReplyMessage,
                    CreatedAt = r.CreatedAt
                }).ToList(),
            StatusHistories = q.StatusHistories
                .OrderBy(h => h.CreatedAt)
                .Select(h => new QueryStatusHistoryResponse
                {
                    Id = h.Id,
                    QueryId = h.QueryId,
                    FromStatus = h.FromStatus,
                    ToStatus = h.ToStatus,
                    ActorUserId = h.ActorUserId,
                    Reason = h.Reason,
                    CreatedAt = h.CreatedAt
                }).ToList()
        };
    }
}
