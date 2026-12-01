using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text.Json;
using System.Text.RegularExpressions;
using Content.Api.Data;
using Content.Api.Services.Interfaces;
using GiveAid.IntegrationTests.Fixtures;
using GiveAid.Shared;
using GiveAid.Shared.Events;
using GiveAid.Shared.Security;
using Identity.Api.Data.Entities;
using MassTransit;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;
using Notification.Api.Data;
using Notification.Api.Data.Entities;
using Notification.Api.Services.Implementations;
using Notification.Api.Services.Interfaces;

namespace GiveAid.IntegrationTests;

[Collection("GiveAidIntegration")]
public class V22ResilienceAndSecurityTests(GiveAidPlatformFixture fixture)
{
    private async Task<string> CreateConfirmedUserAndGetJwtAsync(HttpClient gatewayClient, string emailPrefix)
    {
        var email = $"{emailPrefix}-{Guid.NewGuid():N}@example.com";
        const string pwd = "StrongPass#2026";

        await using (var idScope = fixture.IdentityFactory.Services.CreateAsyncScope())
        {
            var userManager = idScope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
            var user = new ApplicationUser
            {
                Id = Guid.NewGuid(),
                UserName = email,
                Email = email,
                FullName = $"Tester {emailPrefix}",
                EmailConfirmed = true,
                IsActive = true
            };
            Assert.True((await userManager.CreateAsync(user, pwd)).Succeeded);
            Assert.True((await userManager.AddToRoleAsync(user, "User")).Succeeded);
        }

        var loginRes = await gatewayClient.PostAsJsonAsync("/api/auth/login", new { email, password = pwd });
        loginRes.EnsureSuccessStatusCode();
        return JsonDocument.Parse(await loginRes.Content.ReadAsStringAsync())
            .RootElement.GetProperty("data").GetProperty("accessToken").GetString()!;
    }

