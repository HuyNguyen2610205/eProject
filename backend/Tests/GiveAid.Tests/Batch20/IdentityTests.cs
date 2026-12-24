using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using GiveAid.Shared;
using Identity.Api.Configurations;
using Identity.Api.Data.Entities;
using Identity.Api.Migrations;
using Identity.Api.Services.Implementations;
using Microsoft.EntityFrameworkCore.Migrations;
using Microsoft.EntityFrameworkCore.Migrations.Operations;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;

namespace GiveAid.Tests.Batch20;

public class IdentityTests
{
    // Inspect EF operations without executing SQL or opening a connection.
    [Fact]
    public void B20_044_UserRolePairsHaveCompositeKeyAndBothParentConstraints()
    {
        var tables = new InitialIdentityMigration().UpOperations.OfType<CreateTableOperation>();
        var links = tables.Single(t => t.Name == "AspNetUserRoles");
        Assert.Equal(new[] { "UserId", "RoleId" }, links.PrimaryKey!.Columns);
        Assert.Equal(2, links.ForeignKeys.Count);
        foreach (var (column, parent) in new[] { ("UserId", "AspNetUsers"), ("RoleId", "AspNetRoles") })
        {
            var link = links.ForeignKeys.Single(f => f.PrincipalTable == parent);
            Assert.Equal(column, Assert.Single(link.Columns));
            Assert.Equal("Id", Assert.Single(link.PrincipalColumns!));
            Assert.Equal(ReferentialAction.Cascade, link.OnDelete);
        }
    }

    [Fact]
    public void B20_045_RefreshTokenRequiresUniqueValueAndAccountOwner()
    {
        var operations = new InitialIdentityMigration().UpOperations;
        var table = operations.OfType<CreateTableOperation>().Single(t => t.Name == "RefreshTokens");
        Assert.False(table.Columns.Single(c => c.Name == "Token").IsNullable);
        Assert.False(table.Columns.Single(c => c.Name == "UserId").IsNullable);
        Assert.Contains(table.ForeignKeys, f => f.PrincipalTable == "AspNetUsers" && f.Columns.SequenceEqual(new[] { "UserId" }));
        Assert.Contains(operations.OfType<CreateIndexOperation>(), i =>
            i.Table == table.Name && i.IsUnique && i.Columns.SequenceEqual(new[] { "Token" }));
    }

    [Fact]
    public void B20_046_RollbackDropsEveryChildBeforeItsParent()
    {
        var migration = new InitialIdentityMigration();
        var tables = migration.UpOperations.OfType<CreateTableOperation>().ToList();
        var drops = migration.DownOperations.OfType<DropTableOperation>().Select(d => d.Name).ToList();
        Assert.NotEmpty(tables);
        Assert.Equal(tables.Select(t => t.Name).Order(), drops.Order());
        foreach (var table in tables)
            foreach (var key in table.ForeignKeys)
                Assert.True(drops.IndexOf(table.Name) < drops.IndexOf(key.PrincipalTable), table.Name);
    }

    private static JwtOptions TestOptions() => new()
    {
        Secret = "B20-test-only-signing-material-for-in-memory-token-tests",
        Issuer = "test-issuer", Audience = "test-client", AccessTokenExpirationMinutes = 10
    };

    [Fact]
    public void B20_047_ExpiredAccessTokenRetainsSubjectAndSessionForRefresh()
    {
        using var db = UnitTestIdentityHelpers.CreateIdentityDb();
        var options = TestOptions();
        var service = new TokenService(Options.Create(options), db);
        var subject = Guid.NewGuid().ToString();
        var jwt = new JwtSecurityToken(options.Issuer, options.Audience,
            new[] { new Claim("sub", subject), new Claim("jti", "expired-session") },
            DateTime.UtcNow.AddHours(-2), DateTime.UtcNow.AddHours(-1),
            new SigningCredentials(new SymmetricSecurityKey(System.Text.Encoding.UTF8.GetBytes(options.Secret)), SecurityAlgorithms.HmacSha256));
        var principal = service.GetPrincipalFromExpiredToken(new JwtSecurityTokenHandler().WriteToken(jwt));
        Assert.NotNull(principal);
        Assert.Equal(subject, principal.FindFirst(ClaimTypes.NameIdentifier)?.Value);
        Assert.Equal("expired-session", principal.FindFirst("jti")?.Value);
    }

    [Fact]
    public async Task B20_048_RefreshReaderRejectsTokenIssuedForAnotherClient()
    {
        using var db = UnitTestIdentityHelpers.CreateIdentityDb();
        var sender = new TokenService(Options.Create(TestOptions()), db);
        var user = new ApplicationUser { Id = Guid.NewGuid(), Email = "member@example.test", UserName = "Member", FullName = "Member" };
        var (token, _, _) = await sender.GenerateAccessTokenAsync(user, new[] { "User" });
        Assert.NotNull(sender.GetPrincipalFromExpiredToken(token));
        var options = TestOptions();
        options.Audience = "different-client";
        Assert.Null(new TokenService(Options.Create(options), db).GetPrincipalFromExpiredToken(token));
    }

    [Fact]
    public void B20_049_PasswordGuidanceNamesEachUnsatisfiedPolicyInVietnamese()
    {
        var errors = new VietnameseIdentityErrorDescriber();
        var requirements = new[]
        {
            (errors.PasswordTooShort(13), "13"), (errors.PasswordRequiresDigit(), "chữ số"),
            (errors.PasswordRequiresNonAlphanumeric(), "đặc biệt"), (errors.PasswordRequiresLower(), "thường"),
            (errors.PasswordRequiresUpper(), "hoa")
        };
        Assert.Equal(requirements.Length, requirements.Select(x => x.Item1.Code).Distinct().Count());
        foreach (var (error, hint) in requirements) Assert.Contains(hint, error.Description);
    }

    [Fact]
    public void B20_050_RoleErrorsDistinguishInvalidDuplicateAndMembershipConflicts()
    {
        var errors = new VietnameseIdentityErrorDescriber();
        var cases = new[]
        {
            (errors.InvalidRoleName("Reviewer"), "InvalidRoleName", "không hợp lệ"),
            (errors.DuplicateRoleName("Reviewer"), "DuplicateRoleName", "đã tồn tại"),
            (errors.UserAlreadyInRole("Reviewer"), "UserAlreadyInRole", "đã được gán"),
            (errors.UserNotInRole("Reviewer"), "UserNotInRole", "chưa được gán")
        };
        foreach (var (error, code, reason) in cases)
        {
            Assert.Equal(code, error.Code);
            Assert.Contains("Reviewer", error.Description);
            Assert.Contains(reason, error.Description);
        }
    }
}
