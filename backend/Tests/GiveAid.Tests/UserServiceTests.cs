using Identity.Api.Data;
using Identity.Api.Data.Entities;
using Identity.Api.Services.Implementations;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Moq;

namespace GiveAid.Tests;

public class UserServiceTests
{
    private static AppIdentityDbContext CreateInMemoryDb()
    {
        var options = new DbContextOptionsBuilder<AppIdentityDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        return new AppIdentityDbContext(options);
    }

    private static Mock<UserManager<ApplicationUser>> CreateUserManagerMock()
    {
        var store = new Mock<IUserStore<ApplicationUser>>();
        return new Mock<UserManager<ApplicationUser>>(
            store.Object, null!, null!, null!, null!, null!, null!, null!, null!);
    }

    [Fact]
    public async Task LockUserAsync_PreventsSelfLock()
    {
        await using var db = CreateInMemoryDb();
        var userManager = CreateUserManagerMock();
        var service = new UserService(userManager.Object, db, NullLogger<UserService>.Instance);

        var actorId = Guid.NewGuid();
        var result = await service.LockUserAsync(actorId, 7, actorId);

        Assert.False(result.Success);
        Assert.Contains("tự khóa", result.Message);
    }

    [Fact]
    public async Task LockUserAsync_PreventsLockingAdminUser()
    {
        await using var db = CreateInMemoryDb();
        var userManager = CreateUserManagerMock();
        var adminId = Guid.NewGuid();
        var admin = new ApplicationUser { Id = adminId, Email = "admin@test.com", IsActive = true };

        userManager.Setup(m => m.FindByIdAsync(adminId.ToString())).ReturnsAsync(admin);
        userManager.Setup(m => m.GetRolesAsync(admin)).ReturnsAsync(new List<string> { "Admin" });

        var service = new UserService(userManager.Object, db, NullLogger<UserService>.Instance);
        var result = await service.LockUserAsync(adminId, null, Guid.NewGuid());

        Assert.False(result.Success);
        Assert.Contains("quản trị viên", result.Message);
    }

    [Fact]
    public async Task LockAndUnlockUserAsync_ValidUser_UpdatesActiveAndLockoutState()
    {
        await using var db = CreateInMemoryDb();
        var userManager = CreateUserManagerMock();
        var userId = Guid.NewGuid();
        var target = new ApplicationUser { Id = userId, Email = "member@test.com", IsActive = true };

        userManager.Setup(m => m.FindByIdAsync(userId.ToString())).ReturnsAsync(target);
        userManager.Setup(m => m.GetRolesAsync(target)).ReturnsAsync(new List<string> { "User" });
        userManager.Setup(m => m.UpdateAsync(target)).ReturnsAsync(IdentityResult.Success);

        var service = new UserService(userManager.Object, db, NullLogger<UserService>.Instance);

        var locked = await service.LockUserAsync(userId, 5, Guid.NewGuid());
        Assert.True(locked.Success);
        Assert.False(target.IsActive);
        Assert.NotNull(target.LockoutEnd);

        var unlocked = await service.UnlockUserAsync(userId);
        Assert.True(unlocked.Success);
        Assert.True(target.IsActive);
        Assert.Null(target.LockoutEnd);
    }
}
