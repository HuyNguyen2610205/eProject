using GiveAid.Shared;
using MassTransit;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Notification.Api.Configurations;
using Notification.Api.Consumers;
using Notification.Api.Data;
using Notification.Api.Middlewares;
using Notification.Api.Services.Implementations;
using Notification.Api.Services.Interfaces;
using Scalar.AspNetCore;

var builder = WebApplication.CreateBuilder(args);

// 1. Cấu hình SmtpOptions, AppOptions & NotificationDb (R-02 Durable Inbox Store)
builder.Services.Configure<SmtpOptions>(builder.Configuration.GetSection(SmtpOptions.SectionName));
builder.Services.Configure<AppOptions>(builder.Configuration.GetSection(AppOptions.SectionName));
builder.Services.AddOptions<NotificationRetentionOptions>()
    .Bind(builder.Configuration.GetSection(NotificationRetentionOptions.SectionName))
    .ValidateDataAnnotations()
    .Validate(o =>
    {
        var retryOpts = NotificationDeliveryRetryOptions.BindAndValidate(builder.Configuration);
        return o.EnsureExceedsRetryWindow(retryOpts);
    }, "NotificationRetention phải lớn hơn cửa sổ retry/DLQ của MassTransit.")
    .ValidateOnStart();
builder.Services.AddOptions<NotificationDeduplicationOptions>()
    .Bind(builder.Configuration.GetSection(NotificationDeduplicationOptions.SectionName))
    .ValidateDataAnnotations()
    .ValidateOnStart();

var connectionString = builder.Configuration.GetConnectionString("DefaultConnection")
    ?? throw new InvalidOperationException("ConnectionStrings:DefaultConnection (NotificationDb) chưa được cấu hình.");
builder.Services.AddDbContext<NotificationDbContext>(options =>
    options.UseSqlServer(connectionString));

// 2. Đăng ký Durable Deduplication Store (bắt buộc không dùng MemoryCache fallback), Retention Worker & EmailSender
builder.Services.AddScoped<INotificationDeduplicationStore, SqlNotificationDeduplicationStore>();
builder.Services.AddHostedService<ProcessedMessageCleanupService>();
builder.Services.AddScoped<IEmailSender, MailKitEmailSender>();

// 3. Đăng ký MassTransit + RabbitMQ Consumers (retry/backoff cấu hình tập trung trong GiveAid.Shared)
builder.Services.AddGiveAidRabbitMq(
    builder.Configuration,
    configureBus: x =>
    {
        x.AddConsumers(typeof(UserRegisteredVerificationConsumer).Assembly);
    });

// 4. Đăng ký Controllers, HealthChecks & OpenAPI
builder.Services.AddControllers();
builder.Services.AddHealthChecks()
    .AddDbContextCheck<NotificationDbContext>("notification-db");
builder.Services.AddOpenApi();

var app = builder.Build();

if (!app.Environment.IsDevelopment())
{
    using var scope = app.Services.CreateScope();
    var sender = scope.ServiceProvider.GetRequiredService<IEmailSender>();
    if (sender is MailKitEmailSender mailKitSender)
    {
        mailKitSender.ValidateAndResolveSocketOption();
    }
}

// 5. Cấu hình HTTP Pipeline
app.UseMiddleware<GlobalExceptionHandlerMiddleware>();

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
    app.MapScalarApiReference(options =>
    {
        options.WithTitle("Notification API");
        options.WithTheme(ScalarTheme.Moon);
    });
}

app.UseRouting();

// 6. Bảo vệ API nội bộ (chỉ giữ lại cho admin/manual testing nếu cần)
app.UseMiddleware<InternalSecretMiddleware>();

// Map endpoints
app.MapHealthChecks("/health");
app.MapControllers();

app.Run();

public partial class Program { }
