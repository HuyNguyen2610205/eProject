using GiveAid.Shared.Events;
using MassTransit;
using MassTransit.Testing;
using Microsoft.Extensions.DependencyInjection;
using Moq;
using Notification.Api.Consumers;
using Notification.Api.DTOs.Requests;
using Notification.Api.Services.Interfaces;

namespace GiveAid.Tests;

public class NotificationConsumerTests
{
    [Fact]
    public async Task DonationCompletedConsumer_ConsumesEvent_AndCallsEmailSender()
    {
        var emailSenderMock = new Mock<IEmailSender>();
        emailSenderMock
            .Setup(x => x.SendEmailAsync(It.IsAny<EmailSendRequest>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(true);

        await using var provider = new ServiceCollection()
            .AddLogging()
            .AddSingleton(emailSenderMock.Object)
            .AddMassTransitTestHarness(cfg =>
            {
                cfg.AddConsumer<DonationCompletedConsumer>();
            })
            .BuildServiceProvider(true);

        var harness = provider.GetRequiredService<ITestHarness>();
        await harness.Start();

        var evt = new DonationCompletedEvent(
            Guid.NewGuid(),
            "GD-20261126-0001",
            "Tran Thi B",
            "donor@test.com",
            100m,
            "Emergency Relief",
            DateTime.UtcNow);

        await harness.Bus.Publish(evt);

        Assert.True(await harness.Consumed.Any<DonationCompletedEvent>());

        emailSenderMock.Verify(
            x => x.SendEmailAsync(
                It.Is<EmailSendRequest>(r =>
                    r.ToEmail == "donor@test.com" &&
                    r.Subject.Contains("GD-20261126-0001") &&
                    r.Body.Contains("Emergency Relief")),
                It.IsAny<CancellationToken>()),
            Times.Once);
    }

    [Fact]
    public async Task UserRegisteredVerificationConsumer_ConsumesEvent_AndCallsVerificationSender()
    {
        var emailSenderMock = new Mock<IEmailSender>();
        emailSenderMock
            .Setup(x => x.SendVerificationEmailAsync(It.IsAny<SendVerificationEmailRequest>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(true);

        await using var provider = new ServiceCollection()
            .AddLogging()
            .AddSingleton(emailSenderMock.Object)
            .AddMassTransitTestHarness(cfg =>
            {
                cfg.AddConsumer<UserRegisteredVerificationConsumer>();
            })
            .BuildServiceProvider(true);

        var harness = provider.GetRequiredService<ITestHarness>();
        await harness.Start();

        await harness.Bus.Publish(new UserRegisteredVerificationEvent(
            "newuser@test.com",
            "New User",
            "verify-token-123",
            "http://localhost:5173/verify?token=verify-token-123",
            DateTime.UtcNow));

        Assert.True(await harness.Consumed.Any<UserRegisteredVerificationEvent>());

        emailSenderMock.Verify(
            x => x.SendVerificationEmailAsync(
                It.Is<SendVerificationEmailRequest>(r =>
                    r.Email == "newuser@test.com" &&
                    r.Token == "verify-token-123"),
                It.IsAny<CancellationToken>()),
            Times.Once);
    }
}
