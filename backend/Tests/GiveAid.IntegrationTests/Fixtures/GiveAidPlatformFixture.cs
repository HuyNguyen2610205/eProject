extern alias ContentApp;
extern alias DonationApp;
extern alias GatewayApp;
extern alias IdentityApp;
extern alias NotificationApp;

using System.Net;
using System.Net.Http.Json;
using System.Text.RegularExpressions;
using DotNet.Testcontainers.Builders;
using DotNet.Testcontainers.Containers;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Testcontainers.MsSql;
using Testcontainers.RabbitMq;
using Yarp.ReverseProxy.Forwarder;

namespace GiveAid.IntegrationTests.Fixtures;

[CollectionDefinition("GiveAidIntegration")]
public class GiveAidIntegrationCollection : ICollectionFixture<GiveAidPlatformFixture>
{
}

public sealed partial class GiveAidPlatformFixture : IAsyncLifetime
{
    public const string JwtSecret = "GiveAidIntegrationTestSuperLongJwtSecretKey2026!#99";
    public const string JwtIssuer = "GiveAid.Identity";
    public const string JwtAudience = "GiveAid.Clients";
    public const string InternalSecret = "GiveAidIntegrationInternalSecretKey2026!#";
    public const string OutboxEncryptionKeyId = "outbox-it-v1";
    public const string OutboxEncryptionKey = "GiveAid-IT-Outbox-AES256-Key-32B";
    public const string DonationFingerprintKeyId = "donation-fp-it-v1";
    public const string DonationFingerprintKey = "GiveAid-IT-Donation-HMAC-Key-32B";
    public const string FrontendBaseUrl = "http://localhost:5173";

    private MsSqlContainer? _sqlContainer;
    private RabbitMqContainer? _rabbitContainer;
    private IContainer? _mailpitContainer;
    private IContainer? _redisContainer;

    public string MasterSqlConnectionString { get; private set; } = string.Empty;
    public string IdentityConnectionString { get; private set; } = string.Empty;
    public string DonationConnectionString { get; private set; } = string.Empty;
    public string ContentConnectionString { get; private set; } = string.Empty;
    public string NotificationConnectionString { get; private set; } = string.Empty;
    public string RedisConnectionString { get; private set; } = string.Empty;

    public string RabbitHost { get; private set; } = "localhost";
    public ushort RabbitPort { get; private set; } = 5672;
    public ushort RabbitMgmtPort { get; private set; } = 15672;
    public string RabbitUser { get; private set; } = "giveaid_it";
    public string RabbitPass { get; private set; } = "GiveAidRmqPass123!";

    public string MailpitSmtpHost { get; private set; } = "localhost";
    public int MailpitSmtpPort { get; private set; } = 1025;
    public string MailpitApiBaseUrl { get; private set; } = "http://localhost:8025";

    public WebApplicationFactory<IdentityApp::Program> IdentityFactory { get; private set; } = null!;
    public WebApplicationFactory<DonationApp::Program> DonationFactory { get; private set; } = null!;
    public WebApplicationFactory<ContentApp::Program> ContentFactory { get; private set; } = null!;
    public WebApplicationFactory<NotificationApp::Program> NotificationFactory { get; private set; } = null!;
    public WebApplicationFactory<GatewayApp::Program> GatewayFactory { get; private set; } = null!;

