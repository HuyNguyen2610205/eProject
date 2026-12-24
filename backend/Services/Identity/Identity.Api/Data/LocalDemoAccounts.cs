using Identity.Api.Data.Entities;
using Microsoft.AspNetCore.Identity;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;

namespace Identity.Api.Data;

internal static class LocalDemoAccounts
{
    public static async Task SeedAsync(IServiceProvider services)
    {
        using var scope = services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppIdentityDbContext>();
        var sql = new SqlConnectionStringBuilder(db.Database.GetConnectionString());
        if (sql.DataSource is not ("localhost" or "localhost,1433" or "127.0.0.1,1433" or "127.0.0.1,15433") || sql.InitialCatalog != "IdentityDb")
            return;

        var users = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
        await using var transaction = await db.Database.BeginTransactionAsync();
        foreach (var (role, id) in new[] {
            ("User", "bc32e6dc-9e11-48f2-995b-05df419acc01"),
            ("Philanthropist", "bc32e6dc-9e11-48f2-995b-05df419acc02"),
            ("Admin", "bc32e6dc-9e11-48f2-995b-05df419acc03")
        })
        {
            var password = Environment.GetEnvironmentVariable($"LOCAL_DEMO_{role.ToUpperInvariant()}");
            if (string.IsNullOrEmpty(password)) continue;
            var email = $"demo.{role.ToLowerInvariant()}@example.com";
            var user = await users.FindByIdAsync(id);
            if (user == null)
            {
                // An existing account with the same email must never acquire demo privileges.
                if (await users.FindByEmailAsync(email) != null) continue;
                user = new ApplicationUser {
                    Id = Guid.Parse(id), UserName = email, Email = email,
                    EmailConfirmed = true, FullName = $"Demo {role}"
                };
                Check(await users.CreateAsync(user, password));
                Check(await users.AddToRoleAsync(user, "User"));
                if (role != "User") Check(await users.AddToRoleAsync(user, role));
            }
            else if (user.Email == email && user.UserName == email && user.IsActive)
            {
                var token = await users.GeneratePasswordResetTokenAsync(user);
                Check(await users.ResetPasswordAsync(user, token, password));
            }
        }
        await transaction.CommitAsync();
    }

    private static void Check(IdentityResult result)
    {
        if (!result.Succeeded)
            throw new InvalidOperationException(string.Join(", ", result.Errors.Select(error => error.Code)));
    }
}
