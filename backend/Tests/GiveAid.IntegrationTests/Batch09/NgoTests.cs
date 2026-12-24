using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Content.Api.Data.Entities;
using Microsoft.EntityFrameworkCore;

namespace GiveAid.IntegrationTests.Batch09;

public sealed partial class ContentTests
{
    private const string Ngos = "/api/content/ngos";

    private async Task<int> Category()
    {
        var slug = _key + Guid.NewGuid().ToString("N");
        var row = new Cause { Slug = slug, Name = slug };
        Cms.Causes.Add(row);
        await Cms.SaveChangesAsync();
        return row.Id;
    }

    private async Task<int> Host(bool active = true, int? category = null, string suffix = "", int order = 0)
    {
        var row = new Ngo { Name = _key + suffix, IsActive = active, DisplayOrder = order };
        if (category.HasValue) row.NgoCauses.Add(new NgoCause { CauseId = category.Value });
        Cms.Ngos.Add(row);
        await Cms.SaveChangesAsync();
        return row.Id;
    }

    private static int[] Categories(JsonElement row) => row.GetProperty("causes").EnumerateArray()
        .Select(c => c.GetProperty("causeId").GetInt32()).Order().ToArray();

    private static async Task<JsonElement> Create(HttpClient admin, object body)
    {
        using var response = await admin.PostAsJsonAsync(Ngos, body);
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var json = await response.Content.ReadFromJsonAsync<JsonElement>();
        var item = json.GetProperty("data");
        Assert.EndsWith("/" + Id(item), response.Headers.Location?.AbsolutePath);
        return item;
    }

    [Fact]
    public async Task B09_001_CreateNormalizesContactAndOptionalFields()
    {
        var item = await Create(await Admin(), new { name = $"  {_key} ", contactEmail = "NGO@EXAMPLE.TEST",
            phone = "+123456789", address = "  Hanoi ", description = "  Team ", website = " https://example.test ",
            logoUrl = " /image.png ", displayOrder = 37 });
        Assert.Equal(_key, item.GetProperty("name").GetString());
        Assert.Equal("ngo@example.test", item.GetProperty("contactEmail").GetString());
        Assert.Equal("Hanoi", item.GetProperty("address").GetString());
        Assert.Equal("Team", item.GetProperty("description").GetString());
        Assert.Equal("https://example.test", item.GetProperty("website").GetString());
        Assert.Equal("/image.png", item.GetProperty("logoUrl").GetString());
        Assert.Equal(37, item.GetProperty("displayOrder").GetInt32());
    }

    [Fact]
    public async Task B09_002_DuplicateCategoryIdsCreateOneLink()
    {
        var id = await Category();
        var item = await Create(await Admin(), new { name = _key, causeIds = new[] { id, id } });
        Assert.Equal(new[] { id }, Categories(item));
        Assert.Equal(1, await Cms.NgoCauses.CountAsync(x => x.CauseId == id));
    }

    [Fact]
    public async Task B09_003_EmptyCategoriesAllowInactiveCreation()
    {
        var item = await Create(await Admin(), new { name = _key, causeIds = Array.Empty<int>(), isActive = false });
        Assert.Empty(Categories(item));
        Assert.False(item.GetProperty("isActive").GetBoolean());
        await Status(HttpStatusCode.NotFound, Guest().GetAsync($"{Ngos}/{Id(item)}"));
    }

    [Fact]
    public async Task B09_004_CreateRefreshesWarmPublicDirectory()
    {
        var guest = Guest();
        await Data(guest.GetAsync(Ngos));
        var item = await Create(await Admin(), new { name = _key });
        Assert.Contains(Id(item), Ids(await Data(guest.GetAsync(Ngos))));
    }

    [Fact]
    public async Task B09_005_FilterSeparatesLinkedAndUnrelatedNgos()
    {
        var category = await Category();
        var id = await Host(category: category);
        await Host(category: await Category(), suffix: "other");
        Assert.Equal(new[] { id }, Ids(await Data(Guest().GetAsync($"{Ngos}?causeId={category}"))));
    }

    [Fact]
    public async Task B09_006_AdminFilterIncludesOnlyMatchingHiddenRows()
    {
        var category = await Category();
        var id = await Host(false, category);
        await Host(false, await Category(), "other");
        var result = await Data((await Admin()).GetAsync($"{Ngos}?includeInactive=true&causeId={category}"));
        Assert.Equal(new[] { id }, Ids(result));
        Assert.Empty(Ids(await Data(Guest().GetAsync($"{Ngos}?causeId={category}"))));
    }

    [Fact]
    public async Task B09_007_ZeroFilterPreservesPublicVisibility()
    {
        var visible = await Host();
        var hidden = await Host(false, suffix: "hidden");
        var ids = Ids(await Data(Guest().GetAsync(Ngos + "?causeId=0")));
        Assert.Contains(visible, ids);
        Assert.DoesNotContain(hidden, ids);
    }

    [Fact]
    public async Task B09_008_CategoryOrdersByPriorityThenName()
    {
        var category = await Category();
        var b = await Host(true, category, "B", 2);
        var a = await Host(true, category, "A", 2);
        var z = await Host(true, category, "Z", 1);
        Assert.Equal(new[] { z, a, b }, Ids(await Data(Guest().GetAsync($"{Ngos}?causeId={category}"))));
    }

