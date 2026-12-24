using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Content.Api.Data;
using Content.Api.Data.Entities;
using GiveAid.IntegrationTests.Batch04;
using GiveAid.IntegrationTests.Fixtures;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace GiveAid.IntegrationTests.Batch07;

[Collection("GiveAidIntegration")]
public sealed partial class ProgrammeTests(GiveAidPlatformFixture platform) : GatewayCase(platform)
{
    private const string Url = "/api/content/programmes";
    private readonly string _key = "b07-" + Guid.NewGuid().ToString("N");
    private readonly DateOnly _today = DateOnly.FromDateTime(DateTime.UtcNow);
    private readonly AsyncServiceScope _scope = platform.ContentFactory.Services.CreateAsyncScope();
    private ContentDbContext Cms => _scope.ServiceProvider.GetRequiredService<ContentDbContext>();

    public override async Task DisposeAsync()
    {
        try
        {
            var ids = Cms.Programmes.Where(p => p.Ngo!.Name.StartsWith(_key)).Select(p => p.Id);
            await Cms.Set<ProgrammeRegistration>().Where(r => ids.Contains(r.ProgrammeId)).ExecuteDeleteAsync();
            await Cms.Galleries.Where(g => g.Title == _key).ExecuteDeleteAsync();
            await Cms.Programmes.Where(p => ids.Contains(p.Id)).ExecuteDeleteAsync();
            await Cms.Ngos.Where(n => n.Name.StartsWith(_key)).ExecuteDeleteAsync();
        }
        finally
        {
            await _scope.DisposeAsync();
            await base.DisposeAsync();
        }
    }

    private async Task<Ngo> Host(bool active = true)
    {
        var ngo = new Ngo { Name = _key + Guid.NewGuid().ToString("N"), IsActive = active };
        Cms.Ngos.Add(ngo);
        await Cms.SaveChangesAsync();
        return ngo;
    }

    private async Task<Programme> Seed(string status = "Upcoming", Ngo? host = null, int days = 7,
        bool featured = false, string category = "Education")
    {
        var programme = new Programme
        {
            Ngo = host ?? await Host(), Status = status, IsFeatured = featured, Category = category,
            Title = _key, StartDate = _today.AddDays(days - 2), EndDate = _today.AddDays(days)
        };
        Cms.Programmes.Add(programme);
        await Cms.SaveChangesAsync();
        return programme;
    }

    private object Form(int ngoId, string status = "Upcoming") =>
        new { ngoId, title = _key + " edited", startDate = _today, endDate = _today.AddDays(3), status };

    private static async Task<JsonElement[]> ReadList(HttpClient client, string path) =>
        (await Data(client.GetAsync(path))).EnumerateArray().ToArray();
    private static int Id(JsonElement item) => item.GetProperty("id").GetInt32();

    [Fact]
    public async Task B07_001_GuestCannotRequestHiddenInventory() =>
        await Status(HttpStatusCode.Unauthorized, Guest().GetAsync(Url + "?includeInactive=true"));

    [Fact]
    public async Task B07_002_PhilanthropistCannotRequestArchivedInventory() =>
        await Status(HttpStatusCode.Forbidden, (await Login(await Account("Philanthropist")))
            .GetAsync(Url + "?includeInactive=true&status=Archived"));

    [Fact]
    public async Task B07_003_AdminCanInspectProgrammeAfterHostDeactivation()
    {
        var item = await Seed(host: await Host(false));
        var admin = await Admin();
        await Status(HttpStatusCode.NotFound, admin.GetAsync($"{Url}/{item.Id}"));
        Assert.Equal(item.Id, Id(await Data(admin.GetAsync($"{Url}/admin/{item.Id}"))));
    }

    [Fact]
    public async Task B07_004_AdminDetailForMissingProgrammeReturnsNotFound() =>
        await Status(HttpStatusCode.NotFound, (await Admin()).GetAsync($"{Url}/admin/{int.MaxValue}"));

