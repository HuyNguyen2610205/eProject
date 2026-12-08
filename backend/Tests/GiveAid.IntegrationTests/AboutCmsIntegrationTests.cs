using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Content.Api.Data;
using Content.Api.Data.Entities;
using GiveAid.IntegrationTests.Fixtures;
using Microsoft.Extensions.DependencyInjection;

namespace GiveAid.IntegrationTests;

[Collection("GiveAidIntegration")]
public class AboutCmsIntegrationTests(GiveAidPlatformFixture fixture)
{
    [Fact]
    public async Task FreshDatabase_ContainsAllSevenAboutPages()
    {
        using var guest = fixture.CreateGatewayClient();
        var response = await guest.GetFromJsonAsync<JsonElement>("/api/content/about");
        var slugs = response.GetProperty("data").EnumerateArray()
            .Select(page => page.GetProperty("slug").GetString()).ToHashSet();
        string[] expected = ["what-we-do", "our-mission", "our-team", "career-with-us",
            "our-achievements", "our-supporters", "read-about-us"];
        Assert.All(expected, slug => Assert.Contains(slug, slugs));
        Assert.Equal(HttpStatusCode.Unauthorized, (await guest.GetAsync("/api/content/about/admin")).StatusCode);
    }

    [Fact]
    public async Task PublicArticle_ReturnsPublishedContentAnd404ForUnpublishedOrMissingSlug()
    {
        var slug = "about-test-" + Guid.NewGuid().ToString("N");
        await using var scope = fixture.ContentFactory.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<ContentDbContext>();
        var page = new AboutPage { Slug = slug, Title = "Test article", Content = "Published body" };
        db.AboutPages.Add(page);
        await db.SaveChangesAsync();

        using var guest = fixture.CreateGatewayClient();
        var url = "/api/content/about/" + slug;
        var published = await guest.GetFromJsonAsync<JsonElement>(url);
        Assert.Equal(page.Content, published.GetProperty("data").GetProperty("content").GetString());

        page.IsPublished = false;
        await db.SaveChangesAsync();
        Assert.Equal(HttpStatusCode.NotFound, (await guest.GetAsync(url)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await guest.GetAsync(url + "-missing")).StatusCode);
    }
}