    public async Task InitializeAsync()
    {
        var extSql = Environment.GetEnvironmentVariable("GIVEAID_IT_SQL_CONN");
        var extRmqHost = Environment.GetEnvironmentVariable("GIVEAID_IT_RMQ_HOST");
        var extMailpitUrl = Environment.GetEnvironmentVariable("GIVEAID_IT_MAILPIT_URL");
        var extRedisConn = Environment.GetEnvironmentVariable("GIVEAID_IT_REDIS_CONN");

        var startTasks = new List<Task>();

        if (string.IsNullOrWhiteSpace(extSql))
        {
            _sqlContainer = new MsSqlBuilder("mcr.microsoft.com/mssql/server:2022-latest")
                .WithPassword("GiveAidSqlPass123!")
                .Build();
            startTasks.Add(_sqlContainer.StartAsync());
        }

        if (string.IsNullOrWhiteSpace(extRmqHost))
        {
            _rabbitContainer = new RabbitMqBuilder("rabbitmq:3-management-alpine")
                .WithUsername(RabbitUser)
                .WithPassword(RabbitPass)
                .WithPortBinding(15672, true)
                .Build();
            startTasks.Add(_rabbitContainer.StartAsync());
        }

        if (string.IsNullOrWhiteSpace(extMailpitUrl))
        {
            _mailpitContainer = new ContainerBuilder("axllent/mailpit:latest")
                .WithPortBinding(1025, true)
                .WithPortBinding(8025, true)
                .WithWaitStrategy(Wait.ForUnixContainer().UntilHttpRequestIsSucceeded(r => r.ForPort(8025).ForPath("/livez")))
                .Build();
            startTasks.Add(_mailpitContainer.StartAsync());
        }

        if (string.IsNullOrWhiteSpace(extRedisConn))
        {
            _redisContainer = new ContainerBuilder("redis:7-alpine")
                .WithPortBinding(6379, true)
                .WithWaitStrategy(Wait.ForUnixContainer().UntilCommandIsCompleted("redis-cli", "ping"))
                .Build();
            startTasks.Add(_redisContainer.StartAsync());
        }

        if (startTasks.Count > 0)
        {
            await Task.WhenAll(startTasks);
        }

        MasterSqlConnectionString = _sqlContainer != null
            ? _sqlContainer.GetConnectionString()
            : extSql!;

        IdentityConnectionString = BuildDatabaseConnectionString(MasterSqlConnectionString, "IdentityDb");
        DonationConnectionString = BuildDatabaseConnectionString(MasterSqlConnectionString, "DonationDb");
        ContentConnectionString = BuildDatabaseConnectionString(MasterSqlConnectionString, "ContentDb");
        NotificationConnectionString = BuildDatabaseConnectionString(MasterSqlConnectionString, "NotificationDb");

        if (_rabbitContainer != null)
        {
            RabbitHost = _rabbitContainer.Hostname;
            RabbitPort = _rabbitContainer.GetMappedPublicPort(5672);
            RabbitMgmtPort = _rabbitContainer.GetMappedPublicPort(15672);
        }
        else
        {
            RabbitHost = extRmqHost!;
            RabbitPort = ushort.Parse(Environment.GetEnvironmentVariable("GIVEAID_IT_RMQ_PORT") ?? "5672");
            RabbitMgmtPort = ushort.Parse(Environment.GetEnvironmentVariable("GIVEAID_IT_RMQ_MGMT_PORT") ?? "15672");
            RabbitUser = Environment.GetEnvironmentVariable("GIVEAID_IT_RMQ_USER") ?? "guest";
            RabbitPass = Environment.GetEnvironmentVariable("GIVEAID_IT_RMQ_PASS") ?? "guest";
        }

        if (_mailpitContainer != null)
        {
            MailpitSmtpHost = _mailpitContainer.Hostname;
            MailpitSmtpPort = _mailpitContainer.GetMappedPublicPort(1025);
            MailpitApiBaseUrl = $"http://{_mailpitContainer.Hostname}:{_mailpitContainer.GetMappedPublicPort(8025)}";
        }
        else
        {
            MailpitApiBaseUrl = extMailpitUrl!.TrimEnd('/');
            MailpitSmtpHost = Environment.GetEnvironmentVariable("GIVEAID_IT_MAILPIT_SMTP_HOST") ?? "localhost";
            MailpitSmtpPort = int.Parse(Environment.GetEnvironmentVariable("GIVEAID_IT_MAILPIT_SMTP_PORT") ?? "1025");
        }

        RedisConnectionString = _redisContainer != null
            ? $"{_redisContainer.Hostname}:{_redisContainer.GetMappedPublicPort(6379)},abortConnect=false"
            : extRedisConn!;

        await InitializeDatabasesFromScriptsAsync();

        NotificationFactory = CreateNotificationFactory();
        IdentityFactory = CreateIdentityFactory();
        DonationFactory = CreateDonationFactory();
        ContentFactory = CreateContentFactory();

        // Warm up downstream hosts so MassTransit Outbox + RabbitMQ consumers start immediately
        _ = NotificationFactory.Services;
        _ = IdentityFactory.Services;
        _ = DonationFactory.Services;
        _ = ContentFactory.Services;

        GatewayFactory = CreateGatewayFactory();
        _ = GatewayFactory.Services;
    }

