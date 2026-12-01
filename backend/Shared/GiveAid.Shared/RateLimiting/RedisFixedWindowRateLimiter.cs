using System.Collections.Concurrent;
using System.Security.Cryptography;
using System.Text;
using System.Threading.RateLimiting;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using StackExchange.Redis;

namespace GiveAid.Shared.RateLimiting;

public sealed class RedisRateLimitOptions
{
    public const string SectionName = "Redis";

    public string ConnectionString { get; set; } = string.Empty;
    public bool RequireDistributed { get; set; }
}

public sealed record DistributedRateLimitLease(bool IsAcquired, int CurrentCount, TimeSpan? RetryAfter);

public interface IDistributedFixedWindowStore
{
    ValueTask<DistributedRateLimitLease> AcquireAsync(
        string policyName,
        string partitionKey,
        int permitLimit,
        TimeSpan window,
        CancellationToken cancellationToken = default);
}

public sealed class RedisFixedWindowStore : IDistributedFixedWindowStore, IDisposable
{
    private const string AtomicFixedWindowLua = @"
local current = redis.call('INCR', KEYS[1])
if current == 1 then
    redis.call('PEXPIRE', KEYS[1], ARGV[1])
end
local ttl = redis.call('PTTL', KEYS[1])
return { current, ttl }
";

    private readonly IConnectionMultiplexer? _multiplexer;
    private readonly bool _requireDistributed;
    private readonly ILogger<RedisFixedWindowStore> _logger;
    private readonly ConcurrentDictionary<string, BucketCounter> _inMemoryFallback = new(StringComparer.Ordinal);
    private readonly bool _ownsMultiplexer;

    private sealed class BucketCounter
    {
        public long BucketId;
        public int Count;
    }

    public RedisFixedWindowStore(
        IOptions<RedisRateLimitOptions> options,
        IConfiguration configuration,
        IHostEnvironment? environment = null,
        ILogger<RedisFixedWindowStore>? logger = null)
        : this(
            ResolveConnectionString(options.Value, configuration),
            ResolveRequireDistributed(options.Value, configuration, environment),
            multiplexer: null,
            logger: logger)
    {
    }

    internal RedisFixedWindowStore(
        string? connectionString,
        bool requireDistributed,
        IConnectionMultiplexer? multiplexer = null,
        ILogger<RedisFixedWindowStore>? logger = null)
    {
        _requireDistributed = requireDistributed;
        _logger = logger ?? Microsoft.Extensions.Logging.Abstractions.NullLogger<RedisFixedWindowStore>.Instance;

        if (multiplexer != null)
        {
            _multiplexer = multiplexer;
            _ownsMultiplexer = false;
            return;
        }

        if (!string.IsNullOrWhiteSpace(connectionString))
        {
            try
            {
                var configOptions = ConfigurationOptions.Parse(connectionString);
                if (!requireDistributed)
                {
                    configOptions.AbortOnConnectFail = false;
                }
                _multiplexer = ConnectionMultiplexer.Connect(configOptions);
                _ownsMultiplexer = true;
            }
            catch (Exception ex) when (!requireDistributed)
            {
                _logger.LogWarning(ex, "Không thể kết nối Redis ở chế độ fallback single-instance; sử dụng In-Memory rate limiter.");
                _multiplexer = null;
            }
        }
        else if (requireDistributed)
        {
            throw new InvalidOperationException(
                "Redis:ConnectionString (hoặc REDIS_CONNECTION_STRING) bắt buộc khi Redis:RequireDistributed=true.");
        }
    }

    private static string? ResolveConnectionString(RedisRateLimitOptions options, IConfiguration configuration)
    {
        return !string.IsNullOrWhiteSpace(options.ConnectionString)
            ? options.ConnectionString.Trim()
            : configuration["REDIS_CONNECTION_STRING"]?.Trim();
    }

    private static bool ResolveRequireDistributed(RedisRateLimitOptions options, IConfiguration configuration, IHostEnvironment? env)
    {
        if (options.RequireDistributed)
        {
            return true;
        }

        if (bool.TryParse(configuration["REDIS_REQUIRED"], out var envRequired))
        {
            return envRequired;
        }

        return env != null && !env.IsDevelopment() && !string.IsNullOrWhiteSpace(ResolveConnectionString(options, configuration));
    }

    public async ValueTask<DistributedRateLimitLease> AcquireAsync(
        string policyName,
        string partitionKey,
        int permitLimit,
        TimeSpan window,
        CancellationToken cancellationToken = default)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(policyName);
        if (permitLimit <= 0)
        {
            return new DistributedRateLimitLease(false, 0, window);
        }

        var windowMs = Math.Max((long)window.TotalMilliseconds, 1000L);
        var nowMs = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();
        var bucket = nowMs / windowMs;
        var hashedPartition = HashPartitionKey(partitionKey);

