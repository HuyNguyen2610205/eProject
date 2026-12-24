using System.Text.Json;
using System.Threading.RateLimiting;
using GiveAid.Shared;
using GiveAid.Shared.RateLimiting;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging.Abstractions;
using Moq;
using StackExchange.Redis;

namespace GiveAid.Tests.Batch17;

public class SharedTests
{
    private static readonly TimeSpan Window = TimeSpan.FromMinutes(10);

    private static async Task<(HttpResponse Response, JsonElement Body)> Failure(string environment, Exception exception)
    {
        var context = new DefaultHttpContext();
        using var stream = new MemoryStream();
        context.Response.Body = stream;
        var host = Mock.Of<IHostEnvironment>(h => h.EnvironmentName == environment);
        var middleware = new GlobalExceptionHandlerMiddleware(_ => throw exception,
            NullLogger<GlobalExceptionHandlerMiddleware>.Instance, host);
        await middleware.InvokeAsync(context);
        Assert.Equal("application/json", context.Response.ContentType);
        return (context.Response, JsonSerializer.Deserialize<JsonElement>(stream.ToArray()));
    }

    [Fact]
    public async Task B17_025_ProductionFailureHidesInternalDetails()
    {
        var (response, body) = await Failure("Production", new InvalidOperationException("internal marker"));
        Assert.Equal(500, response.StatusCode);
        Assert.False(body.GetProperty("success").GetBoolean());
        Assert.DoesNotContain("internal marker", body.ToString());
        Assert.DoesNotContain("InvalidOperationException", body.ToString());
    }

    [Fact]
    public async Task B17_026_DevelopmentIncludesDiagnosticTypeAndStack()
    {
        var (_, body) = await Failure("Development", new ArgumentException("bad test input"));
        Assert.Equal("bad test input", body.GetProperty("message").GetString());
        var errors = body.GetProperty("errors");
        Assert.Equal("System.ArgumentException", errors[0].GetString());
        Assert.False(string.IsNullOrWhiteSpace(errors[1].GetString()));
    }

    [Fact]
    public async Task B17_027_DistributedOutageReturnsRetryHintEvenInDevelopment()
    {
        var (response, body) = await Failure("Development", new DistributedRateLimiterUnavailableException("store"));
        Assert.Equal(503, response.StatusCode);
        Assert.Equal("5", response.Headers.RetryAfter.ToString());
        Assert.Equal("SERVICE_UNAVAILABLE", body.GetProperty("errors")[0].GetString());
    }

    [Fact]
    public async Task B17_028_DisabledPolicyDoesNotSpendQuota()
    {
        using var store = new RedisFixedWindowStore(null, false);
        Assert.Equal(new DistributedRateLimitLease(false, 0, Window), await store.AcquireAsync("read", "A", 0, Window));
        Assert.True((await store.AcquireAsync("read", "A", 1, Window)).IsAcquired);
    }

    [Fact]
    public async Task B17_029_AnonymousRequestsShareQuotaButDifferentPoliciesDoNot()
    {
        using var store = new RedisFixedWindowStore(null, false);
        Assert.True((await store.AcquireAsync("read", " ", 1, Window)).IsAcquired);
        Assert.False((await store.AcquireAsync("read", "", 1, Window)).IsAcquired);
        Assert.True((await store.AcquireAsync("write", "", 1, Window)).IsAcquired);
    }

    [Fact]
    public async Task B17_030_LeaseMetadataExistsOnlyForDeniedRequests()
    {
        using var store = new RedisFixedWindowStore(null, false);
        using var partition = new DistributedRateLimiterPartition(store, "read", "member", 1, Window);
        using var first = partition.AttemptAcquire();
        Assert.True(first.IsAcquired);
        Assert.Empty(first.MetadataNames);
        Assert.False(first.TryGetMetadata(MetadataName.RetryAfter, out _));
        using var second = await partition.AcquireAsync();
        Assert.False(second.IsAcquired);
        Assert.Contains(MetadataName.RetryAfter.Name, second.MetadataNames);
        Assert.False(second.TryGetMetadata("other", out _));
        Assert.True(second.TryGetMetadata(MetadataName.RetryAfter, out var delay));
        Assert.InRange(delay, TimeSpan.FromMilliseconds(100), Window);
    }

    private static RedisFixedWindowStore Connected(bool required, params int[] reply)
    {
        var database = new Mock<IDatabase>(MockBehavior.Strict);
        database.Setup(d => d.ScriptEvaluateAsync(It.IsAny<string>(), It.IsAny<RedisKey[]>(),
            It.IsAny<RedisValue[]>(), CommandFlags.None))
            .ReturnsAsync(RedisResult.Create(reply.Select(x => RedisResult.Create((RedisValue)x)).ToArray()));
        var redis = new Mock<IConnectionMultiplexer>();
        redis.SetupGet(x => x.IsConnected).Returns(true);
        redis.Setup(x => x.GetDatabase(-1, null)).Returns(database.Object);
        return new RedisFixedWindowStore(null, required, redis.Object);
    }

    [Fact]
    public async Task B17_031_MalformedRedisReplyBlocksDistributedRequests()
    {
        using var store = Connected(true, 1);
        await Assert.ThrowsAsync<DistributedRateLimiterUnavailableException>(() =>
            store.AcquireAsync("read", "member", 2, Window).AsTask());
    }

    [Fact]
    public async Task B17_032_OptionalRedisFallsBackToEnforcedLocalQuotaOnEmptyReply()
    {
        using var store = Connected(false);
        Assert.True((await store.AcquireAsync("read", "member", 1, Window)).IsAcquired);
        Assert.False((await store.AcquireAsync("read", "member", 1, Window)).IsAcquired);
    }

    [Fact]
    public async Task B17_033_ExpiredRedisTtlUsesConfiguredWindowForRetry()
    {
        using var store = Connected(true, 4, -1);
        Assert.Equal(new DistributedRateLimitLease(false, 4, Window), await store.AcquireAsync("read", "A", 3, Window));
    }

    [Fact]
    public async Task B17_034_RedisCountAtLimitAllowsLastPermitWithoutRetry()
    {
        using var store = Connected(true, 3, 1250);
        Assert.Equal(new DistributedRateLimitLease(true, 3, null), await store.AcquireAsync("read", "A", 3, Window));
    }
}
