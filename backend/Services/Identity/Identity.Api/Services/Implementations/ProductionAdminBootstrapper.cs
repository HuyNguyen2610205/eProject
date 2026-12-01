using Identity.Api.Data.Entities;
using Microsoft.AspNetCore.Identity;

namespace Identity.Api.Services.Implementations;

/// <summary>
/// Quy trình bootstrap tài khoản Admin ban đầu một lần cho Staging/Production từ secret/env (F-01).
/// Không dùng mật khẩu mặc định, không xóa/ghi đè Admin hiện hữu và không ghi secret ra log.
/// </summary>
public static class ProductionAdminBootstrapper
{
    public const string DefaultDemoAdminEmail = "admin@eproject.com";

    public static async Task<int> BootstrapAsync(
        IServiceProvider serviceProvider,
        IConfiguration configuration,
        IHostEnvironment environment,
        ILogger logger,
        CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();

        var email = ResolveSetting(configuration, "BootstrapAdmin:Email", "BOOTSTRAP_ADMIN_EMAIL");
        var password = ResolveSetting(configuration, "BootstrapAdmin:Password", "BOOTSTRAP_ADMIN_PASSWORD");
        var fullName = ResolveSetting(configuration, "BootstrapAdmin:FullName", "BOOTSTRAP_ADMIN_FULLNAME");
        if (string.IsNullOrWhiteSpace(fullName))
        {
            fullName = "System Administrator";
        }

        if (string.IsNullOrWhiteSpace(email) || string.IsNullOrWhiteSpace(password))
        {
            logger.LogError(
                "Bootstrap Admin thất bại: Bắt buộc cung cấp BOOTSTRAP_ADMIN_EMAIL và BOOTSTRAP_ADMIN_PASSWORD qua biến môi trường/Secret Manager.");
            return 1;
        }

        var cleanEmail = email.Trim();
        if (!environment.IsDevelopment() &&
            string.Equals(cleanEmail, DefaultDemoAdminEmail, StringComparison.OrdinalIgnoreCase))
        {
            logger.LogError(
                "Bootstrap Admin bị từ chối: Không được phép tạo tài khoản demo mặc định ngoài môi trường Development.");
            return 1;
        }

        var userManager = serviceProvider.GetRequiredService<UserManager<ApplicationUser>>();
        var roleManager = serviceProvider.GetRequiredService<RoleManager<ApplicationRole>>();

        if (!await roleManager.RoleExistsAsync("Admin"))
        {
            logger.LogError("Bootstrap Admin thất bại: Vai trò 'Admin' chưa tồn tại trong IdentityDb.");
            return 1;
        }

        var existing = await userManager.FindByEmailAsync(cleanEmail);
        if (existing != null)
        {
            if (!await userManager.IsInRoleAsync(existing, "Admin"))
            {
                var roleAdd = await userManager.AddToRoleAsync(existing, "Admin");
                if (!roleAdd.Succeeded)
                {
                    logger.LogError("Bootstrap Admin thất bại khi gán vai trò Admin cho UserId {UserId}.", existing.Id);
                    return 1;
                }
            }

            // Giữ nguyên mật khẩu/trạng thái của tài khoản hiện hữu (F-01 mục 8: không xóa hoặc ghi đè tùy tiện)
            logger.LogInformation("Bootstrap Admin bỏ qua tạo mới vì tài khoản đã tồn tại (UserId={UserId}).", existing.Id);
            return 0;
        }

        var adminUser = new ApplicationUser
        {
            Id = Guid.NewGuid(),
            UserName = cleanEmail,
            Email = cleanEmail,
            FullName = fullName.Trim(),
            EmailConfirmed = true,
            IsActive = true,
            LockoutEnabled = true,
            CreatedAt = DateTime.UtcNow
        };

        var createResult = await userManager.CreateAsync(adminUser, password);
        if (!createResult.Succeeded)
        {
            var errorCodes = string.Join(", ", createResult.Errors.Select(e => e.Code));
            logger.LogError("Bootstrap Admin thất bại khi tạo tài khoản: {ErrorCodes}.", errorCodes);
            return 1;
        }

        var addRoleResult = await userManager.AddToRoleAsync(adminUser, "Admin");
        if (!addRoleResult.Succeeded)
        {
            logger.LogError("Bootstrap Admin thất bại khi gán vai trò Admin cho UserId {UserId}.", adminUser.Id);
            return 1;
        }

        logger.LogInformation(
            "Bootstrap Admin hoàn tất cho môi trường {Environment} (UserId={UserId}).",
            environment.EnvironmentName,
            adminUser.Id);
        return 0;
    }

    private static string? ResolveSetting(IConfiguration configuration, string configKey, string envKey)
    {
        var configured = configuration[configKey];
        if (!string.IsNullOrWhiteSpace(configured))
        {
            return configured;
        }

        return configuration[envKey];
    }
}
