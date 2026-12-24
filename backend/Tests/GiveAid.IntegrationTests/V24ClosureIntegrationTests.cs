extern alias NotificationApp;

using System.Collections.Concurrent;
using System.Diagnostics;
using System.Net;
using System.Net.Http.Json;
using System.Text.RegularExpressions;
using GiveAid.IntegrationTests.Fixtures;
using GiveAid.Shared;
using Identity.Api.Data;
using Identity.Api.Data.Entities;
using Identity.Api.Services.Implementations;
using MassTransit;
using Microsoft.AspNetCore.Identity;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.FileProviders;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using Notification.Api.Consumers;
using Notification.Api.Data;
using Notification.Api.Data.Entities;
using Notification.Api.Services.Implementations;
using Notification.Api.Services.Interfaces;

namespace GiveAid.IntegrationTests;

[Collection("GiveAidIntegration")]
public partial class V24ClosureIntegrationTests(GiveAidPlatformFixture fixture)
{
    public sealed record V24ProbeDeliveryCommand(string RunKey, string Mode);

    private static readonly ConcurrentDictionary<string, ProbeState> ProbeStates = new();

    private sealed class ProbeState
    {
        public int Attempts;
        public int DeliveredCount;
    }

    private sealed class TestHostEnvironment(string environmentName) : IHostEnvironment
    {
        public string EnvironmentName { get; set; } = environmentName;
        public string ApplicationName { get; set; } = "GiveAid.IntegrationTests";
        public string ContentRootPath { get; set; } = AppContext.BaseDirectory;
        public IFileProvider ContentRootFileProvider { get; set; } = new NullFileProvider();
    }

    private sealed class V24ProbeConsumer(
        INotificationDeduplicationStore dedupStore,
        ILogger<V24ProbeConsumer> logger) : IConsumer<V24ProbeDeliveryCommand>
    {
        public Task Consume(ConsumeContext<V24ProbeDeliveryCommand> context)
        {
            var msg = context.Message;
            return ConsumerIdempotencyHelper.ExecuteIdempotentlyAsync(
                context,
                dedupStore,
                logger,
                nameof(V24ProbeConsumer),
                _ =>
                {
                    var state = ProbeStates.GetOrAdd(msg.RunKey, _ => new ProbeState());
                    Interlocked.Increment(ref state.Attempts);

                    if (msg.Mode == "permanent")
                    {
                        throw new PermanentNotificationException("V24_PERMANENT_TEST", "Simulated terminal delivery error.");
                    }

                    if (msg.Mode == "transient")
                    {
                        throw new TimeoutException("Simulated transient SMTP timeout.");
                    }

                    Interlocked.Increment(ref state.DeliveredCount);
                    return Task.FromResult(true);
                });
        }
    }

