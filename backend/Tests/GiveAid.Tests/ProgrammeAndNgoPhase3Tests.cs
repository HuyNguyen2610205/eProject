using Content.Api.Data;
using Content.Api.Data.Entities;
using Content.Api.DTOs;
using Content.Api.Services.Implementations;
using Content.Api.Services.Interfaces;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Logging.Abstractions;
using Moq;

namespace GiveAid.Tests;

public class ProgrammeAndNgoPhase3Tests
{
    private static ContentDbContext CreateInMemoryDb()
    {
        var options = new DbContextOptionsBuilder<ContentDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        return new ContentDbContext(options);
    }

    private static DateOnly TodayUtc() => DateOnly.FromDateTime(DateTime.UtcNow);

    [Fact]
    public async Task NgoService_GetNgoById_RespectsIncludeInactiveFlag()
    {
        await using var db = CreateInMemoryDb();
        db.Ngos.Add(new Ngo { Id = 10, Name = "Hidden NGO", IsActive = false, DisplayOrder = 1 });
        await db.SaveChangesAsync();

        using var cache = new MemoryCache(new MemoryCacheOptions());
        var service = new NgoService(db, NullLogger<NgoService>.Instance, cache);

        var publicResult = await service.GetNgoByIdAsync(10, includeInactive: false);
        Assert.False(publicResult.Success);

        var adminResult = await service.GetNgoByIdAsync(10, includeInactive: true);
        Assert.True(adminResult.Success);
        Assert.Equal("Hidden NGO", adminResult.Data!.Name);
    }

    [Fact]
    public async Task NgoService_CreateAndUpdate_InvalidCauseIds_ReturnsFail()
    {
        await using var db = CreateInMemoryDb();
        db.Causes.Add(new Cause { Id = 1, Name = "Clean Water", Slug = "clean-water", IsActive = true });
        await db.SaveChangesAsync();

        using var cache = new MemoryCache(new MemoryCacheOptions());
        var service = new NgoService(db, NullLogger<NgoService>.Instance, cache);

        var badCreate = await service.CreateNgoAsync(new CreateNgoRequest
        {
            Name = "Invalid Cause NGO",
            CauseIds = [1, 999]
        });
        Assert.False(badCreate.Success);

        var goodCreate = await service.CreateNgoAsync(new CreateNgoRequest
        {
            Name = "Valid Cause NGO",
            CauseIds = [1]
        });
        Assert.True(goodCreate.Success);

        var badUpdate = await service.UpdateNgoAsync(goodCreate.Data!.Id, new UpdateNgoRequest
        {
            Name = "Valid Cause NGO",
            CauseIds = [888]
        });
        Assert.False(badUpdate.Success);
    }

    [Fact]
    public async Task NgoService_ToggleStatus_InvalidatesProgrammeListCache()
    {
        await using var db = CreateInMemoryDb();
        var ngo = new Ngo { Id = 1, Name = "Care Org", IsActive = true, DisplayOrder = 1 };
        db.Ngos.Add(ngo);
        db.Programmes.Add(new Programme
        {
            Id = 1,
            NgoId = 1,
            Title = "Water Relief",
            StartDate = TodayUtc().AddDays(-1),
            EndDate = TodayUtc().AddDays(10),
            Status = "Ongoing"
        });
        await db.SaveChangesAsync();

        using var cache = new MemoryCache(new MemoryCacheOptions());
        var notificationMock = new Mock<INotificationClient>();
        var programmeService = new ProgrammeService(db, NullLogger<ProgrammeService>.Instance, cache, notificationMock.Object);
        var ngoService = new NgoService(db, NullLogger<NgoService>.Instance, cache);

        // Prime programmes default cache
        var initial = await programmeService.GetAllProgrammesAsync();
        Assert.True(initial.Success);
        Assert.Single(initial.Data!);

        // Toggle NGO inactive -> invalidates programmes:list:default cache
        var toggle = await ngoService.ToggleNgoStatusAsync(1);
        Assert.True(toggle.Success);
        Assert.False(toggle.Data);

        var afterToggle = await programmeService.GetAllProgrammesAsync();
        Assert.True(afterToggle.Success);
        Assert.Empty(afterToggle.Data!);
    }

