using Identity.Api.Data;
using Identity.Api.Data.Entities;
using Identity.Api.Services.Implementations;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace GiveAid.Tests.Batch02;

// xUnit creates one instance per case, including a fresh store and change tracker.
public abstract class IdentityFixture : IDisposable
{
    private readonly ServiceProvider _provider;
    private readonly IServiceScope _scope;
    protected AppIdentityDbContext Db => Resolve<AppIdentityDbContext>();
    protected UserManager<ApplicationUser> Users => Resolve<UserManager<ApplicationUser>>();
    protected RoleManager<ApplicationRole> Roles => Resolve<RoleManager<ApplicationRole>>();
    protected RoleService Service => Resolve<RoleService>();
    protected T Resolve<T>() where T : notnull => _scope.ServiceProvider.GetRequiredService<T>();

    protected IdentityFixture()
    {
        var services = new ServiceCollection();
        var store = Guid.NewGuid().ToString();
        services.AddLogging();
        services.AddDbContext<AppIdentityDbContext>(options => options.UseInMemoryDatabase(store));
        services.AddIdentityCore<ApplicationUser>().AddRoles<ApplicationRole>()
            .AddEntityFrameworkStores<AppIdentityDbContext>();
        services.AddScoped<RoleService>();
        _provider = services.BuildServiceProvider(validateScopes: true);
        _scope = _provider.CreateScope();
    }

    protected async Task<ApplicationRole> Role(string name)
    {
        var role = new ApplicationRole(name);
        Assert.True((await Roles.CreateAsync(role)).Succeeded);
        return role;
    }

    protected async Task<ApplicationUser> Member(string name, params string[] roles)
    {
        var user = new ApplicationUser { UserName = name, Email = name + "@example.test", FullName = "Test " + name };
        Assert.True((await Users.CreateAsync(user)).Succeeded);
        foreach (var role in roles)
        {
            if (!await Roles.RoleExistsAsync(role)) await Role(role);
            Assert.True((await Users.AddToRoleAsync(user, role)).Succeeded);
        }
        return user;
    }

    protected async Task AddSessions(params ApplicationUser[] users)
    {
        foreach (var user in users)
            Db.RefreshTokens.Add(new RefreshToken
            {
                UserId = user.Id, Token = Guid.NewGuid().ToString(), JwtId = Guid.NewGuid().ToString(),
                ExpiryDate = DateTime.UtcNow.AddDays(1)
            });
        await Db.SaveChangesAsync();
    }

    public void Dispose()
    {
        _scope.Dispose();
        _provider.Dispose();
    }
}
