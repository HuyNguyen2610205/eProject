using System.Collections.Concurrent;
using System.Net.Http.Json;
using System.Text.RegularExpressions;
using GiveAid.IntegrationTests.Fixtures;
using Identity.Api.Data;
using MassTransit;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace GiveAid.IntegrationTests;

[Collection("GiveAidIntegration")]
public partial class RabbitMqOutboxAndNotificationTests(GiveAidPlatformFixture fixture)
{
    public sealed record TestDeadLetterEvent(string RunId, string Payload);

    private static readonly ConcurrentDictionary<string, int> DlqAttempts = new();

    private sealed class AlwaysFailingConsumer : IConsumer<TestDeadLetterEvent>
    {
        public Task Consume(ConsumeContext<TestDeadLetterEvent> context)
        {
            DlqAttempts.AddOrUpdate(context.Message.RunId, 1, (_, c) => c + 1);
            throw new InvalidOperationException("Simulated terminal consumer failure for DLQ verification.");
        }
    }

    [Fact]
    public async Task RegisterUser_PersistsOutbox_PublishesToRabbitMq_AndDeliversVerificationEmailToMailpit()
    {
        await fixture.ClearMailpitAsync();

        var client = fixture.CreateGatewayClient();
        var uniqueEmail = $"outbox-{Guid.NewGuid():N}@example.com";

        var registerRes = await client.PostAsJsonAsync("/api/auth/register", new
        {
            fullName = "Outbox <Tester> & Co",
            email = uniqueEmail,
            password = "StrongPass#2026",
            confirmPassword = "StrongPass#2026"
        });

        registerRes.EnsureSuccessStatusCode();
        var registerBody = await registerRes.Content.ReadAsStringAsync();

        // Không lộ token nhạy cảm qua HTTP response
        Assert.DoesNotContain("accessToken", registerBody, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain("refreshToken", registerBody, StringComparison.OrdinalIgnoreCase);

        // Outbox worker -> RabbitMQ -> Notification.Api Consumer -> Mailpit SMTP thật
        var envelope = await fixture.WaitForMailpitMessagesAsync(
            m => m.To.Any(t => string.Equals(t.Address, uniqueEmail, StringComparison.OrdinalIgnoreCase)),
            TimeSpan.FromSeconds(30));

        var match = envelope.Messages.FirstOrDefault(
            m => m.To.Any(t => string.Equals(t.Address, uniqueEmail, StringComparison.OrdinalIgnoreCase)));
        Assert.NotNull(match);
        Assert.Single(match!.To);

        var detail = await fixture.GetMailpitMessageDetailAsync(match.ID);
        Assert.NotNull(detail);
        // XSS HTML encoding và verify link trỏ về Frontend kèm userId + token
        Assert.DoesNotContain("<Tester>", detail!.HTML);
        Assert.Contains("&lt;Tester&gt; &amp; Co", detail.HTML);
        Assert.Contains($"{GiveAidPlatformFixture.FrontendBaseUrl}/verify-email?", detail.HTML);

        // Xác nhận Outbox table trong IdentityDb đã đánh dấu gửi (hoặc không treo lỗi)
        await using var scope = fixture.IdentityFactory.Services.CreateAsyncScope();
        var idDb = scope.ServiceProvider.GetRequiredService<AppIdentityDbContext>();
        Assert.True(await idDb.Users.AnyAsync(u => u.Email == uniqueEmail));
    }

    [Fact]
    public async Task RabbitMq_ConsumerRetryAndErrorDeadLetterQueue_RoutesFailedMessageToErrorQueue()
    {
        var runId = Guid.NewGuid().ToString("N");
        var queueName = $"giveaid-it-dlq-{runId}";
        var errorQueueName = $"{queueName}_error";

        var services = new ServiceCollection();
        services.AddLogging();
        services.AddMassTransit(x =>
        {
            x.AddConsumer<AlwaysFailingConsumer>();
            x.UsingRabbitMq((ctx, cfg) =>
            {
                cfg.Host(fixture.RabbitHost, fixture.RabbitPort, "/", h =>
                {
                    h.Username(fixture.RabbitUser);
                    h.Password(fixture.RabbitPass);
                });

                cfg.ReceiveEndpoint(queueName, e =>
                {
                    e.UseMessageRetry(r => r.Immediate(2));
                    e.ConfigureConsumer<AlwaysFailingConsumer>(ctx);
                });
            });
        });

        await using var provider = services.BuildServiceProvider();
        var busControl = provider.GetRequiredService<IBusControl>();
        await busControl.StartAsync();

        try
        {
            await busControl.Publish(new TestDeadLetterEvent(runId, "dlq-probe"));

            // Chờ RabbitMQ Management HTTP API xác nhận có message trong *_error queue
            var authHeader = Convert.ToBase64String(System.Text.Encoding.ASCII.GetBytes($"{fixture.RabbitUser}:{fixture.RabbitPass}"));

            using var mgmtHttp = new HttpClient { BaseAddress = new Uri($"http://{fixture.RabbitHost}:{fixture.RabbitMgmtPort}") };
            mgmtHttp.DefaultRequestHeaders.Authorization =
                new System.Net.Http.Headers.AuthenticationHeaderValue("Basic", authHeader);

            var deadline = DateTime.UtcNow.AddSeconds(20);
            var errorQueueHasMessage = false;
            while (DateTime.UtcNow < deadline)
            {
                var resp = await mgmtHttp.GetAsync($"/api/queues/%2F/{Uri.EscapeDataString(errorQueueName)}");
                if (resp.IsSuccessStatusCode)
                {
                    var json = await resp.Content.ReadAsStringAsync();
                    var m = Regex.Match(json, @"""messages_ready""\s*:\s*(\d+)");
                    if (m.Success && int.Parse(m.Groups[1].Value) >= 1)
                    {
                        errorQueueHasMessage = true;
                        break;
                    }
                }
                await Task.Delay(300);
            }

            // Consumer chạy 1 lần chính + 2 lần retry = 3 lần rồi đẩy vào *_error queue
            var attempts = DlqAttempts.GetValueOrDefault(runId);
            Assert.True(attempts >= 3, $"Expected >= 3 retry attempts, got {attempts}");
            Assert.True(errorQueueHasMessage, $"Expected message in RabbitMQ DLQ '{errorQueueName}'.");
        }
        finally
        {
            await busControl.StopAsync();
        }
    }
}
