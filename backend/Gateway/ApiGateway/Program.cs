using System.Security.Claims;
using System.Text;
using System.Text.Json;
using System.Threading.RateLimiting;
using GiveAid.Shared;
using GiveAid.Shared.RateLimiting;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.IdentityModel.Tokens;
using Yarp.ReverseProxy.Transforms;

var builder = WebApplication.CreateBuilder(args);

// 1. Cấu hình xác thực JWT tập trung tại Gateway
var jwtSecret = builder.Configuration["JwtOptions:Secret"] 
    ?? throw new InvalidOperationException("JwtOptions:Secret is not configured.");
var jwtIssuer = builder.Configuration["JwtOptions:Issuer"];
var jwtAudience = builder.Configuration["JwtOptions:Audience"];
var key = Encoding.UTF8.GetBytes(jwtSecret);

builder.Services.AddAuthentication(options =>
{
    options.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
    options.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
})
.AddJwtBearer(options =>
{
    options.RequireHttpsMetadata = false;
    options.SaveToken = true;
    options.TokenValidationParameters = new TokenValidationParameters
    {
        ValidateIssuerSigningKey = true,
        IssuerSigningKey = new SymmetricSecurityKey(key),
        ValidateIssuer = !string.IsNullOrEmpty(jwtIssuer),
        ValidIssuer = jwtIssuer,
        ValidateAudience = !string.IsNullOrEmpty(jwtAudience),
        ValidAudience = jwtAudience,
        ValidateLifetime = true,
        ClockSkew = TimeSpan.Zero
    };

    options.Events = new JwtBearerEvents
    {
        OnChallenge = async context =>
        {
            context.HandleResponse();
            context.Response.StatusCode = StatusCodes.Status401Unauthorized;
            context.Response.ContentType = "application/json";

            var payload = new
            {
                success = false,
                message = "Gateway: Bạn chưa đăng nhập hoặc token không hợp lệ / đã hết hạn.",
                errors = new[] { "Unauthorized" }
            };
            await context.Response.WriteAsync(JsonSerializer.Serialize(payload));
        },
        OnForbidden = async context =>
        {
            context.Response.StatusCode = StatusCodes.Status403Forbidden;
            context.Response.ContentType = "application/json";

            var payload = new
            {
                success = false,
                message = "Gateway: Bạn không có quyền truy cập tài nguyên này.",
                errors = new[] { "Forbidden" }
            };
            await context.Response.WriteAsync(JsonSerializer.Serialize(payload));
        }
    };
});

// 2. Chính sách phân quyền tại Gateway
builder.Services.AddAuthorization(options =>
{
    options.AddPolicy("AuthenticatedUser", policy => policy.RequireAuthenticatedUser());
    options.AddPolicy("AdminOnly", policy => policy.RequireRole("Admin"));
    options.AddPolicy("PhilanthropistOrAdmin", policy => policy.RequireRole("Philanthropist", "Admin"));
});

// 3. Cấu hình YARP Reverse Proxy với Request Transforms (Mô hình 1: Gắn Header nội bộ)
builder.Services.AddReverseProxy()
    .LoadFromConfig(builder.Configuration.GetSection("ReverseProxy"))
    .AddTransforms(builderContext =>
    {
        builderContext.AddRequestTransform(transformContext =>
        {
            // Luôn loại bỏ các Header nội bộ giả mạo từ client bên ngoài (Chống Header Injection/Spoofing)
            transformContext.ProxyRequest.Headers.Remove("X-User-Id");
            transformContext.ProxyRequest.Headers.Remove("X-User-Email");
            transformContext.ProxyRequest.Headers.Remove("X-User-Roles");
            transformContext.ProxyRequest.Headers.Remove("X-User-Permissions");

            var user = transformContext.HttpContext.User;
            if (user.Identity?.IsAuthenticated == true)
            {
                // Trích xuất UserId
                var userId = user.FindFirst(ClaimTypes.NameIdentifier)?.Value 
                          ?? user.FindFirst("sub")?.Value;
                if (!string.IsNullOrEmpty(userId))
                {
                    transformContext.ProxyRequest.Headers.Add("X-User-Id", userId);
                }

                // Trích xuất Email
                var email = user.FindFirst(ClaimTypes.Email)?.Value 
                         ?? user.FindFirst("email")?.Value;
                if (!string.IsNullOrEmpty(email))
                {
                    transformContext.ProxyRequest.Headers.Add("X-User-Email", email);
                }

                // Trích xuất Roles
                var roles = user.FindAll(ClaimTypes.Role).Select(c => c.Value).ToList();
                if (roles.Count > 0)
                {
                    transformContext.ProxyRequest.Headers.Add("X-User-Roles", string.Join(",", roles));
                }

                // Trích xuất Permissions
                var permissions = user.FindAll("permission").Select(c => c.Value).ToList();
                if (permissions.Count > 0)
                {
                    transformContext.ProxyRequest.Headers.Add("X-User-Permissions", string.Join(",", permissions));
                }
            }

            return ValueTask.CompletedTask;
        });
    });

// 4. OpenAPI / Swagger cho Gateway
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