    [Fact]
    public async Task OutboxPersistence_ContainsZeroPlaintext_AndSupportsKeyRotationAcrossWorkerRestart()
    {
        await fixture.ClearMailpitAsync();

        // 1. Dùng database cô lập tạm OutboxAuditDb (0 worker polling) để kiểm tra SQL OutboxMessage.Body 100% deterministic
        var auditDbName = $"OutboxAuditDb_{Guid.NewGuid():N}";
        var auditCsb = new Microsoft.Data.SqlClient.SqlConnectionStringBuilder(fixture.ContentConnectionString)
        {
            InitialCatalog = auditDbName
        };

        await using (var masterConn = new Microsoft.Data.SqlClient.SqlConnection(fixture.MasterSqlConnectionString))
        {
            await masterConn.OpenAsync();
            await using var createCmd = masterConn.CreateCommand();
            createCmd.CommandText = $"CREATE DATABASE [{auditDbName}]";
            await createCmd.ExecuteNonQueryAsync();
        }

        try
        {
            var isolatedConfig = new ConfigurationBuilder()
                .AddInMemoryCollection(new Dictionary<string, string?>
                {
                    ["OutboxEncryption:CurrentKeyId"] = GiveAidPlatformFixture.OutboxEncryptionKeyId,
                    ["OutboxEncryption:CurrentKey"] = GiveAidPlatformFixture.OutboxEncryptionKey,
                    ["RabbitMq:Host"] = "127.0.0.1",
                    ["RabbitMq:Port"] = "59998",
                    ["RabbitMq:VirtualHost"] = "/",
                    ["RabbitMq:Username"] = "probe",
                    ["RabbitMq:Password"] = "probe"
                })
                .Build();
            var isolatedServices = new ServiceCollection();
            isolatedServices.AddSingleton(fixture.NotificationFactory.Services.GetRequiredService<Microsoft.Extensions.Logging.ILoggerFactory>());
            isolatedServices.AddSingleton(typeof(Microsoft.Extensions.Logging.ILogger<>), typeof(Microsoft.Extensions.Logging.Logger<>));
            isolatedServices.AddSingleton<IConfiguration>(isolatedConfig);
            isolatedServices.AddDbContext<ContentDbContext>(o => o.UseSqlServer(auditCsb.ConnectionString));
            isolatedServices.AddGiveAidRabbitMq(isolatedConfig, configureBus: x =>
            {
                x.AddEntityFrameworkOutbox<ContentDbContext>(o =>
                {
                    o.UseSqlServer();
                    o.UseBusOutbox();
                });
            });

            await using var sp = isolatedServices.BuildServiceProvider(true);
            await using var scope = sp.CreateAsyncScope();
            var db = scope.ServiceProvider.GetRequiredService<ContentDbContext>();
            await db.Database.EnsureCreatedAsync();

            var publishEndpoint = scope.ServiceProvider.GetRequiredService<IPublishEndpoint>();
            var protector = scope.ServiceProvider.GetRequiredService<IOutboxPayloadProtector>();
            var client = new Content.Api.Services.Implementations.NotificationClient(
                publishEndpoint,
                protector,
                NullLogger<Content.Api.Services.Implementations.NotificationClient>.Instance);

            var secretRecipient = $"outbox-secret-{Guid.NewGuid():N}@example.com";
            var secretMessage = $"ConfidentialNote-{Guid.NewGuid():N}";
            var secretSender = $"SecretSender-{Guid.NewGuid():N}";

            await client.SendFriendInvitationEmailAsync(secretRecipient, secretSender, secretMessage);
            await db.SaveChangesAsync();

            var latestBody = await db.Database
                .SqlQueryRaw<string>("SELECT TOP 1 [Body] AS [Value] FROM [dbo].[OutboxMessage] ORDER BY [SequenceNumber] DESC")
                .FirstOrDefaultAsync();

            Assert.False(string.IsNullOrWhiteSpace(latestBody));
            Assert.DoesNotContain(secretRecipient, latestBody, StringComparison.OrdinalIgnoreCase);
            Assert.DoesNotContain(secretMessage, latestBody, StringComparison.Ordinal);
            Assert.DoesNotContain(secretSender, latestBody, StringComparison.Ordinal);
            Assert.Contains($"v1:{GiveAidPlatformFixture.OutboxEncryptionKeyId}:", latestBody);
        }
        finally
        {
            await using var masterConn = new Microsoft.Data.SqlClient.SqlConnection(fixture.MasterSqlConnectionString);
            await masterConn.OpenAsync();
            await using var dropCmd = masterConn.CreateCommand();
            dropCmd.CommandText = $"ALTER DATABASE [{auditDbName}] SET SINGLE_USER WITH ROLLBACK IMMEDIATE; DROP DATABASE [{auditDbName}];";
            await dropCmd.ExecuteNonQueryAsync();
        }

        // 2. Key rotation compatibility: payload mã hóa bằng khóa cũ (outbox-old) vẫn được consumer dùng khóa mới (outbox-new + PreviousKeys) giải mã qua RabbitMQ thật & gửi Mailpit
        const string oldKeyRaw = "GiveAid-Old-Outbox-Key-Rotation-32B";
        const string newKeyRaw = "GiveAid-New-Outbox-Key-Rotation-32B";
        var oldProtector = AesGcmOutboxPayloadProtector.CreateForTests(oldKeyRaw, "outbox-old");
        var rotatedRecipient = $"rotated-{Guid.NewGuid():N}@example.com";
        var msgId = Guid.NewGuid();
        var rotQueueName = $"giveaid-it-rotated-{Guid.NewGuid():N}";

        var rotConfig = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["ConnectionStrings:DefaultConnection"] = fixture.NotificationConnectionString,
                ["AppOptions:FrontendBaseUrl"] = GiveAidPlatformFixture.FrontendBaseUrl,
                ["OutboxEncryption:CurrentKeyId"] = "outbox-new",
                ["OutboxEncryption:CurrentKey"] = newKeyRaw,
                ["OutboxEncryption:PreviousKeys:outbox-old"] = oldKeyRaw,
                ["SmtpOptions:Host"] = fixture.MailpitSmtpHost,
                ["SmtpOptions:Port"] = fixture.MailpitSmtpPort.ToString(),
                ["SmtpOptions:SenderEmail"] = "noreply@giveaid.local",
                ["SmtpOptions:SenderName"] = "Give-AID Rotated Test",
                ["SmtpOptions:EnableSsl"] = "false",
                ["SmtpOptions:EnableStartTls"] = "false"
            })
            .Build();

        var rotServices = new ServiceCollection();
        rotServices.AddSingleton(fixture.NotificationFactory.Services.GetRequiredService<Microsoft.Extensions.Logging.ILoggerFactory>());
        rotServices.AddSingleton(typeof(Microsoft.Extensions.Logging.ILogger<>), typeof(Microsoft.Extensions.Logging.Logger<>));
        rotServices.AddSingleton<IConfiguration>(rotConfig);
        rotServices.AddSingleton(fixture.NotificationFactory.Services.GetRequiredService<Microsoft.Extensions.Hosting.IHostEnvironment>());
        rotServices.Configure<Notification.Api.Configurations.SmtpOptions>(rotConfig.GetSection(Notification.Api.Configurations.SmtpOptions.SectionName));
        rotServices.Configure<AppOptions>(rotConfig.GetSection(AppOptions.SectionName));
        rotServices.AddGiveAidOutboxEncryption(rotConfig);
        rotServices.AddDbContext<NotificationDbContext>(o => o.UseSqlServer(fixture.NotificationConnectionString));
        rotServices.AddScoped<INotificationDeduplicationStore, SqlNotificationDeduplicationStore>();
        rotServices.AddScoped<IEmailSender, MailKitEmailSender>();
        rotServices.AddMassTransit(x =>
        {
            x.AddConsumer<Notification.Api.Consumers.FriendInvitationRequestedConsumer>();
            x.UsingRabbitMq((ctx, cfg) =>
            {
                cfg.Host(fixture.RabbitHost, fixture.RabbitPort, "/", h =>
                {
                    h.Username(fixture.RabbitUser);
                    h.Password(fixture.RabbitPass);
                });
                cfg.ReceiveEndpoint(rotQueueName, e =>
                {
                    e.ConfigureConsumeTopology = false;
                    e.ConfigureConsumer<Notification.Api.Consumers.FriendInvitationRequestedConsumer>(ctx);
                });
            });
        });

        await using var rotProvider = rotServices.BuildServiceProvider(true);
        var rotBus = rotProvider.GetRequiredService<IBusControl>();
        await rotBus.StartAsync();
        try
        {
            var endpoint = await rotBus.GetSendEndpoint(new Uri($"queue:{rotQueueName}"));
            await endpoint.Send(new FriendInvitationRequestedEvent(
                oldProtector.Protect(rotatedRecipient, msgId, nameof(FriendInvitationRequestedEvent), 1),
                oldProtector.Protect("Rotated Sender", msgId, nameof(FriendInvitationRequestedEvent), 1),
                oldProtector.Protect("Rotated Message OK", msgId, nameof(FriendInvitationRequestedEvent), 1),
                DateTime.UtcNow), ctx => { ctx.MessageId = msgId; });

            var envelope = await fixture.WaitForMailpitMessagesAsync(
                m => m.To.Any(t => string.Equals(t.Address, rotatedRecipient, StringComparison.OrdinalIgnoreCase)),
                TimeSpan.FromSeconds(25));
            var delivered = envelope.Messages.FirstOrDefault(
                m => m.To.Any(t => string.Equals(t.Address, rotatedRecipient, StringComparison.OrdinalIgnoreCase)));
            Assert.NotNull(delivered);
        }
        finally
        {
            await rotBus.StopAsync();
        }
    }

    [Fact]
    public async Task NotificationDb_DeduplicatesAcrossMultipleWorkerInstances_AndExposesAtLeastOnceLeaseBoundary()
    {
        await fixture.ClearMailpitAsync();

        // Hai Notification.Api instances chạy đồng thời trên cùng NotificationDb & RabbitMQ
        await using var worker1 = fixture.CreateNotificationFactory();
        await using var worker2 = fixture.CreateNotificationFactory();
        _ = worker1.Services;
        _ = worker2.Services;

        var msgId = Guid.NewGuid();
        var donorEmail = $"dedup-sql-{Guid.NewGuid():N}@example.com";
        var protector = AesGcmOutboxPayloadProtector.CreateForTests(
            GiveAidPlatformFixture.OutboxEncryptionKey,
            GiveAidPlatformFixture.OutboxEncryptionKeyId);

        var evt = new DonationCompletedEvent(
            Guid.NewGuid(),
            $"GD-{DateTime.UtcNow:yyyyMMdd}-998877",
            protector.Protect("Dedup Donor", msgId, nameof(DonationCompletedEvent), 1),
            protector.Protect(donorEmail, msgId, nameof(DonationCompletedEvent), 1),
            120m,
            "Clean Water",
            DateTime.UtcNow);

        await using (var s1 = worker1.Services.CreateAsyncScope())
        await using (var s2 = worker2.Services.CreateAsyncScope())
        {
            var p1 = s1.ServiceProvider.GetRequiredService<IPublishEndpoint>();
            var p2 = s2.ServiceProvider.GetRequiredService<IPublishEndpoint>();

            await Task.WhenAll(
                p1.Publish(evt, ctx => { ctx.MessageId = msgId; }),
                p2.Publish(evt, ctx => { ctx.MessageId = msgId; }));
        }

        var envelope = await fixture.WaitForMailpitMessagesAsync(
            m => m.To.Any(t => string.Equals(t.Address, donorEmail, StringComparison.OrdinalIgnoreCase)),
            TimeSpan.FromSeconds(25));
        await Task.Delay(1000);
        envelope = await fixture.WaitForMailpitMessagesAsync(
            m => m.To.Any(t => string.Equals(t.Address, donorEmail, StringComparison.OrdinalIgnoreCase)),
            TimeSpan.FromSeconds(5));

        var matches = envelope.Messages
            .Where(m => m.To.Any(t => string.Equals(t.Address, donorEmail, StringComparison.OrdinalIgnoreCase)))
            .ToList();
        Assert.Single(matches);

        await using var dbScope = worker1.Services.CreateAsyncScope();
        var notifDb = dbScope.ServiceProvider.GetRequiredService<NotificationDbContext>();
        var processedRow = await notifDb.ProcessedMessages.AsNoTracking()
            .FirstOrDefaultAsync(x => x.MessageId == msgId && x.ConsumerName == "DonationCompletedConsumer");
        Assert.NotNull(processedRow);
        Assert.Equal(ProcessedMessageStatus.Succeeded, processedRow!.Status);

        // At-least-once + lease heartbeat boundary trên SQL Server thật:
        // RenewLeaseAsync kéo dài lease cho worker1 -> reclaim sau khi hết hạn -> worker cũ (lease1) bị từ chối LeaseLost
        var crashMsgId = Guid.NewGuid();
        var dedupStore = dbScope.ServiceProvider.GetRequiredService<INotificationDeduplicationStore>();
        var tCrash = DateTime.UtcNow;
        var lease1 = await dedupStore.TryAcquireAsync(crashMsgId, "DonationCompletedConsumer", null, tCrash);
        Assert.Equal(LeaseAcquisitionStatus.Acquired, lease1.Status);

        var renewOutcome = await dedupStore.RenewLeaseAsync(crashMsgId, "DonationCompletedConsumer", lease1.LeaseId!.Value, tCrash.AddSeconds(20));
        Assert.Equal(LeaseMutationOutcome.Updated, renewOutcome);

        var leaseDuringActive = await dedupStore.TryAcquireAsync(crashMsgId, "DonationCompletedConsumer", null, tCrash.AddSeconds(30));
        Assert.Equal(LeaseAcquisitionStatus.InFlightByAnotherWorker, leaseDuringActive.Status);

        var leaseAfterExpire = await dedupStore.TryAcquireAsync(crashMsgId, "DonationCompletedConsumer", null, tCrash.AddMinutes(10));
        Assert.Equal(LeaseAcquisitionStatus.Acquired, leaseAfterExpire.Status);
        Assert.Equal(2, leaseAfterExpire.AttemptCount);

        var staleRenewOutcome = await dedupStore.RenewLeaseAsync(crashMsgId, "DonationCompletedConsumer", lease1.LeaseId!.Value, tCrash.AddMinutes(10));
        Assert.Equal(LeaseMutationOutcome.LeaseLost, staleRenewOutcome);
        var staleCommitOutcome = await dedupStore.MarkSucceededAsync(crashMsgId, "DonationCompletedConsumer", lease1.LeaseId!.Value, tCrash.AddMinutes(10));
        Assert.Equal(LeaseMutationOutcome.LeaseLost, staleCommitOutcome);
    }

    [Fact]
    public async Task FriendInvitation_RejectsSelfInvite_DeliversToMailpit_AndEnforcesRedisDistributedRateLimitAcrossInstances()
    {
        await fixture.ClearMailpitAsync();

        var gatewayClient = fixture.CreateGatewayClient();
        var userAToken = await CreateConfirmedUserAndGetJwtAsync(gatewayClient, "invite-user-a");
        var userBToken = await CreateConfirmedUserAndGetJwtAsync(gatewayClient, "invite-user-b");

        // Decode userA email from JWT payload to verify self-invite rejection via Gateway
        var jwtPayloadB64 = userAToken.Split('.')[1];
        jwtPayloadB64 = jwtPayloadB64.PadRight((jwtPayloadB64.Length + 3) / 4 * 4, '=').Replace('-', '+').Replace('_', '/');
        var userAEmail = JsonDocument.Parse(Convert.FromBase64String(jwtPayloadB64))
            .RootElement.GetProperty("email").GetString()!;

        using (var selfInviteReq = new HttpRequestMessage(HttpMethod.Post, "/api/content/invitations")
        {
            Content = JsonContent.Create(new { recipientEmail = userAEmail, message = "Self" })
        })
        {
            selfInviteReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", userAToken);
            var selfRes = await gatewayClient.SendAsync(selfInviteReq);
            Assert.Equal(HttpStatusCode.BadRequest, selfRes.StatusCode);
        }

        // Valid invite via Gateway -> Outbox -> RabbitMQ -> Mailpit (with HTML encoding check)
        var friendEmail = $"invited-friend-{Guid.NewGuid():N}@example.com";
        using (var validInviteReq = new HttpRequestMessage(HttpMethod.Post, "/api/content/invitations")
        {
            Content = JsonContent.Create(new
            {
                recipientEmail = friendEmail,
                message = "Join us <script>xss()</script> at Give-AID!"
            })
        })
        {
            validInviteReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", userAToken);
            var validRes = await gatewayClient.SendAsync(validInviteReq);
            validRes.EnsureSuccessStatusCode();
        }

        var envelope = await fixture.WaitForMailpitMessagesAsync(
            m => m.To.Any(t => string.Equals(t.Address, friendEmail, StringComparison.OrdinalIgnoreCase)),
            TimeSpan.FromSeconds(25));
        var mailSummary = envelope.Messages.FirstOrDefault(
            m => m.To.Any(t => string.Equals(t.Address, friendEmail, StringComparison.OrdinalIgnoreCase)));
        Assert.NotNull(mailSummary);
        var mailDetail = await fixture.GetMailpitMessageDetailAsync(mailSummary!.ID);
        Assert.NotNull(mailDetail);
        Assert.DoesNotContain("<script>", mailDetail!.HTML);
        Assert.Contains("&lt;script&gt;xss()&lt;/script&gt;", mailDetail.HTML);
        Assert.Contains($"{GiveAidPlatformFixture.FrontendBaseUrl}/register", mailDetail.HTML);

        // Multi-instance Redis distributed rate limit test: 2 Content.Api factories sharing Redis container with permitLimit = 3
        var sharedLimitSettings = new Dictionary<string, string?>
        {
            ["RateLimiting:InvitationPermitLimit"] = "3",
            ["RateLimiting:InvitationWindowMinutes"] = "5"
        };
        await using var contentInst1 = fixture.CreateContentFactory(sharedLimitSettings);
        await using var contentInst2 = fixture.CreateContentFactory(sharedLimitSettings);
        using var c1 = contentInst1.CreateClient();
        using var c2 = contentInst2.CreateClient();

        // Use a dedicated fresh user so previous gateway invitation doesn't affect counter window
        var rateUserJwt = await CreateConfirmedUserAndGetJwtAsync(gatewayClient, "redis-rl-user");

        async Task<HttpResponseMessage> SendViaAsync(HttpClient client, string jwt, string targetEmail)
        {
            using var msg = new HttpRequestMessage(HttpMethod.Post, "/api/content/invitations")
            {
                Content = JsonContent.Create(new { recipientEmail = targetEmail, message = "RL check" })
            };
            msg.Headers.Authorization = new AuthenticationHeaderValue("Bearer", jwt);
            return await client.SendAsync(msg);
        }

        // Requests 1..3 alternate across Inst1 and Inst2 -> all 200 OK
        Assert.Equal(HttpStatusCode.OK, (await SendViaAsync(c1, rateUserJwt, $"rl1-{Guid.NewGuid():N}@example.com")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await SendViaAsync(c2, rateUserJwt, $"rl2-{Guid.NewGuid():N}@example.com")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await SendViaAsync(c1, rateUserJwt, $"rl3-{Guid.NewGuid():N}@example.com")).StatusCode);

        // Request 4 hits Inst2 -> shared Redis counter hits 4 > 3 -> 429 TooManyRequests kèm Retry-After!
        var limitedResp = await SendViaAsync(c2, rateUserJwt, $"rl4-{Guid.NewGuid():N}@example.com");
        Assert.Equal(HttpStatusCode.TooManyRequests, limitedResp.StatusCode);
        Assert.True(limitedResp.Headers.RetryAfter?.Delta is { TotalSeconds: >= 1 },
            "HTTP 429 response must include positive integer Retry-After header.");

        // Different user B hitting Inst2 STILL succeeds cleanly (no shared global lockout)
        Assert.Equal(HttpStatusCode.OK, (await SendViaAsync(c2, userBToken, $"rlb-{Guid.NewGuid():N}@example.com")).StatusCode);
    }

    [Fact]
    public async Task ProductionRateLimiter_WithoutRedisOrWhenDisconnected_FailsClosedWithNoInMemoryFallback()
    {
        // 1. Môi trường Production thiếu Redis connection string PHẢI fail-fast ngay khi boot (bỏ qua REDIS_REQUIRED=false)
        await using var missingRedisGateway = fixture.CreateIsolatedGatewayFactory(new Dictionary<string, string?>
        {
            [Microsoft.AspNetCore.Hosting.WebHostDefaults.EnvironmentKey] = "Production",
            ["REDIS_REQUIRED"] = "false",
            ["Redis:RequireDistributed"] = "false",
            ["Redis:ConnectionString"] = string.Empty,
            ["REDIS_CONNECTION_STRING"] = string.Empty
        });
        Assert.ThrowsAny<InvalidOperationException>(() => _ = missingRedisGateway.Services);

        // 2. Khi bắt buộc distributed rate limiter nhưng Redis mất kết nối, request PHẢI fail-closed (503) — không fallback In-Memory 200
        await using var downRedisContent = fixture.CreateContentFactory(new Dictionary<string, string?>
        {
            ["Redis:ConnectionString"] = "127.0.0.1:63999,abortConnect=false,connectTimeout=200",
            ["Redis:RequireDistributed"] = "true"
        });
        using var downClient = downRedisContent.CreateClient();
        var jwt = await CreateConfirmedUserAndGetJwtAsync(fixture.CreateGatewayClient(), "down-redis-user");

        using var req = new HttpRequestMessage(HttpMethod.Post, "/api/content/invitations")
        {
            Content = JsonContent.Create(new { recipientEmail = "someone@example.com", message = "Test fail-closed" })
        };
        req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", jwt);
        var resp = await downClient.SendAsync(req);

        Assert.Equal(HttpStatusCode.ServiceUnavailable, resp.StatusCode);
    }

    [Fact]
    public async Task CorruptedNotificationPayload_RoutesDirectlyToDeadLettered_WithoutRetry()
    {
        await using var worker = fixture.CreateNotificationFactory();
        _ = worker.Services;

        var badMsgId = Guid.NewGuid();
        await using (var scope = worker.Services.CreateAsyncScope())
        {
            var publisher = scope.ServiceProvider.GetRequiredService<IPublishEndpoint>();
            await publisher.Publish(new DonationCompletedEvent(
                Guid.NewGuid(),
                "GD-20261201-CORRUPT",
                "corrupted-not-v1-payload",
                "corrupt@example.com",
                10m,
                "Clean Water",
                DateTime.UtcNow), ctx => { ctx.MessageId = badMsgId; });
        }

        ProcessedMessage? deadRow = null;
        var deadline = DateTime.UtcNow.AddSeconds(20);
        while (DateTime.UtcNow < deadline)
        {
            await using var dbScope = worker.Services.CreateAsyncScope();
            var notifDb = dbScope.ServiceProvider.GetRequiredService<NotificationDbContext>();
            deadRow = await notifDb.ProcessedMessages.AsNoTracking()
                .FirstOrDefaultAsync(x => x.MessageId == badMsgId && x.ConsumerName == "DonationCompletedConsumer");
            if (deadRow is { Status: ProcessedMessageStatus.DeadLettered })
            {
                break;
            }
            await Task.Delay(250);
        }

        Assert.NotNull(deadRow);
        Assert.Equal(ProcessedMessageStatus.DeadLettered, deadRow!.Status);
        Assert.Equal(1, deadRow.AttemptCount);
    }
}