    [Theory]
    [InlineData("Active")]
    [InlineData("Ongoing")]
    public async Task ProgrammeStatus_RoundTripsLegacyAndCurrentValues(string status)
    {
        await using var db = CreateInMemoryDb();
        db.Ngos.Add(new Ngo { Id = 1, Name = "Partner", IsActive = true });
        foreach (var value in new[] { "Active", "Ongoing", "Upcoming" })
            db.Programmes.Add(new Programme { NgoId = 1, Title = value, Status = value,
                StartDate = TodayUtc(), EndDate = TodayUtc().AddDays(2) });
        await db.SaveChangesAsync();
        using var cache = new MemoryCache(new MemoryCacheOptions());
        var service = new ProgrammeService(db, NullLogger<ProgrammeService>.Instance, cache, Mock.Of<INotificationClient>());
        foreach (var admin in new[] { false, true })
        {
            var rows = (await service.GetAllProgrammesAsync(status: status, includeHidden: admin)).Data!;
            Assert.Equal(2, rows.Count);
            Assert.All(rows, row => Assert.Equal("Ongoing", row.Status));
        }
        var legacy = await db.Programmes.SingleAsync(p => p.Title == "Active");
        Assert.Equal("Ongoing", (await service.GetProgrammeByIdAsync(legacy.Id)).Data!.Status);
        var saved = await service.UpdateProgrammeAsync(legacy.Id, new UpdateProgrammeRequest
        {
            Title = "Renamed", NgoId = 1, StartDate = legacy.StartDate, EndDate = legacy.EndDate, Status = status
        });
        Assert.True(saved.Success);
        Assert.Equal("Ongoing", legacy.Status);
        Assert.Equal("Renamed", legacy.Title);
    }

    [Fact]
    public async Task ProgrammeService_PublicVisibility_HidesArchivedAndInactiveNgo()
    {
        await using var db = CreateInMemoryDb();
        db.Ngos.AddRange(
            new Ngo { Id = 1, Name = "Active NGO", IsActive = true },
            new Ngo { Id = 2, Name = "Inactive NGO", IsActive = false });
        db.Programmes.AddRange(
            new Programme { Id = 1, NgoId = 1, Title = "Visible", Status = "Ongoing", StartDate = TodayUtc() },
            new Programme { Id = 2, NgoId = 1, Title = "Archived", Status = "Archived", StartDate = TodayUtc() },
            new Programme { Id = 3, NgoId = 2, Title = "Hidden By NGO", Status = "Ongoing", StartDate = TodayUtc() });
        await db.SaveChangesAsync();

        using var cache = new MemoryCache(new MemoryCacheOptions());
        var service = new ProgrammeService(db, NullLogger<ProgrammeService>.Instance, cache, Mock.Of<INotificationClient>());

        var publicList = await service.GetAllProgrammesAsync(includeHidden: false);
        Assert.True(publicList.Success);
        Assert.Single(publicList.Data!);
        Assert.Equal("Visible", publicList.Data![0].Title);

        Assert.False((await service.GetProgrammeByIdAsync(2, includeHidden: false)).Success);
        Assert.False((await service.GetProgrammeByIdAsync(3, includeHidden: false)).Success);

        var adminList = await service.GetAllProgrammesAsync(includeHidden: true);
        Assert.Equal(3, adminList.Data!.Count);
    }

    [Fact]
    public async Task ProgrammeService_CreateProgramme_InvalidDatesOrStatus_Rejected()
    {
        await using var db = CreateInMemoryDb();
        db.Ngos.Add(new Ngo { Id = 1, Name = "Active NGO", IsActive = true });
        await db.SaveChangesAsync();

        using var cache = new MemoryCache(new MemoryCacheOptions());
        var service = new ProgrammeService(db, NullLogger<ProgrammeService>.Instance, cache, Mock.Of<INotificationClient>());

        var invalidDateRes = await service.CreateProgrammeAsync(new CreateProgrammeRequest
        {
            NgoId = 1,
            Title = "Bad Dates",
            StartDate = TodayUtc().AddDays(5),
            EndDate = TodayUtc().AddDays(1),
            Status = "Upcoming"
        });
        Assert.False(invalidDateRes.Success);

        var invalidStatusRes = await service.CreateProgrammeAsync(new CreateProgrammeRequest
        {
            NgoId = 1,
            Title = "Bad Status",
            StartDate = TodayUtc(),
            EndDate = TodayUtc().AddDays(5),
            Status = "InvalidStatus"
        });
        Assert.False(invalidStatusRes.Success);
    }