    public HttpClient CreateGatewayClient(bool handleCookies = true) => GatewayFactory.CreateClient(new WebApplicationFactoryClientOptions
    {
        AllowAutoRedirect = false,
        HandleCookies = handleCookies,
        BaseAddress = new Uri("http://localhost:5169")
    });

    public WebApplicationFactory<GatewayApp::Program> CreateIsolatedGatewayFactory(
        IReadOnlyDictionary<string, string?> extraSettings)
    {
        return CreateGatewayFactory(extraSettings);
    }

    public async Task<MailpitMessagesEnvelope> WaitForMailpitMessagesAsync(
        Func<MailpitMessageSummary, bool> predicate,
        TimeSpan? timeout = null)
    {
        using var http = new HttpClient { BaseAddress = new Uri(MailpitApiBaseUrl) };
        var deadline = DateTime.UtcNow + (timeout ?? TimeSpan.FromSeconds(25));

        while (DateTime.UtcNow < deadline)
        {
            var list = await http.GetFromJsonAsync<MailpitMessagesEnvelope>("/api/v1/messages");
            if (list?.Messages != null && list.Messages.Any(predicate))
            {
                return list;
            }

            await Task.Delay(300);
        }

        var final = await http.GetFromJsonAsync<MailpitMessagesEnvelope>("/api/v1/messages");
        return final ?? new MailpitMessagesEnvelope();
    }

    public async Task<MailpitMessageDetail?> GetMailpitMessageDetailAsync(string id)
    {
        using var http = new HttpClient { BaseAddress = new Uri(MailpitApiBaseUrl) };
        return await http.GetFromJsonAsync<MailpitMessageDetail>($"/api/v1/message/{id}");
    }

    public async Task ClearMailpitAsync()
    {
        using var http = new HttpClient { BaseAddress = new Uri(MailpitApiBaseUrl) };
        await http.DeleteAsync("/api/v1/messages");
    }

    public WebApplicationFactory<NotificationApp::Program> CreateNotificationFactory(
        IReadOnlyDictionary<string, string?>? extraSettings = null) =>
        new WebApplicationFactory<NotificationApp::Program>().WithWebHostBuilder(builder =>
        {
            builder.UseEnvironment("Development");
            builder.UseSetting("ConnectionStrings:DefaultConnection", NotificationConnectionString);
            builder.UseSetting("InternalSecret", InternalSecret);
            builder.UseSetting("AppOptions:FrontendBaseUrl", FrontendBaseUrl);
            builder.UseSetting("SmtpOptions:Host", MailpitSmtpHost);
            builder.UseSetting("SmtpOptions:Port", MailpitSmtpPort.ToString());
            builder.UseSetting("SmtpOptions:Username", string.Empty);
            builder.UseSetting("SmtpOptions:Password", string.Empty);
            builder.UseSetting("SmtpOptions:SenderEmail", "noreply@giveaid.local");
            builder.UseSetting("SmtpOptions:SenderName", "Give-AID Platform");
            builder.UseSetting("SmtpOptions:EnableSsl", "false");
            builder.UseSetting("SmtpOptions:EnableStartTls", "false");
            ApplyOutboxEncryptionSettings(builder);
            ApplyRabbitMqSettings(builder);

            if (extraSettings != null)
            {
                foreach (var kv in extraSettings)
                {
                    builder.UseSetting(kv.Key, kv.Value);
                }
            }
        });

