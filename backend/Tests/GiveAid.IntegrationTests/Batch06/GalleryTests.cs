using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Content.Api.Data;
using Content.Api.Data.Entities;
using Content.Api.Services.Interfaces;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace GiveAid.IntegrationTests.Batch06;

public sealed partial class CmsTests
{
    private async Task<Programme> ProgrammeRow()
    {
        var start = DateOnly.FromDateTime(DateTime.UtcNow.AddDays(2));
        var row = new Programme { Ngo = new Ngo { Name = _key }, Title = _key, StartDate = start, EndDate = start.AddDays(2) };
        Cms.Programmes.Add(row);
        await Cms.SaveChangesAsync();
        return row;
    }

    private async Task<Gallery> Photo(string suffix = "", int? programme = null, int order = 1, int age = 0)
    {
        var photo = new Gallery { Title = _key + suffix, ImageUrl = Image, ProgrammeId = programme,
            DisplayOrder = order, CreatedAt = DateTime.UtcNow.AddDays(-age) };
        Cms.Galleries.Add(photo);
        await Cms.SaveChangesAsync();
        return photo;
    }

    private object PhotoBody(int? programmeId = null) => new { title = _key, imageUrl = Image, programmeId };

    [Fact]
    public Task B06_027_GuestCannotUploadGalleryItem() =>
        Status(HttpStatusCode.Unauthorized, Guest().PostAsJsonAsync(GalleryUrl, PhotoBody()));

    [Fact]
    public async Task B06_028_MemberCannotDeletePhoto()
    {
        var photo = await Photo();
        await Status(HttpStatusCode.Forbidden, (await Login(await Account())).DeleteAsync($"{GalleryUrl}/{photo.Id}"));
        Assert.True(await Cms.Galleries.AnyAsync(g => g.Id == photo.Id));
    }

    [Fact]
    public async Task B06_029_PhilanthropistCannotAttachPhotoToProgramme()
    {
        var programme = await ProgrammeRow();
        var client = await Login(await Account("Philanthropist"));
        await Status(HttpStatusCode.Forbidden, client.PostAsJsonAsync(GalleryUrl, PhotoBody(programme.Id)));
        Assert.False(await Cms.Galleries.AnyAsync(g => g.ProgrammeId == programme.Id));
    }

    [Fact]
    public async Task B06_030_StandaloneImageHasNoProgrammeOrCaption()
    {
        var created = await Created((await Admin()).PostAsJsonAsync(GalleryUrl, PhotoBody()));
        var row = await Cms.Galleries.SingleAsync(g => g.Title == _key);
        Assert.Equal(Id(created), row.Id);
        Assert.Null(row.ProgrammeId);
        Assert.Null(row.Caption);
        Assert.Equal(0, row.DisplayOrder);
    }

    [Fact]
    public async Task B06_031_ProgrammeTitleReturnedOnCreateAndPublicRead()
    {
        var programme = await ProgrammeRow();
        var body = new { title = _key, imageUrl = $" {Image} ", caption = " Tặng sách ", programmeId = programme.Id };
        var created = await Created((await Admin()).PostAsJsonAsync(GalleryUrl, body));
        Assert.Equal(programme.Title, created.GetProperty("programmeTitle").GetString());
        var row = Assert.Single(await List(Guest(), GalleryUrl), g => Id(g) == Id(created));
        Assert.Equal(programme.Title, row.GetProperty("programmeTitle").GetString());
        Assert.Equal("Tặng sách", row.GetProperty("caption").GetString());
        Assert.Equal(Image, row.GetProperty("imageUrl").GetString());
    }

    [Fact]
    public async Task B06_032_FilterExcludesUnlinkedPhotos()
    {
        var programme = await ProgrammeRow();
        var linked = await Photo("linked", programme.Id);
        await Photo("other");
        var item = Assert.Single(await List(Guest(), $"{GalleryUrl}?programmeId={programme.Id}"));
        Assert.Equal(linked.Id, Id(item));
    }

    [Fact]
    public async Task B06_033_GalleryOrderBreaksTiesByNewestFirst()
    {
        var old = await Photo("old", age: 3);
        var recent = await Photo("recent", age: 1);
        var first = await Photo("first", order: 0, age: 6);
        var ids = (await List(Guest(), GalleryUrl)).Where(g => g.GetProperty("title").GetString()!.StartsWith(_key)).Select(Id);
        Assert.Equal(new[] { first.Id, recent.Id, old.Id }, ids);
    }

    [Fact]
    public async Task B06_034_DeletedProgrammeReferenceIsAClientError()
    {
        var programme = await ProgrammeRow();
        // Delete from another connection after the service lookup, just before INSERT.
        await using var writer = _content.ServiceProvider.CreateAsyncScope();
        var db = writer.ServiceProvider.GetRequiredService<ContentDbContext>();
        var service = writer.ServiceProvider.GetRequiredService<IContentCmsService>();
        db.SavingChanges += (_, _) =>
            Assert.Equal(1, Cms.Programmes.Where(p => p.Id == programme.Id).ExecuteDelete());
        var raced = await service.CreateGalleryItemAsync(new() { ProgrammeId = programme.Id, Title = _key, ImageUrl = Image });
        Assert.False(raced.Success);
        Assert.Empty(db.ChangeTracker.Entries<Gallery>());
        Assert.False(await Cms.Programmes.AnyAsync(p => p.Id == programme.Id));

        // The stale form submitted through the gateway must also get a useful error.
        using var result = await (await Admin()).PostAsJsonAsync(GalleryUrl, PhotoBody(programme.Id));
        Assert.False(await Cms.Galleries.AnyAsync(g => g.Title == _key));
        Assert.Equal(HttpStatusCode.BadRequest, result.StatusCode);
        var error = await result.Content.ReadFromJsonAsync<JsonElement>();
        Assert.False(error.GetProperty("success").GetBoolean());
        Assert.Contains("chương trình", error.GetProperty("message").GetString(), StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public async Task B06_035_InvalidCaptionDoesNotPersistPhoto()
    {
        var body = new { title = _key, imageUrl = Image, caption = new string('x', 501) };
        await Status(HttpStatusCode.BadRequest, (await Admin()).PostAsJsonAsync(GalleryUrl, body));
        Assert.False(await Cms.Galleries.AnyAsync(g => g.Title == _key));
    }

    [Fact]
    public async Task B06_036_ProgrammeRemovalKeepsStandalonePhoto()
    {
        var programme = await ProgrammeRow();
        var image = await Photo(programme: programme.Id);
        await Cms.Programmes.Where(p => p.Id == programme.Id).ExecuteDeleteAsync();
        Assert.True(await Cms.Galleries.AnyAsync(g => g.Id == image.Id && g.ProgrammeId == null));
        Assert.Contains(await List(Guest(), GalleryUrl), p => Id(p) == image.Id);
    }

    [Fact]
    public async Task B06_037_AdminPhotoRemovalPreservesParentProgramme()
    {
        var programme = await ProgrammeRow();
        var photo = await Photo(programme: programme.Id);
        await Data((await Admin()).DeleteAsync($"{GalleryUrl}/{photo.Id}"));
        Assert.False(await Cms.Galleries.AnyAsync(g => g.Id == photo.Id));
        Assert.True(await Cms.Programmes.AnyAsync(p => p.Id == programme.Id));
    }

    [Fact]
    public async Task B06_038_DeletingMissingPhotoReturnsNotFound() =>
        await Status(HttpStatusCode.NotFound, (await Admin()).DeleteAsync($"{GalleryUrl}/{int.MaxValue}"));
}