    [Fact]
    public async Task ProgrammeService_DeleteProgramme_WithRegistrations_ArchivesInsteadOfDeleting()
    {
        await using var db = CreateInMemoryDb();
        db.Ngos.Add(new Ngo { Id = 1, Name = "Active NGO", IsActive = true });
        db.Programmes.Add(new Programme
        {
            Id = 5,
            NgoId = 1,
            Title = "Programme With Registrations",
            Status = "Ongoing",
            StartDate = TodayUtc().AddDays(-1),
            EndDate = TodayUtc().AddDays(5)
        });
        db.ProgrammeRegistrations.Add(new ProgrammeRegistration
        {
            Id = 100,
            ProgrammeId = 5,
            UserId = Guid.NewGuid(),
            FullName = "Alice",
            Email = "alice@example.com",
            Status = "Pending"
        });
        await db.SaveChangesAsync();

        using var cache = new MemoryCache(new MemoryCacheOptions());
        var service = new ProgrammeService(db, NullLogger<ProgrammeService>.Instance, cache, Mock.Of<INotificationClient>());

        var del = await service.DeleteProgrammeAsync(5);
        Assert.True(del.Success);

        var prog = await db.Programmes.FindAsync(5);
        Assert.NotNull(prog);
        Assert.Equal("Archived", prog!.Status);
        Assert.NotNull(await db.ProgrammeRegistrations.FindAsync(100));
    }

    [Fact]
    public async Task ProgrammeService_RegisterProgramme_EnforcesLifecycleAndDuplicateRules()
    {
        await using var db = CreateInMemoryDb();
        db.Ngos.Add(new Ngo { Id = 1, Name = "Active NGO", IsActive = true });
        db.Programmes.AddRange(
            new Programme
            {
                Id = 1,
                NgoId = 1,
                Title = "Open",
                Status = "Ongoing",
                StartDate = TodayUtc().AddDays(-1),
                EndDate = TodayUtc().AddDays(5)
            },
            new Programme
            {
                Id = 2,
                NgoId = 1,
                Title = "Cancelled",
                Status = "Cancelled",
                StartDate = TodayUtc().AddDays(-1),
                EndDate = TodayUtc().AddDays(5)
            },
            new Programme
            {
                Id = 3,
                NgoId = 1,
                Title = "Expired",
                Status = "Ongoing",
                StartDate = TodayUtc().AddDays(-10),
                EndDate = TodayUtc().AddDays(-2)
            });
        await db.SaveChangesAsync();

        using var cache = new MemoryCache(new MemoryCacheOptions());
        var service = new ProgrammeService(db, NullLogger<ProgrammeService>.Instance, cache, Mock.Of<INotificationClient>());
        var userId = Guid.NewGuid();

        var cancelled = await service.RegisterProgrammeAsync(2, new RegisterProgrammeRequest { FullName = "Bob" }, userId, "bob@example.com");
        Assert.False(cancelled.Success);

        var expired = await service.RegisterProgrammeAsync(3, new RegisterProgrammeRequest { FullName = "Bob" }, userId, "bob@example.com");
        Assert.False(expired.Success);

        async Task<int> CountRegistrations() =>
            (await service.GetAllProgrammesAsync()).Data!.Single(p => p.Id == 1).RegistrationsCount;
        Assert.Equal(0, await CountRegistrations());
        var ok = await service.RegisterProgrammeAsync(1, new RegisterProgrammeRequest { FullName = "Bob", Email = "spoof@evil.com" }, userId, "bob@example.com");
        Assert.True(ok.Success);
        Assert.Equal("Pending", ok.Data!.Status);
        Assert.Equal("bob@example.com", ok.Data.Email);

        var dup = await service.RegisterProgrammeAsync(1, new RegisterProgrammeRequest { FullName = "Bob" }, userId, "bob@example.com");
        Assert.False(dup.Success);
        Assert.Equal(1, await CountRegistrations());
    }

