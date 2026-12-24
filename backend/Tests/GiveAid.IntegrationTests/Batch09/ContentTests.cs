using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using GiveAid.IntegrationTests.Batch04;
using GiveAid.IntegrationTests.Fixtures;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Content.Api.Data;
using Content.Api.Data.Entities;
using Microsoft.Extensions.Caching.Memory;

namespace GiveAid.IntegrationTests.Batch09;

[Collection("GiveAidIntegration")]
public sealed partial class ContentTests(GiveAidPlatformFixture platform) : GatewayCase(platform)
{
    private readonly AsyncServiceScope _scope = platform.ContentFactory.Services.CreateAsyncScope();
    private ContentDbContext Cms => _scope.ServiceProvider.GetRequiredService<ContentDbContext>();
    private readonly string _key = "b09-" + Guid.NewGuid().ToString("N");

    public override async Task DisposeAsync()
    {
        try
        {
            var tickets = Cms.Queries.Where(q => q.Subject.StartsWith(_key));
            var ids = tickets.Select(q => q.Id);
            await Cms.QueryReplies.Where(r => ids.Contains(r.QueryId)).ExecuteDeleteAsync();
            await Cms.QueryStatusHistories.Where(h => ids.Contains(h.QueryId)).ExecuteDeleteAsync();
            await tickets.ExecuteDeleteAsync();
            await Cms.NgoCauses.Where(x => x.Ngo!.Name.StartsWith(_key)).ExecuteDeleteAsync();
            await Cms.Ngos.Where(n => n.Name.StartsWith(_key)).ExecuteDeleteAsync();
            await Cms.Causes.Where(c => c.Slug.StartsWith(_key)).ExecuteDeleteAsync();
            _scope.ServiceProvider.GetRequiredService<IMemoryCache>().Remove("ngos:list:default");
        }
        finally
        {
            await _scope.DisposeAsync();
            await base.DisposeAsync();
        }
    }

    private static int Id(JsonElement item) => item.GetProperty("id").GetInt32();
    private static int[] Ids(JsonElement list) => list.EnumerateArray().Select(Id).ToArray();
}