// 5. Distributed Rate Limiting (Redis-backed qua GiveAid.Shared khi cấu hình Redis, fallback In-Memory single-instance Dev)
builder.Services.AddGiveAidDistributedRateLimiting(builder.Configuration);
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.OnRejected = (context, cancellationToken) =>
        DistributedRateLimitingServiceCollectionExtensions.WriteRateLimitRejectedResponseAsync(
            context,
            "Bạn gửi yêu cầu quá nhanh. Vui lòng thử lại sau ít phút.",
            cancellationToken: cancellationToken);

    options.AddPolicy("auth-limit", httpContext =>
    {
        var store = httpContext.RequestServices.GetRequiredService<IDistributedFixedWindowStore>();
        var partitionKey = $"ip:{httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown"}";
        return DistributedRateLimitingServiceCollectionExtensions.CreateDistributedFixedWindowPartition(
            "gateway-auth",
            partitionKey,
            store,
            builder.Configuration.GetValue<int?>("RateLimiting:AuthPermitLimit") ?? 20,
            TimeSpan.FromMinutes(builder.Configuration.GetValue<int?>("RateLimiting:AuthWindowMinutes") ?? 1));
    });

    options.AddPolicy("email-action-limit", httpContext =>
    {
        var store = httpContext.RequestServices.GetRequiredService<IDistributedFixedWindowStore>();
        var partitionKey = $"ip:{httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown"}";
        return DistributedRateLimitingServiceCollectionExtensions.CreateDistributedFixedWindowPartition(
            "gateway-email-action",
            partitionKey,
            store,
            builder.Configuration.GetValue<int?>("RateLimiting:EmailActionPermitLimit") ?? 3,
            TimeSpan.FromMinutes(builder.Configuration.GetValue<int?>("RateLimiting:EmailActionWindowMinutes") ?? 5));
    });

    options.AddPolicy("tracking-limit", httpContext =>
    {
        var store = httpContext.RequestServices.GetRequiredService<IDistributedFixedWindowStore>();
        var partitionKey = $"ip:{httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown"}";
        return DistributedRateLimitingServiceCollectionExtensions.CreateDistributedFixedWindowPartition(
            "gateway-tracking",
            partitionKey,
            store,
            builder.Configuration.GetValue<int?>("RateLimiting:TrackingPermitLimit") ?? 10,
            TimeSpan.FromMinutes(builder.Configuration.GetValue<int?>("RateLimiting:TrackingWindowMinutes") ?? 1));
    });

    options.AddPolicy("general-limit", httpContext =>
    {
        var store = httpContext.RequestServices.GetRequiredService<IDistributedFixedWindowStore>();
        var partitionKey = $"ip:{httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown"}";
        return DistributedRateLimitingServiceCollectionExtensions.CreateDistributedFixedWindowPartition(
            "gateway-general",
            partitionKey,
            store,
            builder.Environment.IsDevelopment()
                ? builder.Configuration.GetValue<int?>("RateLimiting:GeneralPermitLimit") ?? 120
                : 120,
            TimeSpan.FromMinutes(1));
    });

    options.AddPolicy("query-submit-limit", httpContext =>
    {
        var store = httpContext.RequestServices.GetRequiredService<IDistributedFixedWindowStore>();
        var partitionKey = $"ip:{httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown"}";
        return DistributedRateLimitingServiceCollectionExtensions.CreateDistributedFixedWindowPartition(
            "gateway-query-submit",
            partitionKey,
            store,
            builder.Configuration.GetValue<int?>("RateLimiting:QuerySubmitPermitLimit") ?? 5,
            TimeSpan.FromMinutes(builder.Configuration.GetValue<int?>("RateLimiting:QuerySubmitWindowMinutes") ?? 1));
    });
});

// 6. CORS — chỉ cho phép frontend origin cụ thể và AllowCredentials cho HttpOnly Cookie
var allowedOrigins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>()
    ?? ["http://localhost:5173", "http://127.0.0.1:5173"];
builder.Services.AddCors(options =>
{
    options.AddPolicy("Frontend", policy =>
    {
        policy.WithOrigins(allowedOrigins)
              .AllowAnyHeader()
              .AllowAnyMethod()
              .WithExposedHeaders("Retry-After")
              .AllowCredentials();
    });
});

var app = builder.Build();

app.UseMiddleware<GlobalExceptionHandlerMiddleware>();

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

app.UseCors("Frontend");

if (!app.Environment.IsDevelopment() || !string.IsNullOrEmpty(app.Configuration["HTTPS_PORT"]) ||
    app.Configuration["urls"]?.Contains("https://", StringComparison.OrdinalIgnoreCase) == true)
{
    app.UseHttpsRedirection();
}

// Kích hoạt Middleware Xác thực & Phân quyền
app.UseAuthentication();
app.UseAuthorization();

// Endpoint kiểm tra sức khỏe của Gateway
app.MapGet("/health", () => Results.Ok(new
{
    status = "Healthy",
    service = "ApiGateway",
    timestamp = DateTime.UtcNow
}));

// Định tuyến YARP kèm Rate Limiting
app.UseRateLimiter();
app.MapReverseProxy();

app.Run();

public partial class Program { }
