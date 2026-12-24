using GiveAid.Shared.Events;
using GiveAid.Shared.Security;
using MassTransit;
using MassTransit.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using Moq;
using Notification.Api.Consumers;
using Notification.Api.Data;
using Notification.Api.DTOs.Requests;
using Notification.Api.Services.Implementations;
using Notification.Api.Services.Interfaces;

namespace GiveAid.Tests;

public class NotificationConsumerTests
{
    [Theory]
    [InlineData(null)]
    [InlineData(0)]
    [InlineData(38)]
    public async Task DonationCompletedConsumer_RendersRecordedReceiptAmounts(int? feeInCents)
    {
        var emailSenderMock = new Mock<IEmailSender>();
        emailSenderMock
            .Setup(x => x.SendEmailAsync(It.IsAny<EmailSendRequest>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(true);

        var protector = AesGcmOutboxPayloadProtector.CreateForTests();
        var dbName = $"notif-consumer-{Guid.NewGuid():N}";

        await using var provider = new ServiceCollection()
            .AddLogging()
            .AddDbContext<NotificationDbContext>(o => o.UseInMemoryDatabase(dbName))
            .AddSingleton(Options.Create(new NotificationRetentionOptions()))
            .AddSingleton(Options.Create(new NotificationDeduplicationOptions()))
            .AddScoped<INotificationDeduplicationStore, SqlNotificationDeduplicationStore>()
            .AddSingleton<IOutboxPayloadProtector>(protector)
            .AddSingleton(emailSenderMock.Object)
            .AddMassTransitTestHarness(cfg =>
            {
                cfg.AddConsumer<DonationCompletedConsumer>();
            })
            .BuildServiceProvider(true);

        var harness = provider.GetRequiredService<ITestHarness>();
        await harness.Start();

        var msgId = Guid.NewGuid();
        var fee = feeInCents / 100m;
        var evt = new DonationCompletedEvent(
            Guid.NewGuid(),
            "GD-20261126-0001",
            protector.Protect("Tran Thi B", msgId, nameof(DonationCompletedEvent), 1),
            protector.Protect("donor@test.com", msgId, nameof(DonationCompletedEvent), 1),
            12.50m,
            "Emergency Relief",
            DateTime.UtcNow,
            ProcessingFee: fee,
            TotalCharged: 12.50m + fee);

        await harness.Bus.Publish(evt, ctx => { ctx.MessageId = msgId; });

        Assert.True(await harness.Consumed.Any<DonationCompletedEvent>());

        emailSenderMock.Verify(
            x => x.SendEmailAsync(
                It.Is<EmailSendRequest>(r =>
                    r.ToEmail == "donor@test.com" &&
                    r.Subject.Contains("GD-20261126-0001") &&
                    r.Body.Contains("Emergency Relief") &&
                    r.Body.Contains("$12.50 USD")),
                It.IsAny<CancellationToken>()),
            Times.Once);

        var receipt = (EmailSendRequest)Assert.Single(emailSenderMock.Invocations).Arguments[0];
        if (feeInCents is null)
        {
            Assert.DoesNotContain("Tổng thanh toán:", receipt.Body);
        }
        else if (feeInCents == 0)
        {
            Assert.DoesNotContain("Phí xử lý giả lập", receipt.Body);
            Assert.Matches(@"Tổng thanh toán:</td>\s*<td[^>]*>\$12\.50 USD", receipt.Body);
        }
        else
        {
            Assert.Matches(@"Phí xử lý giả lập \(3%\):</td>\s*<td[^>]*>\$0\.38 USD", receipt.Body);
            Assert.Matches(@"Tổng thanh toán:</td>\s*<td[^>]*>\$12\.88 USD", receipt.Body);
        }
    }

    [Fact]
    public async Task UserRegisteredVerificationConsumer_ConsumesEvent_AndCallsVerificationSender()
    {
        var emailSenderMock = new Mock<IEmailSender>();
        emailSenderMock
            .Setup(x => x.SendVerificationEmailAsync(It.IsAny<SendVerificationEmailRequest>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(true);

        var protector = AesGcmOutboxPayloadProtector.CreateForTests();
        var dbName = $"notif-consumer-{Guid.NewGuid():N}";

        await using var provider = new ServiceCollection()
            .AddLogging()
            .AddDbContext<NotificationDbContext>(o => o.UseInMemoryDatabase(dbName))
            .AddSingleton(Options.Create(new NotificationRetentionOptions()))
            .AddSingleton(Options.Create(new NotificationDeduplicationOptions()))
            .AddScoped<INotificationDeduplicationStore, SqlNotificationDeduplicationStore>()
            .AddSingleton<IOutboxPayloadProtector>(protector)
            .AddSingleton(emailSenderMock.Object)
            .AddMassTransitTestHarness(cfg =>
            {
                cfg.AddConsumer<UserRegisteredVerificationConsumer>();
            })
            .BuildServiceProvider(true);

        var harness = provider.GetRequiredService<ITestHarness>();
        await harness.Start();

        var userId = Guid.NewGuid();
        var msgId = Guid.NewGuid();
        var link = $"http://localhost:5173/verify-email?userId={userId}&token=verify-token-123";
        await harness.Bus.Publish(new UserRegisteredVerificationEvent(
            userId,
            protector.Protect("newuser@test.com", msgId, nameof(UserRegisteredVerificationEvent), 1),
            protector.Protect("New User", msgId, nameof(UserRegisteredVerificationEvent), 1),
            protector.Protect("verify-token-123", msgId, nameof(UserRegisteredVerificationEvent), 1),
            protector.Protect(link, msgId, nameof(UserRegisteredVerificationEvent), 1),
            DateTime.UtcNow), ctx => { ctx.MessageId = msgId; });

        Assert.True(await harness.Consumed.Any<UserRegisteredVerificationEvent>());

        emailSenderMock.Verify(
            x => x.SendVerificationEmailAsync(
                It.Is<SendVerificationEmailRequest>(r =>
                    r.UserId == userId &&
                    r.Email == "newuser@test.com" &&
                    r.Token == "verify-token-123"),
                It.IsAny<CancellationToken>()),
            Times.Once);
    }
}
