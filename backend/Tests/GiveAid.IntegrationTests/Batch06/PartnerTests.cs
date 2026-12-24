using System.Net;
using System.Net.Http.Json;
using Content.Api.Data.Entities;
using Microsoft.EntityFrameworkCore;

namespace GiveAid.IntegrationTests.Batch06;

public sealed partial class CmsTests
{
    private async Task<Partner> Sponsor(string suffix = "", int order = 0, bool active = true)
    {
        var partner = new Partner
        {
            Name = _key + suffix, LogoUrl = Image, DisplayOrder = order,
            IsActive = active, Website = "https://example.test", Description = "Original"
        };
        Cms.Partners.Add(partner);
        await Cms.SaveChangesAsync();
        return partner;
    }

    private object SponsorBody(bool active = true) => new { name = _key, logoUrl = Image, isActive = active };

    [Fact]
    public async Task B06_013_GuestCannotCreateSponsor()
    {
        await Status(HttpStatusCode.Unauthorized, Guest().PostAsJsonAsync(Partners, SponsorBody()));
        Assert.False(await Cms.Partners.AnyAsync(p => p.Name == _key));
    }

    [Fact]
    public async Task B06_014_MemberCannotDeactivateSponsor()
    {
        var row = await Sponsor();
        var client = await Login(await Account());
        await Status(HttpStatusCode.Forbidden, client.PutAsJsonAsync($"{Partners}/{row.Id}", SponsorBody(false)));
        Assert.True(await Cms.Partners.AnyAsync(p => p.Id == row.Id && p.IsActive));
    }

    [Fact]
    public async Task B06_015_PhilanthropistCannotDeleteSponsor()
    {
        var row = await Sponsor();
        var client = await Login(await Account("Philanthropist"));
        await Status(HttpStatusCode.Forbidden, client.DeleteAsync($"{Partners}/{row.Id}"));
        Assert.True(await Cms.Partners.AnyAsync(p => p.Id == row.Id));
    }

    [Fact]
    public async Task B06_016_MinimalPartnerDefaultsToVisibleAndOrderZero()
    {
        var body = new { name = _key, logoUrl = Image };
        var item = await Created((await Admin()).PostAsJsonAsync(Partners, body));
        var row = await Cms.Partners.SingleAsync(p => p.Name == _key);
        Assert.Equal(row.Id, Id(item));
        Assert.True(row.IsActive);
        Assert.Equal(0, row.DisplayOrder);
        Assert.Null(row.Website);
        Assert.Null(row.Description);
    }

    [Fact]
    public async Task B06_017_TrimContactFieldsBeforeSaving()
    {
        var body = new { name = $" {_key} ", logoUrl = $" {Image} ", website = " https://example.test/ ", description = " Đồng hành " };
        await Created((await Admin()).PostAsJsonAsync(Partners, body));
        var row = await Cms.Partners.SingleAsync(p => p.Name == _key);
        Assert.Equal(Image, row.LogoUrl);
        Assert.Equal("https://example.test/", row.Website);
        Assert.Equal("Đồng hành", row.Description);
    }

    [Fact]
    public async Task B06_018_InactiveCreationIsOnlyInAdminInventory()
    {
        var admin = await Admin();
        var id = Id(await Created(admin.PostAsJsonAsync(Partners, SponsorBody(false))));
        Assert.DoesNotContain(await List(Guest(), Partners), p => Id(p) == id);
        var row = Assert.Single(await List(admin, Partners + "?includeInactive=true"), p => Id(p) == id);
        Assert.False(row.GetProperty("isActive").GetBoolean());
    }

    [Fact]
    public async Task B06_019_TiedRanksUseAlphabeticalOrder()
    {
        var b = await Sponsor("B", 4);
        var a = await Sponsor("A", 4);
        var first = await Sponsor("Z", 1);
        var ids = (await List(Guest(), Partners)).Where(p => p.GetProperty("name").GetString()!.StartsWith(_key)).Select(Id);
        Assert.Equal(new[] { first.Id, a.Id, b.Id }, ids);
    }

    [Fact]
    public async Task B06_020_UpdatingOrderAndLinksPreservesCreationTime()
    {
        var row = await Sponsor();
        var body = new { name = _key + " v2", logoUrl = Image, website = " https://new.example.test ", description = " Mới ", displayOrder = 37 };
        await Data((await Admin()).PutAsJsonAsync($"{Partners}/{row.Id}", body));
        var saved = await Cms.Partners.AsNoTracking().SingleAsync(p => p.Id == row.Id);
        Assert.Equal(37, saved.DisplayOrder);
        Assert.Equal("Mới", saved.Description);
        Assert.Equal("https://new.example.test", saved.Website);
        Assert.Equal(row.CreatedAt, saved.CreatedAt);
    }

    [Fact]
    public async Task B06_021_ReactivationClearsRemovedOptionalFields()
    {
        var row = await Sponsor(active: false);
        await Data((await Admin()).PutAsJsonAsync($"{Partners}/{row.Id}", SponsorBody()));
        Assert.Contains(await List(Guest(), Partners), p => Id(p) == row.Id);
        Assert.True(await Cms.Partners.AnyAsync(p => p.Id == row.Id && p.Description == null && p.Website == null));
    }

    [Fact]
    public async Task B06_022_RejectPartnerWithoutLogo()
    {
        await Status(HttpStatusCode.BadRequest, (await Admin()).PostAsJsonAsync(Partners, new { name = _key }));
        Assert.False(await Cms.Partners.AnyAsync(p => p.Name == _key));
    }

    [Fact]
    public async Task B06_023_RejectLongWebsiteWithoutChangingVisibility()
    {
        var row = await Sponsor();
        var body = new { name = _key, logoUrl = Image, website = new string('w', 251), isActive = false };
        await Status(HttpStatusCode.BadRequest, (await Admin()).PutAsJsonAsync($"{Partners}/{row.Id}", body));
        Assert.True(await Cms.Partners.AnyAsync(p => p.Id == row.Id && p.IsActive && p.Website == row.Website));
    }

    [Fact]
    public async Task B06_024_StaleEditCannotRecreateDeletedPartner()
    {
        var row = await Sponsor();
        var admin = await Admin();
        await Data(admin.DeleteAsync($"{Partners}/{row.Id}"));
        await Status(HttpStatusCode.BadRequest, admin.PutAsJsonAsync($"{Partners}/{row.Id}", SponsorBody()));
        Assert.False(await Cms.Partners.AnyAsync(p => p.Name == _key));
    }

    [Fact]
    public async Task B06_025_RepeatedDeleteReturnsNotFound()
    {
        var url = $"{Partners}/{(await Sponsor()).Id}";
        var admin = await Admin();
        Assert.True((await Data(admin.DeleteAsync(url))).GetBoolean());
        await Status(HttpStatusCode.NotFound, admin.DeleteAsync(url));
    }

    [Fact]
    public async Task B06_026_RemoveHiddenPartnerPreservesPublicSibling()
    {
        var hidden = await Sponsor("hidden", active: false);
        var visible = await Sponsor("visible");
        await Data((await Admin()).DeleteAsync($"{Partners}/{hidden.Id}"));
        Assert.False(await Cms.Partners.AnyAsync(p => p.Id == hidden.Id));
        Assert.Contains(await List(Guest(), Partners), p => Id(p) == visible.Id);
    }
}
