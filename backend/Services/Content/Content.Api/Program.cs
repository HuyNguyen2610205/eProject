using Content.Api.Data;
using Content.Api.Services.Implementations;
using Content.Api.Services.Interfaces;
using GiveAid.Shared;
using Microsoft.EntityFrameworkCore;
using Scalar.AspNetCore;

var builder = WebApplication.CreateBuilder(args);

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

// 3. Đăng ký Domain Services & Typed HttpClient
builder.Services.AddScoped<INgoService, NgoService>();
builder.Services.AddScoped<IProgrammeService, ProgrammeService>();
builder.Services.AddScoped<IContentCmsService, ContentCmsService>();
builder.Services.AddScoped<IQueryService, QueryService>();

var notificationServiceUrl = builder.Configuration["ServiceUrls:NotificationService"] ?? "http://localhost:5121";
var internalSecret = builder.Configuration["InternalSecret"]
    ?? throw new InvalidOperationException("InternalSecret chưa được cấu hình (user-secrets/env).");
builder.Services.AddHttpClient<INotificationClient, NotificationClient>(client =>
{
    client.BaseAddress = new Uri(notificationServiceUrl.TrimEnd('/') + "/");
    client.Timeout = TimeSpan.FromSeconds(5);
    client.DefaultRequestHeaders.Add("X-Internal-Secret", internalSecret);
})
.AddStandardResilienceHandler();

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

// 5. Cấu hình Controllers & OpenAPI
builder.Services.AddControllers();
builder.Services.AddOpenApi();

var app = builder.Build();

// Configure the HTTP request pipeline.
if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
    app.MapScalarApiReference();
}

app.UseCors("Frontend");

app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();

app.Run();
