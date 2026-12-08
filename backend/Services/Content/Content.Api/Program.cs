using System.Text.Json;
using Content.Api.Data;
using Content.Api.Services.Implementations;
using Content.Api.Services.Interfaces;
using GiveAid.Shared;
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

// User Secrets trong môi trường Development (bảo mật credentials)
if (builder.Environment.IsDevelopment())
{
    builder.Configuration.AddUserSecrets<Program>(optional: true);
}

// 1. Cấu hình DbContext (ContentDbContext kết nối ContentDb)
var connectionString = builder.Configuration.GetConnectionString("DefaultConnection")
    ?? throw new InvalidOperationException("Chuỗi kết nối 'DefaultConnection' chưa được cấu hình.");

builder.Services.AddDbContext<ContentDbContext>(options =>
    options.UseSqlServer(connectionString));

// 2. Cấu hình JWT Bearer Authentication (dùng chung từ GiveAid.Shared)
builder.Services.AddStandardJwtBearer(builder.Configuration);

builder.Services.AddAuthorization();

// Đăng ký Memory Cache cho NgoService và ProgrammeService
builder.Services.AddMemoryCache();

// 3. Đăng ký Domain Services & Event Bus (MassTransit + RabbitMQ)
builder.Services.AddScoped<INgoService, NgoService>();
builder.Services.AddScoped<IProgrammeService, ProgrammeService>();
builder.Services.AddScoped<IContentCmsService, ContentCmsService>();
builder.Services.AddScoped<IQueryService, QueryService>();
builder.Services.AddScoped<INotificationClient, NotificationClient>();

builder.Services.AddGiveAidRabbitMq(
    builder.Configuration,
    configureBus: x =>
    {
        x.AddEntityFrameworkOutbox<ContentDbContext>(o =>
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

// 5. Cấu hình Controllers, HealthChecks & OpenAPI
builder.Services.AddControllers();
builder.Services.AddHealthChecks();
builder.Services.AddOpenApi();

var app = builder.Build();

app.UseMiddleware<GlobalExceptionHandlerMiddleware>();

// Configure the HTTP request pipeline.
if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
    app.MapScalarApiReference();
}

app.UseCors("Frontend");

app.UseAuthentication();
app.UseAuthorization();

app.MapHealthChecks("/health");
app.MapControllers();

app.Run();

public partial class Program { }
