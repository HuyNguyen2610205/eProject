using System.Collections.Concurrent;
using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.RateLimiting;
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

/// <summary>
/// Exception ném ra khi distributed Redis rate limiter bắt buộc ở Staging/Production bị mất kết nối hoặc cấu hình sai (fail-closed, không fallback In-Memory).
/// </summary>
public sealed class DistributedRateLimiterUnavailableException : InvalidOperationException
{
    public DistributedRateLimiterUnavailableException(string message)
        : base(message)
    {
    }

    public DistributedRateLimiterUnavailableException(string message, Exception innerException)
        : base(message, innerException)
    {
    }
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
            logger: logger,
            requirePassword: IsNonDevelopmentEnvironment(environment))
    {
    }

    internal RedisFixedWindowStore(
        string? connectionString,
        bool requireDistributed,
        IConnectionMultiplexer? multiplexer = null,
        ILogger<RedisFixedWindowStore>? logger = null,
        bool requirePassword = false)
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
            var configOptions = ConfigurationOptions.Parse(connectionString);
            if (requirePassword && string.IsNullOrWhiteSpace(configOptions.Password))
            {
                throw new InvalidOperationException(
                    "Môi trường non-Development bắt buộc cấu hình mật khẩu xác thực Redis (không được phép dùng kết nối không có mật khẩu).");
            }

            if (!requireDistributed)
            {
                configOptions.AbortOnConnectFail = false;
            }

            try
            {
                _multiplexer = ConnectionMultiplexer.Connect(configOptions);
                _ownsMultiplexer = true;
            }
            catch (Exception ex) when (!requireDistributed)
            {
                _logger.LogWarning(ex, "Không thể kết nối Redis ở chế độ fallback single-instance Development; sử dụng In-Memory rate limiter.");
                _multiplexer = null;
            }
            catch (Exception ex)
            {
                throw new DistributedRateLimiterUnavailableException(
                    "Không thể kết nối Redis cho distributed rate limiter ngoài Development.",
                    ex);
            }
        }
        else if (requireDistributed)
        {
            throw new InvalidOperationException(
                "Redis:ConnectionString (hoặc REDIS_CONNECTION_STRING) bắt buộc khi chạy ngoài Development hoặc khi Redis:RequireDistributed=true.");
        }
    }

    internal bool RequireDistributed => _requireDistributed;

    private static bool IsNonDevelopmentEnvironment(IHostEnvironment? env) =>
        env != null && !env.IsDevelopment();

    private static string? ResolveConnectionString(RedisRateLimitOptions options, IConfiguration configuration)
    {
        return !string.IsNullOrWhiteSpace(options.ConnectionString)
            ? options.ConnectionString.Trim()
            : configuration["REDIS_CONNECTION_STRING"]?.Trim();
    }

    internal static bool ResolveRequireDistributed(RedisRateLimitOptions options, IConfiguration configuration, IHostEnvironment? env)
    {
        // Ngoài Development (Staging / Production) luôn fail-closed: bắt buộc Redis distributed rate limiter, bỏ qua REDIS_REQUIRED=false.
        if (IsNonDevelopmentEnvironment(env))
        {
            return true;
        }

        if (options.RequireDistributed)
        {
            return true;
        }

        return bool.TryParse(configuration["REDIS_REQUIRED"], out var envRequired) && envRequired;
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

                if (_requireDistributed)
                {
                    throw new DistributedRateLimiterUnavailableException(
                        $"Redis distributed rate limiter trả về phản hồi không hợp lệ cho policy '{policyName}'.");
                }
            }
            catch (DistributedRateLimiterUnavailableException)
            {
                throw;
            }
            catch (Exception ex) when (!_requireDistributed)
            {
                _logger.LogWarning(ex, "Redis rate-limit error cho policy {Policy}; fallback sang In-Memory tạm thời (chỉ Development).", policyName);
            }
            catch (Exception ex)
            {
                throw new DistributedRateLimiterUnavailableException(
                    $"Redis distributed rate limiter gặp sự cố khi kiểm tra policy '{policyName}'.",
                    ex);
            }
        }
        else if (_requireDistributed)
        {
            throw new DistributedRateLimiterUnavailableException(
                $"Redis distributed rate limiter không khả dụng cho policy '{policyName}' khi RequireDistributed=true.");
        }

        if (_requireDistributed)
        {
            throw new DistributedRateLimiterUnavailableException(
                $"Không được phép fallback In-Memory cho policy '{policyName}' khi RequireDistributed=true.");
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
    private static readonly System.Text.Json.JsonSerializerOptions CamelCaseJsonOptions = new()
    {
        PropertyNamingPolicy = System.Text.Json.JsonNamingPolicy.CamelCase
    };

    public static IServiceCollection AddGiveAidDistributedRateLimiting(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        services.Configure<RedisRateLimitOptions>(configuration.GetSection(RedisRateLimitOptions.SectionName));
        services.AddSingleton<IDistributedFixedWindowStore, RedisFixedWindowStore>();
        services.AddHostedService<DistributedRateLimiterStartupValidator>();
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

    /// <summary>
    /// Tính số giây chờ nguyên dương tối thiểu 1 giây từ lease metadata hoặc giá trị fallback mặc định.
    /// </summary>
    public static int ResolveRetryAfterSeconds(RateLimitLease? lease, int fallbackSeconds = 60)
    {
        if (lease != null && lease.TryGetMetadata(MetadataName.RetryAfter, out var retryAfter) && retryAfter > TimeSpan.Zero)
        {
            return Math.Max(1, (int)Math.Ceiling(retryAfter.TotalSeconds));
        }

        return Math.Max(1, fallbackSeconds);
    }

    /// <summary>
    /// Gắn header HTTP chuẩn <c>Retry-After</c> (tính bằng giây) cho phản hồi 429.
    /// </summary>
    public static void SetRetryAfterHeader(HttpResponse response, int retryAfterSeconds)
    {
        var clamped = Math.Max(1, retryAfterSeconds);
        response.Headers.RetryAfter = clamped.ToString(CultureInfo.InvariantCulture);
    }

    /// <summary>
    /// Chuẩn hóa phản hồi HTTP 429 Too Many Requests kèm header <c>Retry-After</c> cho mọi gateway/service.
    /// </summary>
    public static async ValueTask WriteRateLimitRejectedResponseAsync(
        OnRejectedContext context,
        string message,
        IReadOnlyCollection<string>? errors = null,
        int fallbackSeconds = 60,
        CancellationToken cancellationToken = default)
    {
        var retryAfterSeconds = ResolveRetryAfterSeconds(context.Lease, fallbackSeconds);
        SetRetryAfterHeader(context.HttpContext.Response, retryAfterSeconds);
        context.HttpContext.Response.ContentType = "application/json";

        var errorList = errors != null && errors.Count > 0
            ? errors.ToList()
            : ["RATE_LIMITED"];

        var payload = ApiResponse<object>.Fail(message, errorList);
        var json = System.Text.Json.JsonSerializer.Serialize(payload, CamelCaseJsonOptions);
        await context.HttpContext.Response.WriteAsync(json, cancellationToken);
    }
}

internal sealed class DistributedRateLimiterStartupValidator(IServiceProvider serviceProvider) : IHostedService
{
    public Task StartAsync(CancellationToken cancellationToken)
    {
        // Khởi tạo trước để Staging/Production fail-fast ngay khi boot nếu thiếu Redis hoặc xác thực không hợp lệ.
        _ = serviceProvider.GetRequiredService<IDistributedFixedWindowStore>();
        return Task.CompletedTask;
    }

    public Task StopAsync(CancellationToken cancellationToken) => Task.CompletedTask;
}
