using Donation.Api.Data;
using Donation.Api.Services.Implementations;
using Donation.Api.Services.Interfaces;
using MassTransit;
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
              .AllowAnyMethod();
    });
});

// 5. Cấu hình Controllers, HealthChecks & OpenAPI
builder.Services.AddControllers();
builder.Services.AddHealthChecks();
builder.Services.AddOpenApi();

var app = builder.Build();

// 6. Cấu hình HTTP Pipeline
app.UseMiddleware<GlobalExceptionHandlerMiddleware>();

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

app.MapHealthChecks("/health");
app.MapControllers();

app.Run();