    private static string FindRepoRoot()
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (dir != null)
        {
            if (File.Exists(Path.Combine(dir.FullName, "database", "01_IdentityDb_Full.sql")))
            {
                return dir.FullName;
            }
            dir = dir.Parent;
        }
        throw new DirectoryNotFoundException("Could not locate repository root containing database/01_IdentityDb_Full.sql.");
    }

    private static async Task ExecuteSqlBatchesOnDbAsync(string masterConnStr, string targetDbName, string sqlScript)
    {
        var targetBuilder = new SqlConnectionStringBuilder(masterConnStr) { InitialCatalog = targetDbName };
        await using var conn = new SqlConnection(targetBuilder.ConnectionString);
        await conn.OpenAsync();

        var rewritten = Regex.Replace(
            sqlScript,
            @"IF DB_ID\(N'IdentityDb'\) IS NULL[\s\S]*?USE \[IdentityDb\];",
            $"USE [{targetDbName}];",
            RegexOptions.IgnoreCase);
        rewritten = Regex.Replace(rewritten, @"USE \[IdentityDb\];", $"USE [{targetDbName}];", RegexOptions.IgnoreCase);

        foreach (var batch in GoSplitterRegex().Split(rewritten))
        {
            var trimmed = batch.Trim();
            if (string.IsNullOrWhiteSpace(trimmed)) continue;
            await using var cmd = conn.CreateCommand();
            cmd.CommandTimeout = 90;
            cmd.CommandText = trimmed;
            await cmd.ExecuteNonQueryAsync();
        }
    }

    [Fact]
    public async Task IdentityCleanSqlAndDevSeedAndProdBootstrap_BehavePerEnvironmentPolicy()
    {
        var repoRoot = FindRepoRoot();
        var cleanDbName = $"IdentityCleanIt_{Guid.NewGuid():N}";
        var initSql = await File.ReadAllTextAsync(Path.Combine(repoRoot, "database", "01_IdentityDb_Full.sql"));
        var devSeedSql = await File.ReadAllTextAsync(Path.Combine(repoRoot, "database", "seeds", "01_IdentityDb_DevelopmentSeed.sql"));

        await using (var masterConn = new SqlConnection(fixture.MasterSqlConnectionString))
        {
            await masterConn.OpenAsync();
            await using var createCmd = masterConn.CreateCommand();
            createCmd.CommandText = $"CREATE DATABASE [{cleanDbName}];";
            await createCmd.ExecuteNonQueryAsync();
        }

        try
        {
            // F-01.1: Clean base schema contains Roles & Permissions but ZERO admin@eproject.com demo users
            await ExecuteSqlBatchesOnDbAsync(fixture.MasterSqlConnectionString, cleanDbName, initSql);

            var cleanConnStr = new SqlConnectionStringBuilder(fixture.MasterSqlConnectionString) { InitialCatalog = cleanDbName }.ConnectionString;
            await using (var conn = new SqlConnection(cleanConnStr))
            {
                await conn.OpenAsync();
                await using var checkCmd = conn.CreateCommand();
                checkCmd.CommandText = """
                    SELECT
                        (SELECT COUNT(*) FROM [dbo].[AspNetUsers] WHERE [NormalizedEmail] = N'ADMIN@EPROJECT.COM'),
                        (SELECT COUNT(*) FROM [dbo].[AspNetRoles]),
                        (SELECT COUNT(*) FROM [dbo].[Permissions]),
                        (SELECT COUNT(*) FROM [dbo].[RolePermissions])
                    """;
                await using var reader = await checkCmd.ExecuteReaderAsync();
                Assert.True(await reader.ReadAsync());
                Assert.Equal(0, reader.GetInt32(0));
                Assert.True(reader.GetInt32(1) >= 2);
                Assert.True(reader.GetInt32(2) > 0);
                Assert.True(reader.GetInt32(3) > 0);
            }

            // F-01.3: Production bootstrap rejects admin@eproject.com and creates unique Production admin safely
            var services = new ServiceCollection();
            services.AddLogging();
            services.AddDataProtection();
            services.AddDbContext<AppIdentityDbContext>(o => o.UseSqlServer(cleanConnStr));
            services.AddIdentityCore<ApplicationUser>(options =>
                {
                    options.Password.RequireDigit = true;
                    options.Password.RequireLowercase = true;
                    options.Password.RequireUppercase = true;
                    options.Password.RequireNonAlphanumeric = true;
                    options.Password.RequiredLength = 8;
                    options.User.RequireUniqueEmail = true;
                })
                .AddRoles<ApplicationRole>()
                .AddEntityFrameworkStores<AppIdentityDbContext>()
                .AddDefaultTokenProviders();

            await using var sp = services.BuildServiceProvider(true);
            await using (var scope = sp.CreateAsyncScope())
            {
                var prodDemoConfig = new ConfigurationBuilder()
                    .AddInMemoryCollection(new Dictionary<string, string?>
                    {
                        ["BOOTSTRAP_ADMIN_EMAIL"] = "admin@eproject.com",
                        ["BOOTSTRAP_ADMIN_PASSWORD"] = "OpsProdPass#2026!"
                    })
                    .Build();
                var demoReject = await ProductionAdminBootstrapper.BootstrapAsync(
                    scope.ServiceProvider,
                    prodDemoConfig,
                    new TestHostEnvironment("Production"),
                    scope.ServiceProvider.GetRequiredService<ILoggerFactory>().CreateLogger("V24IT"));
                Assert.Equal(1, demoReject);

                var prodOkConfig = new ConfigurationBuilder()
                    .AddInMemoryCollection(new Dictionary<string, string?>
                    {
                        ["BOOTSTRAP_ADMIN_EMAIL"] = "prod-ops@giveaid.org",
                        ["BOOTSTRAP_ADMIN_PASSWORD"] = "OpsProdPass#2026!"
                    })
                    .Build();
                var okExit = await ProductionAdminBootstrapper.BootstrapAsync(
                    scope.ServiceProvider,
                    prodOkConfig,
                    new TestHostEnvironment("Production"),
                    scope.ServiceProvider.GetRequiredService<ILoggerFactory>().CreateLogger("V24IT"));
                Assert.Equal(0, okExit);

                var userMgr = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
                var prodAdmin = await userMgr.FindByEmailAsync("prod-ops@giveaid.org");
                Assert.NotNull(prodAdmin);
                Assert.True(prodAdmin!.EmailConfirmed);
                Assert.True(prodAdmin.IsActive);
                Assert.True(await userMgr.IsInRoleAsync(prodAdmin, "Admin"));
            }

            // F-01.2: Executing Dev seed script twice sequentially creates exactly 1 confirmed Admin cleanly
            await ExecuteSqlBatchesOnDbAsync(fixture.MasterSqlConnectionString, cleanDbName, devSeedSql);
            await ExecuteSqlBatchesOnDbAsync(fixture.MasterSqlConnectionString, cleanDbName, devSeedSql);

            await using var verifyConn = new SqlConnection(cleanConnStr);
            await verifyConn.OpenAsync();
            await using var verifyCmd = verifyConn.CreateCommand();
            verifyCmd.CommandText = """
                SELECT u.[EmailConfirmed], u.[IsActive], COUNT(ur.[RoleId])
                FROM [dbo].[AspNetUsers] u
                INNER JOIN [dbo].[AspNetUserRoles] ur ON ur.[UserId] = u.[Id]
                INNER JOIN [dbo].[AspNetRoles] r ON r.[Id] = ur.[RoleId] AND r.[NormalizedName] = N'ADMIN'
                WHERE u.[NormalizedEmail] = N'ADMIN@EPROJECT.COM'
                GROUP BY u.[EmailConfirmed], u.[IsActive]
                """;
            await using var rdr = await verifyCmd.ExecuteReaderAsync();
            Assert.True(await rdr.ReadAsync());
            Assert.True(rdr.GetBoolean(0));
            Assert.True(rdr.GetBoolean(1));
            Assert.Equal(1, rdr.GetInt32(2));
        }
        finally
        {
            await using var masterConn = new SqlConnection(fixture.MasterSqlConnectionString);
            await masterConn.OpenAsync();
            await using var dropCmd = masterConn.CreateCommand();
            dropCmd.CommandText = $"ALTER DATABASE [{cleanDbName}] SET SINGLE_USER WITH ROLLBACK IMMEDIATE; DROP DATABASE [{cleanDbName}];";
            await dropCmd.ExecuteNonQueryAsync();
        }
    }

    [Fact]
    public async Task NotificationDb_RealSqlServer_EnforcesActiveLease_ExpiryReclaim_AndRejectsStaleWorkerMutations()
    {
        var msgId = Guid.NewGuid();
        const string consumer = "V24SqlLeaseTestConsumer";
        var opts = new DbContextOptionsBuilder<NotificationDbContext>()
            .UseSqlServer(fixture.NotificationConnectionString)
            .Options;

        await using var db1 = new NotificationDbContext(opts);
        await using var db2 = new NotificationDbContext(opts);
        var store1 = new SqlNotificationDeduplicationStore(
            db1,
            dedupOptions: Options.Create(new NotificationDeduplicationOptions { LeaseDurationSeconds = 5 }),
            retryOptions: Options.Create(new NotificationDeliveryRetryOptions { MaxDeliveryAttempts = 4 }));
        var store2 = new SqlNotificationDeduplicationStore(
            db2,
            dedupOptions: Options.Create(new NotificationDeduplicationOptions { LeaseDurationSeconds = 5 }),
            retryOptions: Options.Create(new NotificationDeliveryRetryOptions { MaxDeliveryAttempts = 4 }));

        var t0 = DateTime.UtcNow;
        var acq1 = await store1.TryAcquireAsync(msgId, consumer, null, t0);
        Assert.Equal(LeaseAcquisitionStatus.Acquired, acq1.Status);
        var lease1 = acq1.LeaseId!.Value;

        // Concurrent worker before lease expiry gets InFlight
        var inFlight = await store2.TryAcquireAsync(msgId, consumer, null, t0.AddSeconds(2));
        Assert.Equal(LeaseAcquisitionStatus.InFlightByAnotherWorker, inFlight.Status);

        // Expiry reclaim succeeds for worker 2
        var reclaimed = await store2.TryAcquireAsync(msgId, consumer, null, t0.AddSeconds(10));
        Assert.Equal(LeaseAcquisitionStatus.Acquired, reclaimed.Status);
        Assert.Equal(2, reclaimed.AttemptCount);
        var lease2 = reclaimed.LeaseId!.Value;
        Assert.NotEqual(lease1, lease2);

        // Stale lease1 mutations are ALL rejected against real SQL Server
        Assert.Equal(LeaseMutationOutcome.LeaseLost, await store1.RenewLeaseAsync(msgId, consumer, lease1, t0.AddSeconds(10)));
        Assert.Equal(LeaseMutationOutcome.LeaseLost, await store1.MarkSucceededAsync(msgId, consumer, lease1, t0.AddSeconds(10)));
        Assert.Equal(LeaseMutationOutcome.LeaseLost, await store1.MarkFailedAsync(msgId, consumer, lease1, "STALE", false, t0.AddSeconds(10)));

        // Valid lease2 completes cleanly
        Assert.Equal(LeaseMutationOutcome.Updated, await store2.MarkSucceededAsync(msgId, consumer, lease2, t0.AddSeconds(11)));
    }

    [Fact]
    public async Task RabbitMqAndNotificationDb_Retry4AttemptsToDlq_Permanent1AttemptToDlq_AndOpsRedriveSucceeds()
    {
        var runId = Guid.NewGuid().ToString("N");
        var queueName = $"giveaid-v24-probe-{runId}";
        var errorQueueName = $"{queueName}_error";

        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["RabbitMq:Host"] = fixture.RabbitHost,
                ["RabbitMq:Port"] = fixture.RabbitPort.ToString(),
                ["RabbitMq:VirtualHost"] = "/",
                ["RabbitMq:Username"] = fixture.RabbitUser,
                ["RabbitMq:Password"] = fixture.RabbitPass,
                ["OutboxEncryption:CurrentKeyId"] = GiveAidPlatformFixture.OutboxEncryptionKeyId,
                ["OutboxEncryption:CurrentKey"] = GiveAidPlatformFixture.OutboxEncryptionKey,
                ["NotificationDeliveryRetry:MaxDeliveryAttempts"] = "4",
                ["NotificationDeliveryRetry:MinIntervalSeconds"] = "1",
                ["NotificationDeliveryRetry:MaxIntervalSeconds"] = "1",
                ["NotificationDeliveryRetry:IntervalDeltaSeconds"] = "1"
            })
            .Build();

        var services = new ServiceCollection();
        services.AddLogging();
        services.AddDbContext<NotificationDbContext>(o => o.UseSqlServer(fixture.NotificationConnectionString));
        services.AddSingleton(Options.Create(new NotificationRetentionOptions()));
        services.AddSingleton(Options.Create(new NotificationDeduplicationOptions()));
        services.AddScoped<INotificationDeduplicationStore, SqlNotificationDeduplicationStore>();
        services.AddGiveAidRabbitMq(
            config,
            configureBus: x => x.AddConsumer<V24ProbeConsumer>(),
            configureRabbitMq: (cfg, ctx) =>
            {
                cfg.ReceiveEndpoint(queueName, e =>
                {
                    e.ConfigureConsumer<V24ProbeConsumer>(ctx);
                });
            });

        await using var provider = services.BuildServiceProvider(true);
        var busControl = provider.GetRequiredService<IBusControl>();
        await busControl.StartAsync();

        try
        {
            var transientKey = $"tr-{runId}";
            var transientMsgId = Guid.NewGuid();
            await busControl.Publish(new V24ProbeDeliveryCommand(transientKey, "transient"), ctx => ctx.MessageId = transientMsgId);

            var permKey = $"pm-{runId}";
            var permMsgId = Guid.NewGuid();
            await busControl.Publish(new V24ProbeDeliveryCommand(permKey, "permanent"), ctx => ctx.MessageId = permMsgId);

            // Wait for RabbitMQ *_error queue to receive BOTH dead-lettered messages (1 initial + 3 retries = 4 attempts for transient, 1 for permanent)
            var authHeader = Convert.ToBase64String(System.Text.Encoding.ASCII.GetBytes($"{fixture.RabbitUser}:{fixture.RabbitPass}"));
            using var mgmtHttp = new HttpClient { BaseAddress = new Uri($"http://{fixture.RabbitHost}:{fixture.RabbitMgmtPort}") };
            mgmtHttp.DefaultRequestHeaders.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Basic", authHeader);

            var deadline = DateTime.UtcNow.AddSeconds(30);
            var dlqCount = 0;
            while (DateTime.UtcNow < deadline)
            {
                var resp = await mgmtHttp.GetAsync($"/api/queues/%2F/{Uri.EscapeDataString(errorQueueName)}");
                if (resp.IsSuccessStatusCode)
                {
                    var json = await resp.Content.ReadAsStringAsync();
                    var m = Regex.Match(json, @"""messages""\s*:\s*(\d+)");
                    if (m.Success && int.TryParse(m.Groups[1].Value, out dlqCount) && dlqCount >= 2)
                    {
                        break;
                    }
                }
                await Task.Delay(300);
            }

            Assert.True(dlqCount >= 2, $"Expected >= 2 messages in RabbitMQ DLQ '{errorQueueName}', got {dlqCount}.");
            Assert.Equal(4, ProbeStates[transientKey].Attempts);
            Assert.Equal(1, ProbeStates[permKey].Attempts);

            var dbOpts = new DbContextOptionsBuilder<NotificationDbContext>()
                .UseSqlServer(fixture.NotificationConnectionString)
                .Options;
            await using (var verifyDb = new NotificationDbContext(dbOpts))
            {
                var trRow = await verifyDb.ProcessedMessages.AsNoTracking().FirstAsync(x => x.MessageId == transientMsgId);
                Assert.Equal(ProcessedMessageStatus.DeadLettered, trRow.Status);
                Assert.Equal(4, trRow.AttemptCount);
                Assert.Null(trRow.LockedUntilUtc);

                var pmRow = await verifyDb.ProcessedMessages.AsNoTracking().FirstAsync(x => x.MessageId == permMsgId);
                Assert.Equal(ProcessedMessageStatus.DeadLettered, pmRow.Status);
                Assert.Equal(1, pmRow.AttemptCount);
                Assert.Equal("V24_PERMANENT_TEST", pmRow.LastErrorCode);
            }

            // F-03.3: Ops redrive endpoint requires X-Internal-Secret, unlocks DeadLettered -> Failed (AttemptCount=0), allows controlled redrive
            using var notifClient = fixture.NotificationFactory.CreateClient();
            var unauthResp = await notifClient.PostAsync(
                $"/api/notifications/emails/deduplication/{nameof(V24ProbeConsumer)}/{transientMsgId}/allow-redrive",
                null);
            Assert.Equal(HttpStatusCode.Unauthorized, unauthResp.StatusCode);

            using var req = new HttpRequestMessage(
                HttpMethod.Post,
                $"/api/notifications/emails/deduplication/{nameof(V24ProbeConsumer)}/{transientMsgId}/allow-redrive");
            req.Headers.Add("X-Internal-Secret", GiveAidPlatformFixture.InternalSecret);
            var okResp = await notifClient.SendAsync(req);
            Assert.Equal(HttpStatusCode.OK, okResp.StatusCode);

            await using (var afterResetDb = new NotificationDbContext(dbOpts))
            {
                var resetRow = await afterResetDb.ProcessedMessages.AsNoTracking().FirstAsync(x => x.MessageId == transientMsgId);
                Assert.Equal(ProcessedMessageStatus.Failed, resetRow.Status);
                Assert.Equal(0, resetRow.AttemptCount);
                Assert.Equal("ADMIN_REDRIVE", resetRow.LastErrorCode);
            }

            // Republish with SAME MessageId & mode=ok -> succeeds cleanly once
            var redriveOkKey = $"ok-{runId}";
            await busControl.Publish(new V24ProbeDeliveryCommand(redriveOkKey, "ok"), ctx => ctx.MessageId = transientMsgId);

            var redriveDeadline = DateTime.UtcNow.AddSeconds(15);
            string finalStatus = ProcessedMessageStatus.Failed;
            while (DateTime.UtcNow < redriveDeadline)
            {
                await using var checkDb = new NotificationDbContext(dbOpts);
                var row = await checkDb.ProcessedMessages.AsNoTracking().FirstAsync(x => x.MessageId == transientMsgId);
                finalStatus = row.Status;
                if (finalStatus == ProcessedMessageStatus.Succeeded)
                {
                    break;
                }
                await Task.Delay(200);
            }

            Assert.Equal(ProcessedMessageStatus.Succeeded, finalStatus);
            Assert.Equal(1, ProbeStates[redriveOkKey].DeliveredCount);

            // Duplicate delivery of the Succeeded MessageId is ignored idempotently
            var dupKey = $"dup-{runId}";
            await busControl.Publish(new V24ProbeDeliveryCommand(dupKey, "ok"), ctx => ctx.MessageId = transientMsgId);
            await Task.Delay(1000);
            Assert.False(ProbeStates.ContainsKey(dupKey));
        }
        finally
        {
            await busControl.StopAsync();
        }
    }

    [Fact]
    public async Task CleanupE2eScript_GuardsEnvironments_AndDeletesOnlyTargetRunRowsAcrossDatabases()
    {
        var repoRoot = FindRepoRoot();
        var scriptPath = Path.Combine(repoRoot, "database", "scripts", "cleanup-e2e-data.ps1");
        var shellExe = OperatingSystem.IsWindows() ? "powershell" : "pwsh";

        var sqlBuilder = new SqlConnectionStringBuilder(fixture.MasterSqlConnectionString);

        // Guard checks: Production, Staging, and invalid TestRunId must ALL fail non-zero
        foreach (var badEnv in new[] { "Production", "Staging" })
        {
            var exit = await RunPowerShellAsync(
                shellExe,
                ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", scriptPath, "-TestRunId", "valid_run_1234", "-Environment", badEnv, "-CleanupEnabled", "-Server", sqlBuilder.DataSource, "-SqlUser", sqlBuilder.UserID, "-SqlPassword", sqlBuilder.Password]);
            Assert.NotEqual(0, exit.ExitCode);
        }

        var shortIdExit = await RunPowerShellAsync(
            shellExe,
            ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", scriptPath, "-TestRunId", "bad%*", "-Environment", "Testing", "-CleanupEnabled", "-Server", sqlBuilder.DataSource, "-SqlUser", sqlBuilder.UserID, "-SqlPassword", sqlBuilder.Password]);
        Assert.NotEqual(0, shortIdExit.ExitCode);

        // Seed synthetic data for two runs A & B across IdentityDb, DonationDb, ContentDb
        var runA = $"itrunA_{Guid.NewGuid():N}"[..18];
        var runB = $"itrunB_{Guid.NewGuid():N}"[..18];

        var userAEmail = $"e2e.donor.{runA}.1@example.com";
        var userBEmail = $"e2e.donor.{runB}.2@example.com";
        var userAId = Guid.NewGuid();
        var userBId = Guid.NewGuid();

        await using (var idConn = new SqlConnection(fixture.IdentityConnectionString))
        {
            await idConn.OpenAsync();
            await using var cmd = idConn.CreateCommand();
            cmd.CommandText = """
                INSERT INTO [dbo].[AspNetUsers] ([Id], [UserName], [NormalizedUserName], [Email], [NormalizedEmail], [EmailConfirmed], [PasswordHash], [SecurityStamp], [ConcurrencyStamp], [PhoneNumberConfirmed], [TwoFactorEnabled], [LockoutEnabled], [AccessFailedCount], [FullName], [IsActive], [CreatedAt])
                VALUES
                  (@idA, @emailA, UPPER(@emailA), @emailA, UPPER(@emailA), 1, N'H', NEWID(), NEWID(), 0, 0, 1, 0, N'Run A', 1, SYSUTCDATETIME()),
                  (@idB, @emailB, UPPER(@emailB), @emailB, UPPER(@emailB), 1, N'H', NEWID(), NEWID(), 0, 0, 1, 0, N'Run B', 1, SYSUTCDATETIME());
                """;
            cmd.Parameters.AddWithValue("@idA", userAId);
            cmd.Parameters.AddWithValue("@idB", userBId);
            cmd.Parameters.AddWithValue("@emailA", userAEmail);
            cmd.Parameters.AddWithValue("@emailB", userBEmail);
            await cmd.ExecuteNonQueryAsync();
        }

        await using (var donConn = new SqlConnection(fixture.DonationConnectionString))
        {
            await donConn.OpenAsync();
            await using var cmd = donConn.CreateCommand();
            cmd.CommandText = """
                DECLARE @CauseA int, @CauseB int;
                INSERT INTO [dbo].[Causes] ([Name], [Slug], [IsActive], [ApprovalStatus], [DisplayOrder], [CreatedAt])
                VALUES (N'E2E Cause ' + @runA, N'e2e-cause-' + @runA, 1, N'Approved', 99, SYSUTCDATETIME());
                SET @CauseA = SCOPE_IDENTITY();

                INSERT INTO [dbo].[Causes] ([Name], [Slug], [IsActive], [ApprovalStatus], [DisplayOrder], [CreatedAt])
                VALUES (N'E2E Cause ' + @runB, N'e2e-cause-' + @runB, 1, N'Approved', 100, SYSUTCDATETIME());
                SET @CauseB = SCOPE_IDENTITY();

                INSERT INTO [dbo].[Donations] ([Id], [TransactionCode], [CauseId], [DonorName], [DonorEmail], [Amount], [PaymentMethod], [Status], [Notes], [CreatedAt])
                VALUES
                  (NEWID(), @txA, @CauseA, N'Run A', @emailA, 10.00, N'Card', N'Successful', N'Note-' + @runA, SYSUTCDATETIME()),
                  (NEWID(), @txB, @CauseB, N'Run B', @emailB, 15.00, N'Card', N'Successful', N'Note-' + @runB, SYSUTCDATETIME());
                """;
            cmd.Parameters.AddWithValue("@runA", runA);
            cmd.Parameters.AddWithValue("@runB", runB);
            cmd.Parameters.AddWithValue("@emailA", userAEmail);
            cmd.Parameters.AddWithValue("@emailB", userBEmail);
            cmd.Parameters.AddWithValue("@txA", $"GD-{runA[..8]}");
            cmd.Parameters.AddWithValue("@txB", $"GD-{runB[..8]}");
            await cmd.ExecuteNonQueryAsync();
        }

        await using (var contentConn = new SqlConnection(fixture.ContentConnectionString))
        {
            await contentConn.OpenAsync();
            await using var cmd = contentConn.CreateCommand();
            cmd.CommandText = """
                DECLARE @ProgId int = (SELECT TOP 1 [Id] FROM [dbo].[Programmes] ORDER BY [Id]);
                INSERT INTO [dbo].[ProgrammeRegistrations] ([ProgrammeId], [FullName], [Email], [Motivation], [Status], [RegisteredAt])
                VALUES
                  (@ProgId, N'Vol A', @emailA, N'VolunteerNote-' + @runA, N'Registered', SYSUTCDATETIME()),
                  (@ProgId, N'Vol B', @emailB, N'VolunteerNote-' + @runB, N'Registered', SYSUTCDATETIME());

                INSERT INTO [dbo].[EmailInvitations] ([SenderName], [SenderEmail], [RecipientEmail], [Message], [Status], [SentAt])
                VALUES
                  (N'Sender A', @emailA, N'friend.' + @runA + N'.1@example.com', N'InviteMsg-' + @runA, N'Sent', SYSUTCDATETIME()),
                  (N'Sender B', @emailB, N'friend.' + @runB + N'.2@example.com', N'InviteMsg-' + @runB, N'Sent', SYSUTCDATETIME());
                """;
            cmd.Parameters.AddWithValue("@runA", runA);
            cmd.Parameters.AddWithValue("@runB", runB);
            cmd.Parameters.AddWithValue("@emailA", userAEmail);
            cmd.Parameters.AddWithValue("@emailB", userBEmail);
            await cmd.ExecuteNonQueryAsync();
        }

        // Execute cleanup ONLY for runA in Testing
        var cleanRes = await RunPowerShellAsync(
            shellExe,
            ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", scriptPath, "-TestRunId", runA, "-Environment", "Testing", "-CleanupEnabled", "-Server", sqlBuilder.DataSource, "-SqlUser", sqlBuilder.UserID, "-SqlPassword", sqlBuilder.Password]);
        Assert.True(cleanRes.ExitCode == 0, $"Cleanup failed: {cleanRes.StdErr}\n{cleanRes.StdOut}");

        await using (var idConn = new SqlConnection(fixture.IdentityConnectionString))
        {
            await idConn.OpenAsync();
            await using var c = idConn.CreateCommand();
            c.CommandText = "SELECT (SELECT COUNT(*) FROM [dbo].[AspNetUsers] WHERE [Email] = @eA), (SELECT COUNT(*) FROM [dbo].[AspNetUsers] WHERE [Email] = @eB)";
            c.Parameters.AddWithValue("@eA", userAEmail);
            c.Parameters.AddWithValue("@eB", userBEmail);
            await using var r = await c.ExecuteReaderAsync();
            Assert.True(await r.ReadAsync());
            Assert.Equal(0, r.GetInt32(0));
            Assert.Equal(1, r.GetInt32(1));
        }

        await using (var donConn = new SqlConnection(fixture.DonationConnectionString))
        {
            await donConn.OpenAsync();
            await using var c = donConn.CreateCommand();
            c.CommandText = """
                SELECT
                  (SELECT COUNT(*) FROM [dbo].[Donations] WHERE [DonorEmail] = @eA),
                  (SELECT COUNT(*) FROM [dbo].[Donations] WHERE [DonorEmail] = @eB),
                  (SELECT COUNT(*) FROM [dbo].[Causes] WHERE CHARINDEX(@rA, [Name]) > 0),
                  (SELECT COUNT(*) FROM [dbo].[Causes] WHERE CHARINDEX(@rB, [Name]) > 0)
                """;
            c.Parameters.AddWithValue("@eA", userAEmail);
            c.Parameters.AddWithValue("@eB", userBEmail);
            c.Parameters.AddWithValue("@rA", runA);
            c.Parameters.AddWithValue("@rB", runB);
            await using var r = await c.ExecuteReaderAsync();
            Assert.True(await r.ReadAsync());
            Assert.Equal(0, r.GetInt32(0));
            Assert.Equal(1, r.GetInt32(1));
            Assert.Equal(0, r.GetInt32(2));
            Assert.Equal(1, r.GetInt32(3));
        }

        await using (var contentConn = new SqlConnection(fixture.ContentConnectionString))
        {
            await contentConn.OpenAsync();
            await using var c = contentConn.CreateCommand();
            c.CommandText = """
                SELECT
                  (SELECT COUNT(*) FROM [dbo].[ProgrammeRegistrations] WHERE [Email] = @eA),
                  (SELECT COUNT(*) FROM [dbo].[ProgrammeRegistrations] WHERE [Email] = @eB),
                  (SELECT COUNT(*) FROM [dbo].[EmailInvitations] WHERE [SenderEmail] = @eA),
                  (SELECT COUNT(*) FROM [dbo].[EmailInvitations] WHERE [SenderEmail] = @eB)
                """;
            c.Parameters.AddWithValue("@eA", userAEmail);
            c.Parameters.AddWithValue("@eB", userBEmail);
            await using var r = await c.ExecuteReaderAsync();
            Assert.True(await r.ReadAsync());
            Assert.Equal(0, r.GetInt32(0));
            Assert.Equal(1, r.GetInt32(1));
            Assert.Equal(0, r.GetInt32(2));
            Assert.Equal(1, r.GetInt32(3));
        }

        // Cleanup runB too so fixture DB stays pristine
        var cleanB = await RunPowerShellAsync(
            shellExe,
            ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", scriptPath, "-TestRunId", runB, "-Environment", "Testing", "-CleanupEnabled", "-Server", sqlBuilder.DataSource, "-SqlUser", sqlBuilder.UserID, "-SqlPassword", sqlBuilder.Password]);
        Assert.Equal(0, cleanB.ExitCode);
    }

    private static async Task<(int ExitCode, string StdOut, string StdErr)> RunPowerShellAsync(string exe, string[] args)
    {
        var psi = new ProcessStartInfo(exe)
        {
            RedirectStandardOutput = true,
            RedirectStandardError = true,
            UseShellExecute = false
        };
        foreach (var a in args)
        {
            psi.ArgumentList.Add(a);
        }

        using var proc = Process.Start(psi) ?? throw new InvalidOperationException($"Failed to start {exe}.");
        var outTask = proc.StandardOutput.ReadToEndAsync();
        var errTask = proc.StandardError.ReadToEndAsync();
        await proc.WaitForExitAsync();
        return (proc.ExitCode, await outTask, await errTask);
    }

    [GeneratedRegex(@"^\s*GO\s*;?\s*$", RegexOptions.Multiline | RegexOptions.IgnoreCase)]
    private static partial Regex GoSplitterRegex();
}