    [Fact]
    public async Task B07_005_UnknownStatusDoesNotReturnEveryProgramme()
    {
        var row = await Seed();
        Assert.Empty(await ReadList(Guest(), $"{Url}?ngoId={row.NgoId}&status=Unknown"));
    }

    [Fact]
    public async Task B07_006_LegacyAndCurrentOngoingRowsShareOneFilter()
    {
        var host = await Host();
        var older = await Seed("Active", host, days: 1);
        var newer = await Seed("Ongoing", host, days: 2);
        await Seed("Upcoming", host);
        var items = await ReadList(Guest(), $"{Url}?ngoId={host.Id}&status=%20active%20");
        Assert.Equal(new[] { newer.Id, older.Id }, items.Select(Id));
        Assert.All(items, item => Assert.Equal("Ongoing", item.GetProperty("status").GetString()));
    }

    [Fact]
    public async Task B07_007_FilterCombinesHostTrimmedCategoryAndFeaturedFalse()
    {
        var target = await Seed();
        await Seed(host: target.Ngo, featured: true);
        await Seed(host: target.Ngo, category: "Health");
        await Seed();
        var items = await ReadList(Guest(), $"{Url}?ngoId={target.NgoId}&category=%20Education%20&isFeatured=false");
        Assert.Equal(target.Id, Id(Assert.Single(items)));
    }

    [Fact]
    public async Task B07_008_AdminArchivedFilterCannotPolluteGuestList()
    {
        var row = await Seed("Archived");
        var path = $"{Url}?ngoId={row.NgoId}&status=Archived";
        Assert.Equal(row.Id, Id(Assert.Single(await ReadList(await Admin(), path + "&includeInactive=true"))));
        Assert.Empty(await ReadList(Guest(), path));
    }

    [Fact]
    public async Task B07_009_CreateForHiddenNgoWritesNothing()
    {
        var ngo = await Host(false);
        await Status(HttpStatusCode.BadRequest, (await Admin()).PostAsJsonAsync(Url, Form(ngo.Id)));
        Assert.False(await Cms.Programmes.AnyAsync(p => p.NgoId == ngo.Id));
    }

    [Fact]
    public async Task B07_010_MissingStartDateMustNotPersistYearOne()
    {
        var ngo = await Host();
        var admin = await Admin();
        var endDate = _today.AddDays(7);
        await Status(HttpStatusCode.BadRequest, admin.PostAsJsonAsync(Url, new { ngoId = ngo.Id, title = _key, endDate }));
        await Status(HttpStatusCode.BadRequest, admin.PostAsJsonAsync(Url,
            new { ngoId = ngo.Id, title = _key, startDate = DateOnly.MinValue, endDate }));
        await Status(HttpStatusCode.BadRequest, admin.PostAsJsonAsync(Url,
            new { ngoId = ngo.Id, title = _key, startDate = _today }));
        Assert.False(await Cms.Programmes.AnyAsync(p => p.NgoId == ngo.Id));
    }

    [Fact]
    public async Task B07_011_SameDayProgrammeHasWorkingLocationAndTrimmedFields()
    {
        var ngo = await Host();
        var body = new { ngoId = ngo.Id, title = " " + _key + " ", startDate = _today, endDate = _today,
            location = " Hà Nội ", description = " Hỗ trợ ", category = " Giáo dục ", imageUrl = " /a.jpg " };
        var admin = await Admin();
        using var response = await admin.PostAsJsonAsync(Url, body);
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var data = await Data(admin.GetAsync(response.Headers.Location));
        Assert.Equal(_key, data.GetProperty("title").GetString());
        Assert.Equal("Hà Nội", data.GetProperty("location").GetString());
        Assert.Equal("Giáo dục", data.GetProperty("category").GetString());
        Assert.Equal("/a.jpg", data.GetProperty("imageUrl").GetString());
        Assert.Equal("Upcoming", data.GetProperty("status").GetString());
    }

    [Fact]
    public async Task B07_012_InvalidStatusOnEditDoesNotOverwriteRow()
    {
        var row = await Seed();
        await Status(HttpStatusCode.BadRequest, (await Admin()).PutAsJsonAsync($"{Url}/{row.Id}", Form(row.NgoId, "Paused")));
        Assert.True(await Cms.Programmes.AnyAsync(p => p.Id == row.Id && p.Title == _key && p.Status == "Upcoming"));
    }

