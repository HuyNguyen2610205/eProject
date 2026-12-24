using System.Globalization;
using System.Text.Json;
using GiveAid.Shared.RateLimiting;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace GiveAid.Shared;

/// <summary>
/// Middleware bắt toàn bộ ngoại lệ chưa xử lý và trả về ApiResponse chuẩn.
/// Dùng chung cho tất cả các service (đăng ký đầu pipeline).
/// </summary>
public class GlobalExceptionHandlerMiddleware
{
    private readonly RequestDelegate _next;
    private readonly ILogger<GlobalExceptionHandlerMiddleware> _logger;
    private readonly IHostEnvironment _env;

    public GlobalExceptionHandlerMiddleware(
        RequestDelegate next,
        ILogger<GlobalExceptionHandlerMiddleware> logger,
        IHostEnvironment env)
    {
        _next = next;
        _logger = logger;
        _env = env;
    }

    public async Task InvokeAsync(HttpContext context)
    {
        try
        {
            await _next(context);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Đã xảy ra ngoại lệ chưa được xử lý: {Message}", ex.Message);
            await HandleExceptionAsync(context, ex);
        }
    }

    private async Task HandleExceptionAsync(HttpContext context, Exception exception)
    {
        context.Response.ContentType = "application/json";

        if (exception is DistributedRateLimiterUnavailableException)
        {
            context.Response.StatusCode = StatusCodes.Status503ServiceUnavailable;
            context.Response.Headers.RetryAfter = "5";
            var unavailableResponse = ApiResponse<object>.Fail(
                "Hệ thống giới hạn truy cập tạm thời gián đoạn. Vui lòng thử lại sau ít giây.",
                new List<string> { "SERVICE_UNAVAILABLE" });
            var unavailableJson = JsonSerializer.Serialize(
                unavailableResponse,
                new JsonSerializerOptions { PropertyNamingPolicy = JsonNamingPolicy.CamelCase });
            await context.Response.WriteAsync(unavailableJson);
            return;
        }

        context.Response.StatusCode = StatusCodes.Status500InternalServerError;

        var message = "Đã xảy ra lỗi hệ thống, vui lòng thử lại sau.";
        List<string>? errors = null;

        if (_env.IsDevelopment())
        {
            message = exception.Message;
            errors = new List<string>
            {
                exception.GetType().FullName ?? "UnknownException",
                exception.StackTrace ?? string.Empty
            };
        }

        var response = ApiResponse<object>.Fail(message, errors);
        var jsonOptions = new JsonSerializerOptions
        {
            PropertyNamingPolicy = JsonNamingPolicy.CamelCase
        };

        await context.Response.WriteAsync(JsonSerializer.Serialize(response, jsonOptions));
    }
}
