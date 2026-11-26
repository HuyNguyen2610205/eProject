using MassTransit;
using Notification.Api.Configurations;
using Notification.Api.Consumers;
using Notification.Api.Middlewares;
using Notification.Api.Services.Implementations;
using Notification.Api.Services.Interfaces;
using Scalar.AspNetCore;

var builder = WebApplication.CreateBuilder(args);

// 1. Cấu hình SmtpOptions từ appsettings.json
builder.Services.Configure<SmtpOptions>(builder.Configuration.GetSection(SmtpOptions.SectionName));

// 2. Đăng ký EmailSender Service
builder.Services.AddScoped<IEmailSender, MailKitEmailSender>();

// 3. Đăng ký MassTransit + RabbitMQ Consumers (Event-Driven Decoupling)
builder.Services.AddGiveAidRabbitMq(
    builder.Configuration,
    configureBus: x =>
    {
        x.AddConsumers(typeof(UserRegisteredVerificationConsumer).Assembly);
    },
    configureRabbitMq: (cfg, _) =>
    {
        cfg.UseMessageRetry(r => r.Exponential(
            3,
            TimeSpan.FromSeconds(2),
            TimeSpan.FromSeconds(15),
            TimeSpan.FromSeconds(3)));
    });

// 4. Đăng ký Controllers, HealthChecks & OpenAPI
builder.Services.AddControllers();
builder.Services.AddHealthChecks();
builder.Services.AddOpenApi();

var app = builder.Build();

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
