using Content.Api.Data;
using Content.Api.Data.Entities;
using Content.Api.DTOs;
using Content.Api.Services.Implementations;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Logging.Abstractions;

namespace GiveAid.Tests;

public class NgoServiceTests
{
    private static ContentDbContext CreateInMemoryDb()
    {
        var options = new DbContextOptionsBuilder<ContentDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        return new ContentDbContext(options);
    }

    [Fact]
    public async Task GetAllNgosAsync_FiltersInactiveAndCachesDefaultQuery()
    {
        await using var db = CreateInMemoryDb();
        db.Ngos.AddRange(
            new Ngo { Id = 1, Name = "Active NGO", IsActive = true, DisplayOrder = 1 },
            new Ngo { Id = 2, Name = "Inactive NGO", IsActive = false, DisplayOrder = 2 });
        await db.SaveChangesAsync();

        using var cache = new MemoryCache(new MemoryCacheOptions());
        var service = new NgoService(db, NullLogger<NgoService>.Instance, cache);

        var first = await service.GetAllNgosAsync();
        Assert.True(first.Success);
        Assert.NotNull(first.Data);
        Assert.Single(first.Data!);
        Assert.Equal("Active NGO", first.Data![0].Name);

        // Add another active NGO directly to DB; cached result should still return 1 item
        db.Ngos.Add(new Ngo { Id = 3, Name = "Uncached NGO", IsActive = true, DisplayOrder = 3 });
        await db.SaveChangesAsync();

        var second = await service.GetAllNgosAsync();
        Assert.True(second.Success);
        Assert.Single(second.Data!);
    }

    [Fact]
    public async Task CreateNgoAsync_ValidRequest_SavesNgoAndInvalidatesCache()
    {
        await using var db = CreateInMemoryDb();
        using var cache = new MemoryCache(new MemoryCacheOptions());
        var service = new NgoService(db, NullLogger<NgoService>.Instance, cache);

        // Prime empty cache
        var initial = await service.GetAllNgosAsync();
        Assert.Empty(initial.Data!);

        var created = await service.CreateNgoAsync(new CreateNgoRequest
        {
            Name = "Green Earth Foundation",
            Description = "Environmental NGO",
            ContactEmail = "contact@greenearth.org",
            IsActive = true,
            DisplayOrder = 1
        });

        Assert.True(created.Success);
        Assert.Equal("Green Earth Foundation", created.Data!.Name);

        // Cache was invalidated so subsequent query sees the newly created NGO
        var afterCreate = await service.GetAllNgosAsync();
        Assert.Single(afterCreate.Data!);
    }
}
