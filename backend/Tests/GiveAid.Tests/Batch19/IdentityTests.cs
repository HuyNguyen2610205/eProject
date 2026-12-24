using Identity.Api.Data.Entities;
using Identity.Api.Services.Implementations;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging.Abstractions;
using Moq;

namespace GiveAid.Tests.Batch19;

public class IdentityTests
{
    private const string Email = "bootstrap@example.test";
    private readonly Mock<UserManager<ApplicationUser>> users = UnitTestIdentityHelpers.CreateUserManagerMock();
    private readonly Mock<RoleManager<ApplicationRole>> roles = UnitTestIdentityHelpers.CreateRoleManagerMock();
    private static IdentityResult Failure => IdentityResult.Failed(new IdentityError { Code = "StoreFailure" });

    private async Task<int> Bootstrap()
    {
        var config = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["BootstrapAdmin:Email"] = " " + Email + " ",
            ["BOOTSTRAP_ADMIN_EMAIL"] = "ignored@example.test",
            ["BootstrapAdmin:Password"] = "test-only",
            ["BootstrapAdmin:FullName"] = " Test Admin "
        }).Build();
        using var provider = new ServiceCollection().AddSingleton(users.Object).AddSingleton(roles.Object).BuildServiceProvider();
        return await ProductionAdminBootstrapper.BootstrapAsync(provider, config,
            Mock.Of<IHostEnvironment>(e => e.EnvironmentName == "Staging"), NullLogger.Instance);
    }

    private ApplicationUser Existing(IdentityResult grant)
    {
        var account = new ApplicationUser { Id = Guid.NewGuid(), Email = Email, IsActive = false, FullName = "Original" };
        roles.Setup(r => r.RoleExistsAsync("Admin")).ReturnsAsync(true);
        users.Setup(u => u.FindByEmailAsync(Email)).ReturnsAsync(account);
        users.Setup(u => u.IsInRoleAsync(account, "Admin")).ReturnsAsync(false);
        users.Setup(u => u.AddToRoleAsync(account, "Admin")).ReturnsAsync(grant);
        return account;
    }

    [Fact]
    public async Task B19_046_MissingAdminRoleStopsBeforeUserLookup()
    {
        roles.Setup(r => r.RoleExistsAsync("Admin")).ReturnsAsync(false);
        Assert.Equal(1, await Bootstrap());
        users.Verify(u => u.FindByEmailAsync(It.IsAny<string>()), Times.Never);
        users.Verify(u => u.CreateAsync(It.IsAny<ApplicationUser>(), It.IsAny<string>()), Times.Never);
    }

    [Fact]
    public async Task B19_047_ExistingAccountReceivesRoleWithoutProfileOverwrite()
    {
        var account = Existing(IdentityResult.Success);
        Assert.Equal(0, await Bootstrap());
        users.Verify(u => u.AddToRoleAsync(account, "Admin"), Times.Once);
        users.Verify(u => u.CreateAsync(It.IsAny<ApplicationUser>(), It.IsAny<string>()), Times.Never);
        Assert.False(account.IsActive);
        Assert.Equal("Original", account.FullName);
    }

    [Fact]
    public async Task B19_048_ExistingAccountGrantFailureDoesNotRecreateUser()
    {
        var account = Existing(Failure);
        Assert.Equal(1, await Bootstrap());
        users.Verify(u => u.AddToRoleAsync(account, "Admin"), Times.Once);
        users.Verify(u => u.CreateAsync(It.IsAny<ApplicationUser>(), It.IsAny<string>()), Times.Never);
    }

    [Fact]
    public async Task B19_049_CreateFailureSkipsGrant()
    {
        roles.Setup(r => r.RoleExistsAsync("Admin")).ReturnsAsync(true);
        users.Setup(u => u.CreateAsync(It.IsAny<ApplicationUser>(), "test-only")).ReturnsAsync(Failure);
        Assert.Equal(1, await Bootstrap());
        users.Verify(u => u.CreateAsync(It.Is<ApplicationUser>(a => a.Email == Email && a.FullName == "Test Admin"), "test-only"), Times.Once);
        users.Verify(u => u.AddToRoleAsync(It.IsAny<ApplicationUser>(), "Admin"), Times.Never);
    }

    [Fact]
    public async Task B19_050_NewAccountGrantFailureCannotReportSuccess()
    {
        roles.Setup(r => r.RoleExistsAsync("Admin")).ReturnsAsync(true);
        users.Setup(u => u.CreateAsync(It.IsAny<ApplicationUser>(), "test-only")).ReturnsAsync(IdentityResult.Success);
        users.Setup(u => u.AddToRoleAsync(It.IsAny<ApplicationUser>(), "Admin")).ReturnsAsync(Failure);
        Assert.Equal(1, await Bootstrap());
        users.Verify(u => u.AddToRoleAsync(It.Is<ApplicationUser>(a => a.Email == Email && a.Id != Guid.Empty), "Admin"), Times.Once);
    }
}