    [Fact]
    public async Task FlowAudit_StaleVolunteerReviewCannotOverwriteCommittedDecision()
    {
        var options = new DbContextOptionsBuilder<ContentDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        await using var first = new ContentDbContext(options);
        await using var second = new ContentDbContext(options);
        first.Ngos.Add(new Ngo { Id = 1, Name = "Host", IsActive = true });
        first.Programmes.Add(new Programme { Id = 1, NgoId = 1, Title = "Aid", EndDate = TodayUtc() });
        first.ProgrammeRegistrations.Add(new ProgrammeRegistration
        {
            Id = 1, ProgrammeId = 1, UserId = Guid.NewGuid(), FullName = "An", Email = "an@example.test"
        });
        await first.SaveChangesAsync();
        await second.ProgrammeRegistrations.SingleAsync();
        using var cache = new MemoryCache(new MemoryCacheOptions());
        ProgrammeService Service(ContentDbContext db) => new(db, NullLogger<ProgrammeService>.Instance, cache);
        var reviewer = Guid.NewGuid();
        Assert.True((await Service(first).ReviewRegistrationAsync(1, true, reviewer)).Success);
        Assert.False((await Service(second).ReviewRegistrationAsync(1, false, Guid.NewGuid())).Success);
        var saved = await second.ProgrammeRegistrations.AsNoTracking().SingleAsync();
        Assert.Equal("Approved", saved.Status);
        Assert.Equal(reviewer, saved.ReviewedBy);
    }

    [Fact]
    public async Task ProgrammeService_ReviewRegistration_ApproveAndReject_SetsMetadataAndCallsNotification()
    {
        await using var db = CreateInMemoryDb();
        db.Ngos.Add(new Ngo { Id = 1, Name = "Active NGO", IsActive = true });
        db.Programmes.Add(new Programme
        {
            Id = 1,
            NgoId = 1,
            Title = "Community Aid",
            Status = "Ongoing",
            StartDate = TodayUtc(),
            EndDate = TodayUtc()
        });
        var reg1 = new ProgrammeRegistration
        {
            Id = 1,
            ProgrammeId = 1,
            UserId = Guid.NewGuid(),
            FullName = "Volunteer One",
            Email = "v1@example.com",
            Status = "Pending"
        };
        var reg2 = new ProgrammeRegistration
        {
            Id = 2,
            ProgrammeId = 1,
            UserId = Guid.NewGuid(),
            FullName = "Volunteer Two",
            Email = "v2@example.com",
            Status = "Pending"
        };
        db.ProgrammeRegistrations.AddRange(reg1, reg2);
        await db.SaveChangesAsync();

        var notificationMock = new Mock<INotificationClient>();
        using var cache = new MemoryCache(new MemoryCacheOptions());
        var service = new ProgrammeService(db, NullLogger<ProgrammeService>.Instance, cache, notificationMock.Object);
        var adminId = Guid.NewGuid();

        var approveRes = await service.ReviewRegistrationAsync(1, approved: true, adminId);
        Assert.True(approveRes.Success);
        Assert.Equal("Approved", approveRes.Data!.Status);
        Assert.Equal(adminId, approveRes.Data.ReviewedBy);
        Assert.NotNull(approveRes.Data.ReviewedAt);

        var rejectRes = await service.ReviewRegistrationAsync(2, approved: false, adminId, "Schedule conflict");
        Assert.True(rejectRes.Success);
        Assert.Equal("Rejected", rejectRes.Data!.Status);
        Assert.Equal("Schedule conflict", rejectRes.Data.RejectionReason);

        notificationMock.Verify(n => n.SendProgrammeRegistrationReviewedEmailAsync(
            "v1@example.com", "Volunteer One", "Community Aid", "Approved", null), Times.Once);
        notificationMock.Verify(n => n.SendProgrammeRegistrationReviewedEmailAsync(
            "v2@example.com", "Volunteer Two", "Community Aid", "Rejected", "Schedule conflict"), Times.Once);
    }
}