    private WebApplicationFactory<IdentityApp::Program> CreateIdentityFactory() =>
        new WebApplicationFactory<IdentityApp::Program>().WithWebHostBuilder(builder =>
        {
            builder.UseEnvironment("Development");
            builder.UseSetting("ConnectionStrings:DefaultConnection", IdentityConnectionString);
            builder.UseSetting("InternalSecret", InternalSecret);
            builder.UseSetting("AppOptions:FrontendBaseUrl", FrontendBaseUrl);
            builder.UseSetting("RateLimiting:EmailActionPermitLimit", "50");
            builder.UseSetting("RateLimiting:EmailActionWindowMinutes", "5");
            builder.UseSetting("Redis:ConnectionString", RedisConnectionString);
            builder.UseSetting("Redis:RequireDistributed", "true");
            ApplyJwtSettings(builder);
            ApplyOutboxEncryptionSettings(builder);
            ApplyRabbitMqSettings(builder);
        });

    private WebApplicationFactory<DonationApp::Program> CreateDonationFactory() =>
        new WebApplicationFactory<DonationApp::Program>().WithWebHostBuilder(builder =>
        {
            builder.UseEnvironment("Development");
            builder.UseSetting("ConnectionStrings:DefaultConnection", DonationConnectionString);
            builder.UseSetting("InternalSecret", InternalSecret);
            builder.UseSetting("AppOptions:FrontendBaseUrl", FrontendBaseUrl);
            builder.UseSetting("DonationSecurity:FingerprintKeyId", DonationFingerprintKeyId);
            builder.UseSetting("DonationSecurity:FingerprintKey", DonationFingerprintKey);
            builder.UseSetting("RateLimiting:TrackingPermitLimit", "100");
            builder.UseSetting("RateLimiting:TrackingWindowMinutes", "1");
            builder.UseSetting("Redis:ConnectionString", RedisConnectionString);
            builder.UseSetting("Redis:RequireDistributed", "true");
            ApplyJwtSettings(builder);
            ApplyOutboxEncryptionSettings(builder);
            ApplyRabbitMqSettings(builder);
        });

    public WebApplicationFactory<ContentApp::Program> CreateContentFactory(
        IReadOnlyDictionary<string, string?>? extraSettings = null) =>
        new WebApplicationFactory<ContentApp::Program>().WithWebHostBuilder(builder =>
        {
            builder.UseEnvironment("Development");
            builder.UseSetting("ConnectionStrings:DefaultConnection", ContentConnectionString);
            builder.UseSetting("InternalSecret", InternalSecret);
            builder.UseSetting("Redis:ConnectionString", RedisConnectionString);
            builder.UseSetting("Redis:RequireDistributed", "true");
            ApplyJwtSettings(builder);
            ApplyOutboxEncryptionSettings(builder);
            ApplyRabbitMqSettings(builder);

            if (extraSettings != null)
            {
                foreach (var kv in extraSettings)
                {
                    builder.UseSetting(kv.Key, kv.Value);
                }
            }
        });

