using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Content.Api.Data;
using Content.Api.Data.Entities;
using GiveAid.IntegrationTests.Batch04;
using GiveAid.IntegrationTests.Fixtures;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace GiveAid.IntegrationTests.Batch06;

[Collection("GiveAidIntegration")]
public sealed partial class CmsTests(GiveAidPlatformFixture platform) : GatewayCase(platform)
{
    private const string About = "/api/content/about";
    private const string Partners = "/api/content/partners";
    private const string GalleryUrl = "/api/content/galleries";
    private const string Image = "https://example.test/brand.png";
    private readonly string _key = $"b06-{Guid.NewGuid():N}";
    private readonly AsyncServiceScope _content = platform.ContentFactory.Services.CreateAsyncScope();
    private ContentDbContext Cms => _content.ServiceProvider.GetRequiredService<ContentDbContext>();

    public override async Task DisposeAsync()
    {
        try
        {
            // Only remove this test's records, including writes made before a failed assertion.
            await Cms.Galleries.Where(g => g.Title.StartsWith(_key)).ExecuteDeleteAsync();
            await Cms.Programmes.Where(p => p.Title.StartsWith(_key)).ExecuteDeleteAsync();
            await Cms.Ngos.Where(n => n.Name == _key).ExecuteDeleteAsync();
            await Cms.Partners.Where(p => p.Name.StartsWith(_key) || p.LogoUrl.Contains(_key)).ExecuteDeleteAsync();
            await Cms.AboutPages.Where(p => p.Slug == _key).ExecuteDeleteAsync();
        }
        finally
        {
            await _content.DisposeAsync();
            await base.DisposeAsync();
        }
    }

    private static async Task<JsonElement> Created(Task<HttpResponseMessage> task)
    {
        using var response = await task;
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var envelope = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.True(envelope.GetProperty("success").GetBoolean());
        return envelope.GetProperty("data");
    }

    private static async Task<JsonElement[]> List(HttpClient client, string path) =>
        (await Data(client.GetAsync(path))).EnumerateArray().ToArray();

    private static int Id(JsonElement item) => item.GetProperty("id").GetInt32();
    private async Task<AboutPage> Article(bool published = false)
    {
        var page = new AboutPage { Slug = _key, Title = "Original", Content = "Body", BannerUrl = Image, IsPublished = published };
        Cms.AboutPages.Add(page);
        await Cms.SaveChangesAsync();
        return page;
    }
    private string ArticleUrl => About + "/" + _key;
    private object Edit(bool isPublished = false) => new { title = "  Hành trình  ", content = "Một\nHai", isPublished };

    [Fact]
    public async Task B06_001_MemberCannotListEditorialDrafts() =>
        await Status(HttpStatusCode.Forbidden, (await Login(await Account())).GetAsync(About + "/admin"));

    [Fact]
    public async Task B06_002_GuestCannotEditPublishedPage()
    {
        await Article(true);
        await Status(HttpStatusCode.Unauthorized, Guest().PutAsJsonAsync(ArticleUrl, Edit()));
        Assert.True(await Cms.AboutPages.AnyAsync(p => p.Slug == _key && p.IsPublished && p.Title == "Original"));
    }

    [Fact]
    public async Task B06_003_PhilanthropistCannotPublishDraft()
    {
        await Article();
        var client = await Login(await Account("Philanthropist"));
        await Status(HttpStatusCode.Forbidden, client.PutAsJsonAsync(ArticleUrl, Edit(true)));
        Assert.False(await Cms.AboutPages.AnyAsync(p => p.Slug == _key && p.IsPublished));
    }

    [Fact]
    public async Task B06_004_DraftVisibleOnlyInEditorialList()
    {
        var article = await Article();
        Assert.DoesNotContain(await List(Guest(), About), p => Id(p) == article.Id);
        var draft = Assert.Single(await List(await Admin(), About + "/admin"), p => Id(p) == article.Id);
        Assert.False(draft.GetProperty("isPublished").GetBoolean());
        Assert.Equal(article.Content, draft.GetProperty("content").GetString());
    }

    [Fact]
    public async Task B06_005_PublishingPreservesUnicodeAndParagraphs()
    {
        await Article();
        await Data((await Admin()).PutAsJsonAsync(ArticleUrl, Edit(true)));
        var result = await Data(Guest().GetAsync(ArticleUrl));
        Assert.Equal("Hành trình", result.GetProperty("title").GetString());
        Assert.Equal("Một\nHai", result.GetProperty("content").GetString());
    }

    [Fact]
    public async Task B06_006_UnpublishingRemovesArticleFromPublicReads()
    {
        var page = await Article(true);
        var guest = Guest();
        await Data(guest.GetAsync(ArticleUrl));
        await Data((await Admin()).PutAsJsonAsync(ArticleUrl, Edit()));
        await Status(HttpStatusCode.NotFound, guest.GetAsync(ArticleUrl));
        Assert.DoesNotContain(await List(guest, About), item => Id(item) == page.Id);
    }

    [Fact]
    public async Task B06_007_EditStoresAuthenticatedEditorAndTimestamp()
    {
        var page = await Article();
        var editor = await Account("Admin");
        await Data((await Login(editor)).PutAsJsonAsync(ArticleUrl, Edit()));
        var saved = await Cms.AboutPages.AsNoTracking().SingleAsync(p => p.Slug == _key);
        Assert.Equal(editor.Id, saved.UpdatedBy);
        Assert.True(saved.UpdatedAt > page.UpdatedAt);
    }

    [Fact]
    public async Task B06_008_UppercaseSlugUpdatesExistingBanner()
    {
        var page = await Article();
        var update = new { title = "Banner", content = "Body", bannerUrl = $"  {Image}?v=2 " };
        var data = await Data((await Admin()).PutAsJsonAsync(About + "/" + _key.ToUpperInvariant(), update));
        Assert.Equal(page.Id, Id(data));
        Assert.Equal(Image + "?v=2", data.GetProperty("bannerUrl").GetString());
    }

    [Fact]
    public async Task B06_009_UnknownSlugDoesNotCreatePage()
    {
        await Status(HttpStatusCode.BadRequest, (await Admin()).PutAsJsonAsync(ArticleUrl, Edit()));
        Assert.False(await Cms.AboutPages.AnyAsync(p => p.Slug == _key));
    }

    [Fact]
    public async Task B06_010_RejectLongTitleWithoutOverwritingArticle()
    {
        await Article();
        var body = new { title = new string('a', 201), content = "New" };
        await Status(HttpStatusCode.BadRequest, (await Admin()).PutAsJsonAsync(ArticleUrl, body));
        Assert.True(await Cms.AboutPages.AnyAsync(p => p.Slug == _key && p.Content == "Body"));
    }

    [Fact]
    public async Task B06_011_BlankBodyCannotReplacePublishedText()
    {
        await Article(true);
        var body = new { title = "Edit", content = "   " };
        await Status(HttpStatusCode.BadRequest, (await Admin()).PutAsJsonAsync(ArticleUrl, body));
        Assert.Equal("Body", (await Data(Guest().GetAsync(ArticleUrl))).GetProperty("content").GetString());
    }

    [Fact]
    public async Task B06_012_ExplicitNullClearsBannerOnDraft()
    {
        await Article();
        var body = new { title = "Edit", content = "Revised", bannerUrl = (string?)null, isPublished = false };
        await Data((await Admin()).PutAsJsonAsync(ArticleUrl, body));
        Assert.True(await Cms.AboutPages.AnyAsync(p => p.Slug == _key && p.BannerUrl == null && !p.IsPublished));
    }
}
