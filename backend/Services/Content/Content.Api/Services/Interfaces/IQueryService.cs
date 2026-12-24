using Content.Api.DTOs;

namespace Content.Api.Services.Interfaces;

public interface IQueryService
{
    Task<ApiResponse<QueryResponse>> SubmitQueryAsync(CreateQueryRequest request, Guid? userId = null);
    Task<ApiResponse<List<QueryResponse>>> GetAllQueriesAsync(string? status = null, int page = 1, int pageSize = 20);
    Task<QueryInboxPage> GetInboxAsync(string? search, string? status, int page, int pageSize, CancellationToken cancellationToken);
    Task<ApiResponse<QueryResponse>> GetQueryByIdAsync(int id);
    Task<ApiResponse<List<QueryResponse>>> GetUserQueriesAsync(Guid userId);
    Task<ApiResponse<QueryResponse>> ReplyToQueryAsync(int id, ReplyQueryRequest request, Guid responderUserId);
    Task<ApiResponse<QueryResponse>> ReopenQueryAsync(int id, Guid adminUserId, string? reason = null);
}