        if (_multiplexer != null && _multiplexer.IsConnected)
        {
            try
            {
                var db = _multiplexer.GetDatabase();
                var key = (RedisKey)$"giveaid:rl:{policyName}:{hashedPartition}:{bucket}";
                var ttlMs = windowMs + 2000L;

                var rawResult = await db.ScriptEvaluateAsync(
                    AtomicFixedWindowLua,
                    [key],
                    [ttlMs]);

                var values = (RedisResult[]?)rawResult;
                if (values is { Length: >= 2 })
                {
                    var currentCount = (int)values[0];
                    var remainingTtlMs = (long)values[1];
                    var retryAfter = remainingTtlMs > 0
                        ? TimeSpan.FromMilliseconds(remainingTtlMs)
                        : window;

                    return new DistributedRateLimitLease(
                        IsAcquired: currentCount <= permitLimit,
                        CurrentCount: currentCount,
                        RetryAfter: currentCount <= permitLimit ? null : retryAfter);
                }
            }
            catch (Exception ex) when (!_requireDistributed)
            {
                _logger.LogWarning(ex, "Redis rate-limit error cho policy {Policy}; fallback sang In-Memory tạm thời.", policyName);
            }
        }
        else if (_requireDistributed)
        {
            throw new InvalidOperationException(
                $"Redis distributed rate limiter không khả dụng cho policy '{policyName}' khi RequireDistributed=true.");
        }

        return AcquireInMemory(policyName, hashedPartition, bucket, permitLimit, windowMs, nowMs);
    }

    private DistributedRateLimitLease AcquireInMemory(
        string policyName,
        string hashedPartition,
        long bucket,
        int permitLimit,
        long windowMs,
        long nowMs)
    {
        var key = $"{policyName}:{hashedPartition}";
        var counter = _inMemoryFallback.GetOrAdd(key, _ => new BucketCounter { BucketId = bucket, Count = 0 });
        int count;
        lock (counter)
        {
            if (counter.BucketId != bucket)
            {
                counter.BucketId = bucket;
                counter.Count = 0;
            }

            counter.Count++;
            count = counter.Count;
        }

        var remainingMs = Math.Max(windowMs - (nowMs % windowMs), 100L);
        return new DistributedRateLimitLease(
            IsAcquired: count <= permitLimit,
            CurrentCount: count,
            RetryAfter: count <= permitLimit ? null : TimeSpan.FromMilliseconds(remainingMs));
    }

    private static string HashPartitionKey(string partitionKey)
    {
        var raw = string.IsNullOrWhiteSpace(partitionKey) ? "anonymous" : partitionKey.Trim();
        var hash = SHA256.HashData(Encoding.UTF8.GetBytes(raw));
        return Convert.ToHexString(hash.AsSpan(0, 16)).ToLowerInvariant();
    }

    public void Dispose()
    {
        if (_ownsMultiplexer)
        {
            _multiplexer?.Dispose();
        }
    }
}

public sealed class DistributedRateLimiterPartition(
    IDistributedFixedWindowStore store,
    string policyName,
    string partitionKey,
    int permitLimit,
    TimeSpan window) : RateLimiter
{
    public override TimeSpan? IdleDuration => TimeSpan.Zero;

    public override RateLimiterStatistics? GetStatistics() => null;

    protected override RateLimitLease AttemptAcquireCore(int permitCount)
    {
        var result = store.AcquireAsync(policyName, partitionKey, permitLimit, window, CancellationToken.None)
            .AsTask()
            .GetAwaiter()
            .GetResult();
        return new SimpleDistributedLease(result.IsAcquired, result.RetryAfter);
    }

    protected override async ValueTask<RateLimitLease> AcquireAsyncCore(int permitCount, CancellationToken cancellationToken)
    {
        var result = await store.AcquireAsync(policyName, partitionKey, permitLimit, window, cancellationToken);
        return new SimpleDistributedLease(result.IsAcquired, result.RetryAfter);
    }

    private sealed class SimpleDistributedLease(bool isAcquired, TimeSpan? retryAfter) : RateLimitLease
    {
        public override bool IsAcquired => isAcquired;

        public override IEnumerable<string> MetadataNames =>
            retryAfter.HasValue ? [MetadataName.RetryAfter.Name] : [];

        public override bool TryGetMetadata(string metadataName, out object? metadata)
        {
            if (retryAfter.HasValue && string.Equals(metadataName, MetadataName.RetryAfter.Name, StringComparison.Ordinal))
            {
                metadata = retryAfter.Value;
                return true;
            }

            metadata = null;
            return false;
        }
    }
}

public static class DistributedRateLimitingServiceCollectionExtensions
{
    public static IServiceCollection AddGiveAidDistributedRateLimiting(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        services.Configure<RedisRateLimitOptions>(configuration.GetSection(RedisRateLimitOptions.SectionName));
        services.AddSingleton<IDistributedFixedWindowStore, RedisFixedWindowStore>();
        return services;
    }

    public static RateLimitPartition<string> CreateDistributedFixedWindowPartition(
        string policyName,
        string partitionKey,
        IDistributedFixedWindowStore store,
        int permitLimit,
        TimeSpan window)
    {
        var key = $"{policyName}:{partitionKey}";
        return RateLimitPartition.Get(
            key,
            _ => new DistributedRateLimiterPartition(store, policyName, partitionKey, permitLimit, window));
    }
}
