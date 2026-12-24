using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.IdentityModel.Tokens;

namespace GiveAid.Shared;

public static class JwtBearerServiceCollectionExtensions
{
    /// <summary>
    /// Cấu hình JWT Bearer Authentication chuẩn dùng chung cho các service.
    /// Secret bắt buộc đọc từ cấu hình (user-secrets/env); thiếu sẽ nổ lúc khởi động.
    /// </summary>
    public static IServiceCollection AddStandardJwtBearer(this IServiceCollection services, IConfiguration configuration)
    {
        var jwtOptions = configuration.GetSection(JwtOptions.SectionName).Get<JwtOptions>()
            ?? throw new InvalidOperationException("JwtOptions chưa được cấu hình.");
        if (string.IsNullOrWhiteSpace(jwtOptions.Secret))
            throw new InvalidOperationException("JwtOptions:Secret chưa được cấu hình (user-secrets/env).");

        var secretKey = System.Text.Encoding.UTF8.GetBytes(jwtOptions.Secret);

        services.AddAuthentication(options =>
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
                IssuerSigningKey = new SymmetricSecurityKey(secretKey),
                ValidateIssuer = true,
                ValidIssuer = jwtOptions.Issuer,
                ValidateAudience = true,
                ValidAudience = jwtOptions.Audience,
                ValidateLifetime = true,
                ClockSkew = TimeSpan.Zero
            };
        });

        return services;
    }
}