    private WebApplicationFactory<GatewayApp::Program> CreateGatewayFactory(
        IReadOnlyDictionary<string, string?>? extraSettings = null) =>
        new WebApplicationFactory<GatewayApp::Program>().WithWebHostBuilder(builder =>
        {
            builder.UseEnvironment("Development");
            ApplyJwtSettings(builder);
            builder.UseSetting("Redis:ConnectionString", RedisConnectionString);
            builder.UseSetting("Redis:RequireDistributed", "true");
            // All test users share one TestServer IP. Dedicated limiter tests override these settings.
            builder.UseSetting("RateLimiting:GeneralPermitLimit", "2000");
            builder.UseSetting("RateLimiting:AuthPermitLimit", "1000");
            builder.UseSetting("RateLimiting:AuthWindowMinutes", "1");
            builder.UseSetting("RateLimiting:TrackingPermitLimit", "100");
            builder.UseSetting("RateLimiting:TrackingWindowMinutes", "1");
            builder.UseSetting("RateLimiting:EmailActionPermitLimit", "100");
            builder.UseSetting("RateLimiting:EmailActionWindowMinutes", "5");

            if (extraSettings != null)
            {
                foreach (var kv in extraSettings)
                {
                    builder.UseSetting(kv.Key, kv.Value);
                }
            }

            builder.ConfigureServices(services =>
            {
                services.RemoveAll<IForwarderHttpClientFactory>();
                services.AddSingleton<IForwarderHttpClientFactory>(
                    new InProcessGatewayForwarderFactory(
                        IdentityFactory,
                        DonationFactory,
                        ContentFactory,
                        NotificationFactory));
            });
        });

    private static void ApplyJwtSettings(IWebHostBuilder builder)
    {
        builder.UseSetting("JwtOptions:Secret", JwtSecret);
        builder.UseSetting("JwtOptions:Issuer", JwtIssuer);
        builder.UseSetting("JwtOptions:Audience", JwtAudience);
        builder.UseSetting("JwtOptions:AccessTokenExpirationMinutes", "15");
        builder.UseSetting("JwtOptions:RefreshTokenExpirationDays", "7");
    }

    private static void ApplyOutboxEncryptionSettings(IWebHostBuilder builder)
    {
        builder.UseSetting("OutboxEncryption:CurrentKeyId", OutboxEncryptionKeyId);
        builder.UseSetting("OutboxEncryption:CurrentKey", OutboxEncryptionKey);
    }

    private void ApplyRabbitMqSettings(IWebHostBuilder builder)
    {
        builder.UseSetting("RabbitMq:Host", RabbitHost);
        builder.UseSetting("RabbitMq:Port", RabbitPort.ToString());
        builder.UseSetting("RabbitMq:VirtualHost", "/");
        builder.UseSetting("RabbitMq:Username", RabbitUser);
        builder.UseSetting("RabbitMq:Password", RabbitPass);
    }

    private static string BuildDatabaseConnectionString(string baseConnStr, string databaseName)
    {
        var csb = new SqlConnectionStringBuilder(baseConnStr)
        {
            InitialCatalog = databaseName,
            MultipleActiveResultSets = true,
            TrustServerCertificate = true
        };
        return csb.ConnectionString;
    }

    private async Task InitializeDatabasesFromScriptsAsync()
    {
        var repoRoot = FindRepositoryRoot();
        var scriptPaths = new List<string>
        {
            Path.Combine(repoRoot, "database", "01_IdentityDb_Full.sql"),
            Path.Combine(repoRoot, "database", "02_DonationDb_Full.sql"),
            Path.Combine(repoRoot, "database", "03_ContentDb_Full.sql"),
            Path.Combine(repoRoot, "database", "04_NotificationDb_Full.sql")
        };

        var migrationsDir = Path.Combine(repoRoot, "database", "migrations");
        if (Directory.Exists(migrationsDir))
        {
            scriptPaths.AddRange(Directory.GetFiles(migrationsDir, "*.sql").OrderBy(p => p, StringComparer.Ordinal));
        }

        await using var conn = new SqlConnection(MasterSqlConnectionString);
        await conn.OpenAsync();

        foreach (var scriptPath in scriptPaths)
        {
            var rawSql = (await File.ReadAllTextAsync(scriptPath)).Replace("\uFEFF", string.Empty);
            var batches = GoBatchSplitterRegex().Split(rawSql);

            foreach (var batch in batches)
            {
                var trimmed = batch.Trim('\r', '\n', ' ', '\t', '\uFEFF');
                if (string.IsNullOrWhiteSpace(trimmed))
                {
                    continue;
                }

                await using var cmd = conn.CreateCommand();
                cmd.CommandText = trimmed;
                cmd.CommandTimeout = 60;
                await cmd.ExecuteNonQueryAsync();
            }
        }
    }