    [Fact]
    public async Task B09_009_MissingAdminDetailReturnsNotFound()
    {
        await Status(HttpStatusCode.NotFound, (await Admin()).GetAsync(Ngos + "/admin/2147483647"));
    }

    [Fact]
    public async Task B09_010_MissingToggleReturnsNotFound()
    {
        await Status(HttpStatusCode.NotFound, (await Admin()).PatchAsync(Ngos + "/2147483647/toggle-status", null));
    }

    [Fact]
    public async Task B09_011_MissingUpdateCannotCreateNgo()
    {
        await Status(HttpStatusCode.BadRequest, (await Admin()).PutAsJsonAsync(Ngos + "/2147483647", new { name = _key }));
        Assert.False(await Cms.Ngos.AnyAsync(n => n.Name == _key));
    }

    [Fact]
    public async Task B09_012_OmittedCategoryListPreservesLinks()
    {
        var category = await Category();
        var id = await Host(category: category);
        var item = await Data((await Admin()).PutAsJsonAsync($"{Ngos}/{id}", new { name = _key + "edited" }));
        Assert.Equal(new[] { category }, Categories(item));
    }

    [Fact]
    public async Task B09_013_ExplicitEmptyListClearsLinks()
    {
        var id = await Host(category: await Category());
        var item = await Data((await Admin()).PutAsJsonAsync($"{Ngos}/{id}", new { name = _key, causeIds = Array.Empty<int>() }));
        Assert.Empty(Categories(item));
        Assert.False(await Cms.NgoCauses.AnyAsync(x => x.NgoId == id));
    }

    [Fact]
    public async Task B09_014_ReplaceLinksKeepsOverlapWithoutDuplicates()
    {
        var first = await Category();
        var next = await Category();
        var id = await Host(category: first);
        var item = await Data((await Admin()).PutAsJsonAsync($"{Ngos}/{id}", new { name = _key, causeIds = new[] { next, first, next } }));
        Assert.Equal(new[] { first, next }, Categories(item));
    }

    [Fact]
    public async Task B09_015_MixedInvalidUpdateRollsBackNameVisibilityAndLinks()
    {
        var original = await Category();
        var id = await Host(category: original);
        await Status(HttpStatusCode.BadRequest, (await Admin()).PutAsJsonAsync($"{Ngos}/{id}",
            new { name = _key + "changed", isActive = false, causeIds = new[] { await Category(), int.MaxValue } }));
        var item = await Data(Guest().GetAsync($"{Ngos}/{id}"));
        Assert.Equal(_key, item.GetProperty("name").GetString());
        Assert.Equal(new[] { original }, Categories(item));
    }

    [Fact]
    public async Task B09_016_UpdateRefreshesCachedDirectoryAndContact()
    {
        var id = await Host();
        var guest = Guest();
        Assert.Contains(id, Ids(await Data(guest.GetAsync(Ngos))));
        await Data((await Admin()).PutAsJsonAsync($"{Ngos}/{id}", new { name = _key, contactEmail = "TEAM@EXAMPLE.TEST",
            description = " Updated ", address = " Street ", phone = "1234567", logoUrl = " /new ", website = " https://example.test " }));
        var item = (await Data(guest.GetAsync(Ngos))).EnumerateArray().Single(x => Id(x) == id);
        Assert.Equal("team@example.test", item.GetProperty("contactEmail").GetString());
        Assert.Equal("Updated", item.GetProperty("description").GetString());
        Assert.Equal("Street", item.GetProperty("address").GetString());
    }

    [Fact]
    public async Task B09_017_ToggleRestoresPreviouslyHiddenNgoInWarmList()
    {
        var id = await Host(false);
        var guest = Guest();
        Assert.DoesNotContain(id, Ids(await Data(guest.GetAsync(Ngos))));
        Assert.True((await Data((await Admin()).PatchAsync($"{Ngos}/{id}/toggle-status", null))).GetBoolean());
        Assert.Contains(id, Ids(await Data(guest.GetAsync(Ngos))));
    }

    [Fact]
    public async Task B09_018_PhilanthropistCannotTogglePartner()
    {
        var id = await Host();
        await Status(HttpStatusCode.Forbidden, (await Login(await Account("Philanthropist"))).PatchAsync($"{Ngos}/{id}/toggle-status", null));
        Assert.True(await Cms.Ngos.AnyAsync(n => n.Id == id && n.IsActive));
    }

    [Fact]
    public async Task B09_019_InvalidContactDoesNotOverwriteExistingName()
    {
        var id = await Host();
        await Status(HttpStatusCode.BadRequest, (await Admin()).PutAsJsonAsync($"{Ngos}/{id}",
            new { name = _key + "edited", contactEmail = "invalid" }));
        Assert.True(await Cms.Ngos.AnyAsync(n => n.Id == id && n.Name == _key));
    }

    [Fact]
    public async Task B09_020_MemberCannotAssignCategory()
    {
        var id = await Host();
        await Status(HttpStatusCode.Forbidden, (await Login(await Account())).PutAsJsonAsync($"{Ngos}/{id}",
            new { name = _key, causeIds = new[] { await Category() } }));
        Assert.False(await Cms.NgoCauses.AnyAsync(x => x.NgoId == id));
    }
}