    [Fact]
    public async Task B07_013_EditCannotMoveToInactiveNgo()
    {
        var row = await Seed();
        var next = await Host(false);
        await Status(HttpStatusCode.BadRequest, (await Admin()).PutAsJsonAsync($"{Url}/{row.Id}", Form(next.Id)));
        Assert.True(await Cms.Programmes.AnyAsync(p => p.Id == row.Id && p.NgoId == row.NgoId));
    }

    [Fact]
    public async Task B07_014_MissingDatesOnEditPreserveSchedule()
    {
        var row = await Seed();
        var admin = await Admin();
        var url = $"{Url}/{row.Id}";
        await Status(HttpStatusCode.BadRequest, admin.PutAsJsonAsync(url, new { row.NgoId, row.Title }));
        await Status(HttpStatusCode.BadRequest, admin.PutAsJsonAsync(url, new { row.NgoId, row.Title, row.EndDate }));
        await Status(HttpStatusCode.BadRequest, admin.PutAsJsonAsync(url, new { row.NgoId, row.Title, row.StartDate }));
        var saved = await Cms.Programmes.AsNoTracking().SingleAsync(p => p.Id == row.Id);
        Assert.Equal(row.StartDate, saved.StartDate);
        Assert.Equal(row.EndDate, saved.EndDate);
        Assert.Equal(row.UpdatedAt, saved.UpdatedAt);
    }

    [Fact]
    public async Task B07_015_MoveProgrammeAndNormalizeOldStatus()
    {
        var row = await Seed();
        var next = await Host();
        var result = await Data((await Admin()).PutAsJsonAsync($"{Url}/{row.Id}", Form(next.Id, " active ")));
        Assert.Equal(next.Id, result.GetProperty("ngoId").GetInt32());
        Assert.Equal("Ongoing", result.GetProperty("status").GetString());
        Assert.Empty(await ReadList(Guest(), $"{Url}?ngoId={row.NgoId}"));
        Assert.Equal(row.Id, Id(Assert.Single(await ReadList(Guest(), $"{Url}?ngoId={next.Id}"))));
    }

    [Fact]
    public async Task B07_016_DeletingProgrammeWithOnlyPhotosArchivesAndRetainsLinks()
    {
        var row = await Seed();
        Cms.Galleries.Add(new Gallery { Title = _key, ImageUrl = "/test.jpg", ProgrammeId = row.Id });
        await Cms.SaveChangesAsync();
        await Data((await Admin()).DeleteAsync($"{Url}/{row.Id}"));
        Assert.True(await Cms.Programmes.AnyAsync(p => p.Id == row.Id && p.Status == "Archived"));
        Assert.True(await Cms.Galleries.AnyAsync(g => g.ProgrammeId == row.Id));
        await Status(HttpStatusCode.NotFound, Guest().GetAsync($"{Url}/{row.Id}"));
    }

    [Fact]
    public async Task B07_017_EmptyProgrammeIsRemovedAndRepeatedDeleteReturns404()
    {
        var row = await Seed();
        var client = await Admin();
        await Data(client.DeleteAsync($"{Url}/{row.Id}"));
        Assert.False(await Cms.Programmes.AnyAsync(p => p.Id == row.Id));
        await Status(HttpStatusCode.NotFound, client.DeleteAsync($"{Url}/{row.Id}"));
    }

    [Fact]
    public async Task B07_018_EditAfterDeletionDoesNotRecreateProgramme()
    {
        var row = await Seed();
        await Cms.Programmes.Where(p => p.Id == row.Id).ExecuteDeleteAsync();
        await Status(HttpStatusCode.BadRequest, (await Admin()).PutAsJsonAsync($"{Url}/{row.Id}", Form(row.NgoId)));
        Assert.False(await Cms.Programmes.AnyAsync(p => p.NgoId == row.NgoId));
    }
}