    private static string FindRepositoryRoot()
    {
        var current = new DirectoryInfo(AppContext.BaseDirectory);
        while (current != null)
        {
            if (File.Exists(Path.Combine(current.FullName, "backend", "eProject.slnx")) &&
                Directory.Exists(Path.Combine(current.FullName, "database")))
            {
                return current.FullName;
            }
            current = current.Parent;
        }

        throw new DirectoryNotFoundException("Không thể xác định thư mục gốc chứa backend/eProject.slnx và database/.");
    }

    public async Task DisposeAsync()
    {
        if (GatewayFactory != null) await GatewayFactory.DisposeAsync();
        if (IdentityFactory != null) await IdentityFactory.DisposeAsync();
        if (DonationFactory != null) await DonationFactory.DisposeAsync();
        if (ContentFactory != null) await ContentFactory.DisposeAsync();
        if (NotificationFactory != null) await NotificationFactory.DisposeAsync();

        if (_sqlContainer != null) await _sqlContainer.DisposeAsync();
        if (_rabbitContainer != null) await _rabbitContainer.DisposeAsync();
        if (_mailpitContainer != null) await _mailpitContainer.DisposeAsync();
        if (_redisContainer != null) await _redisContainer.DisposeAsync();
    }

    [GeneratedRegex(@"^\s*GO\s*;?\s*$", RegexOptions.Multiline | RegexOptions.IgnoreCase)]
    private static partial Regex GoBatchSplitterRegex();

    private sealed class InProcessGatewayForwarderFactory(
        WebApplicationFactory<IdentityApp::Program> identityFactory,
        WebApplicationFactory<DonationApp::Program> donationFactory,
        WebApplicationFactory<ContentApp::Program> contentFactory,
        WebApplicationFactory<NotificationApp::Program> notificationFactory) : IForwarderHttpClientFactory
    {
        private readonly PortDispatchingHandler _handler = new(
            identityFactory.Server.CreateHandler(),
            donationFactory.Server.CreateHandler(),
            contentFactory.Server.CreateHandler(),
            notificationFactory.Server.CreateHandler());

        public HttpMessageInvoker CreateClient(ForwarderHttpClientContext context)
            => new(_handler, disposeHandler: false);
    }

    private sealed class PortDispatchingHandler(
        HttpMessageHandler identityHandler,
        HttpMessageHandler donationHandler,
        HttpMessageHandler contentHandler,
        HttpMessageHandler notificationHandler) : HttpMessageHandler
    {
        private readonly HttpMessageInvoker _identity = new(identityHandler, disposeHandler: false);
        private readonly HttpMessageInvoker _donation = new(donationHandler, disposeHandler: false);
        private readonly HttpMessageInvoker _content = new(contentHandler, disposeHandler: false);
        private readonly HttpMessageInvoker _notification = new(notificationHandler, disposeHandler: false);

        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
        {
            request.Version = HttpVersion.Version11;
            var target = request.RequestUri?.Port switch
            {
                5131 => _identity,
                5141 => _donation,
                5151 => _content,
                5121 => _notification,
                _ => _identity
            };

            return target.SendAsync(request, cancellationToken);
        }
    }
}

public sealed class MailpitMessagesEnvelope
{
    public int Total { get; set; }
    public List<MailpitMessageSummary> Messages { get; set; } = [];
}

public sealed class MailpitMessageSummary
{
    public string ID { get; set; } = string.Empty;
    public string Subject { get; set; } = string.Empty;
    public List<MailpitAddress> To { get; set; } = [];
}

public sealed class MailpitAddress
{
    public string Name { get; set; } = string.Empty;
    public string Address { get; set; } = string.Empty;
}

public sealed class MailpitMessageDetail
{
    public string ID { get; set; } = string.Empty;
    public string Subject { get; set; } = string.Empty;
    public string HTML { get; set; } = string.Empty;
    public string Text { get; set; } = string.Empty;
}
