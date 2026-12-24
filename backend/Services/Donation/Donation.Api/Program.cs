using System.Text.Json;
using Donation.Api.Data;
using Donation.Api.Services.Implementations;
using Donation.Api.Services.Interfaces;
using GiveAid.Shared;
using GiveAid.Shared.RateLimiting;
using MassTransit;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Scalar.AspNetCore;
using Serilog;

var builder = WebApplication.CreateBuilder(args);

// 0. Cấu hình Serilog
Log.Logger = new LoggerConfiguration()
    .MinimumLevel.Information()
    .WriteTo.Console()
    .CreateLogger();

builder.Host.UseSerilog();

// 1. Cấu hình Database Context (SQL Server)
var connectionString = builder.Configuration.GetConnectionString("DefaultConnection")
    ?? throw new InvalidOperationException("Chuỗi kết nối 'DefaultConnection' chưa được cấu hình.");

builder.Services.AddDbContext<DonationDbContext>(options =>
    options.UseSqlServer(connectionString));

// 2. Cấu hình JWT Bearer Authentication (dùng chung từ GiveAid.Shared)
builder.Services.AddStandardJwtBearer(builder.Configuration);

builder.Services.AddAuthorization();

// 3. Đăng ký Domain Services & Event Bus (MassTransit + RabbitMQ + EF Core Outbox)
builder.Services.Configure<DonationSecurityOptions>(builder.Configuration.GetSection(DonationSecurityOptions.SectionName));
builder.Services.AddSingleton<IDonationFingerprintHelper, HmacDonationFingerprintHelper>();
builder.Services.AddSingleton<ITransactionCodeGenerator, RandomTransactionCodeGenerator>();
builder.Services.AddScoped<ICauseService, CauseService>();
builder.Services.AddScoped<IDonationService, DonationService>();
builder.Services.AddScoped<INotificationClient, NotificationClient>();

builder.Services.AddGiveAidRabbitMq(
    builder.Configuration,
    configureBus: x =>
    {
        x.AddEntityFrameworkOutbox<DonationDbContext>(o =>
        {
            o.UseSqlServer();
            o.UseBusOutbox();
        });
    });

// 4. Cấu hình CORS — chỉ cho phép frontend origin, không mở AllowAnyOrigin
var allowedOrigins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>() ?? ["http://localhost:5173"];
builder.Services.AddCors(options =>
{
    options.AddPolicy("Frontend", policy =>
    {
        policy.WithOrigins(allowedOrigins)
              .AllowAnyHeader()
              .AllowAnyMethod()
              .WithExposedHeaders("Retry-After");
    });
});

// 5. Cấu hình Controllers, Distributed Rate Limiting, HealthChecks & OpenAPI
var trackingPermitLimit = builder.Configuration.GetValue<int?>("RateLimiting:TrackingPermitLimit") ?? 10;
var trackingWindowMinutes = builder.Configuration.GetValue<int?>("RateLimiting:TrackingWindowMinutes") ?? 1;
builder.Services.AddGiveAidDistributedRateLimiting(builder.Configuration);
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.OnRejected = (context, cancellationToken) =>
        DistributedRateLimitingServiceCollectionExtensions.WriteRateLimitRejectedResponseAsync(
            context,
            "Bạn gửi yêu cầu tra cứu quá nhanh. Vui lòng thử lại sau ít phút.",
            fallbackSeconds: Math.Max(1, trackingWindowMinutes) * 60,
            cancellationToken: cancellationToken);

    options.AddPolicy("tracking-limit", httpContext =>
    {
        var store = httpContext.RequestServices.GetRequiredService<IDistributedFixedWindowStore>();
        var ip = httpContext.Request.Headers["X-Forwarded-For"].FirstOrDefault()?.Split(',')[0].Trim()
                 ?? httpContext.Connection.RemoteIpAddress?.ToString()
                 ?? "unknown";
        var code = httpContext.Request.RouteValues["transactionCode"]?.ToString()?.ToUpperInvariant() ?? "";
        return DistributedRateLimitingServiceCollectionExtensions.CreateDistributedFixedWindowPartition(
            "donation-tracking",
            $"{ip}:{code}",
            store,
            Math.Max(1, trackingPermitLimit),
            TimeSpan.FromMinutes(Math.Max(1, trackingWindowMinutes)));
    });
});

builder.Services.AddControllers();
builder.Services.AddHealthChecks();
builder.Services.AddOpenApi();

var app = builder.Build();

// 6. Cấu hình HTTP Pipeline
app.UseMiddleware<GlobalExceptionHandlerMiddleware>();
app.Use(async (context, next) =>
{
    try
    {
        await next(context);
    }
    catch (SqlException ex) when (ex.Number == CampaignTransaction.LockUnavailableError && !context.Response.HasStarted)
    {
        context.Response.StatusCode = StatusCodes.Status503ServiceUnavailable;
        context.Response.Headers.RetryAfter = "2";
        await context.Response.WriteAsJsonAsync(ApiResponse<object>.Fail("Chiến dịch đang được cập nhật. Vui lòng thử lại."));
    }
});

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
    app.MapScalarApiReference(options =>
    {
        options.WithTitle("Give-AID Donation API Documentation");
        options.WithTheme(ScalarTheme.Moon);
    });
}

app.UseCors("Frontend");
app.UseRouting();

app.UseAuthentication();
app.UseAuthorization();
app.UseRateLimiter();

app.MapHealthChecks("/health");
app.MapControllers();

app.Run();

public partial class Program { }
