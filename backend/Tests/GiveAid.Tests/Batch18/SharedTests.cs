using GiveAid.Shared;
using MassTransit;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using Xunit;

namespace GiveAid.Tests.Batch18;

public class SharedTests
{
    private static IConfiguration Config(params (string Key, string Value)[] pairs) =>
        new ConfigurationBuilder().AddInMemoryCollection(pairs.ToDictionary(x => x.Key, x => (string?)x.Value)).Build();

    [Fact]
    public void B18_031_EnvironmentOverridesStaleFrontendConfig() =>
        Assert.Equal("https://site.test/app", AppOptions.ResolveFrontendBaseUrl("http://old.test", " https://site.test/app/ ", false));

    [Fact]
    public void B18_032_DevelopmentDefaultsToLocalSpaWhenUnset() =>
        Assert.Equal("http://localhost:5173", AppOptions.ResolveFrontendBaseUrl(null, " ", true));

    [Fact]
    public void B18_033_ContainerFrontendAcceptsHttpOnlyInDevelopment()
    {
        const string url = "http://FRONTEND:5173";
        Assert.Equal(url, AppOptions.ResolveFrontendBaseUrl(url, null, true));
        Assert.False(AppOptions.IsAllowedFrontendUrl(url, false));
    }

    [Fact]
    public void B18_034_DevelopmentRejectsExternalPlainHttp() =>
        Assert.Throws<InvalidOperationException>(() => AppOptions.ResolveFrontendBaseUrl("http://external.test", null, true));

    [Fact]
    public void B18_035_InvalidOrRelativeBaseIsNeverAnAbsoluteOrigin()
    {
        Assert.False(AppOptions.IsAllowedFrontendUrl(" ", true));
        Assert.False(AppOptions.IsAllowedFrontendUrl("../app", true));
        Assert.True(AppOptions.IsAllowedFrontendUrl("http://127.0.0.1:8080", true));
    }

    [Fact]
    public void B18_036_NoJwtSectionFailsRegistration() =>
        Assert.Contains("JwtOptions", Assert.Throws<InvalidOperationException>(() =>
            new ServiceCollection().AddStandardJwtBearer(Config())).Message);

    [Fact]
    public void B18_037_WhitespaceSecretRejectedEvenWithIssuer() =>
        Assert.Contains("Secret", Assert.Throws<InvalidOperationException>(() =>
            new ServiceCollection().AddStandardJwtBearer(Config(("JwtOptions:Issuer", "issuer"), ("JwtOptions:Secret", " ")))).Message);

    [Fact]
    public void B18_038_SingleDeliveryConsumesNoRetryWindow()
    {
        var retry = NotificationDeliveryRetryOptions.BindAndValidate(Config(("NotificationDeliveryRetry:MaxDeliveryAttempts", "1")));
        Assert.Equal(0, retry.MassTransitRetryCount);
        Assert.Equal(TimeSpan.Zero, retry.ResolveMaxBrokerRetryDuration());
    }

    [Fact]
    public void B18_039_MissingBrokerUserFailsBeforeBusConfiguration() =>
        Assert.Contains("Username", Assert.Throws<InvalidOperationException>(() =>
            new ServiceCollection().AddGiveAidRabbitMq(Config(("RABBITMQ_PASS", "test")))).Message);

    [Fact]
    public void B18_040_BlankBrokerPasswordIsNotADefaultCredential() =>
        Assert.Contains("Password", Assert.Throws<InvalidOperationException>(() =>
            new ServiceCollection().AddGiveAidRabbitMq(Config(("RabbitMq:Username", "test"), ("RABBITMQ_PASS", " ")))).Message);

    [Fact]
    public void B18_041_InvalidRetryRangeStopsBusRegistration()
    {
        var config = Config(("RABBITMQ_USER", "test"), ("RABBITMQ_PASS", "test"),
            ("NotificationDeliveryRetry:MaxIntervalSeconds", "1"), ("NotificationDeliveryRetry:MinIntervalSeconds", "5"));
        Assert.Contains("MaxIntervalSeconds", Assert.Throws<InvalidOperationException>(() =>
            new ServiceCollection().AddGiveAidRabbitMq(config)).Message);
    }

    // Resolve the bus address without starting any network transport.
    private static Uri Address(IConfiguration configuration)
    {
        var services = new ServiceCollection();
        services.AddLogging();
        services.AddGiveAidRabbitMq(configuration);
        using var provider = services.BuildServiceProvider();
        return provider.GetRequiredService<IBus>().Address;
    }

    [Fact]
    public void B18_042_EnvironmentOverridesDefaultBrokerEndpoint()
    {
        var uri = Address(Config(("RABBITMQ_USER", "test"), ("RABBITMQ_PASS", "test"),
            ("RABBITMQ_HOST", " broker.invalid "), ("RABBITMQ_PORT", "5701"), ("RABBITMQ_VHOST", " qa ")));
        Assert.Equal("broker.invalid", uri.Host);
        Assert.Equal(5701, uri.Port);
        Assert.StartsWith("/qa/", uri.AbsolutePath);
    }

    [Fact]
    public void B18_043_ConfiguredBrokerWinsAndZeroPortDoesNotOverride()
    {
        var uri = Address(Config(("RabbitMq:Username", "test"), ("RabbitMq:Password", "test"),
            ("RabbitMq:Host", "configured.invalid"), ("RabbitMq:VirtualHost", "stage"), ("RabbitMq:Port", "5710"),
            ("RABBITMQ_PORT", "0"), ("RABBITMQ_HOST", "ignored.invalid"), ("RABBITMQ_VHOST", "ignored")));
        Assert.Equal("configured.invalid", uri.Host);
        Assert.Equal(5710, uri.Port);
        Assert.StartsWith("/stage/", uri.AbsolutePath);
    }

    [Fact]
    public void B18_044_SecureBrokerWithNoRetriesResolvesCustomPolicy()
    {
        var services = new ServiceCollection();
        services.AddLogging();
        var configured = false;
        services.AddGiveAidRabbitMq(Config(("RabbitMq:Host", " "), ("RABBITMQ_HOST", "secure.invalid"),
            ("RabbitMq:VirtualHost", " "), ("RABBITMQ_VHOST", "secure"), ("RABBITMQ_USER", "test"),
            ("RABBITMQ_PASS", "test"), ("RABBITMQ_USE_SSL", "true"), ("NotificationDeliveryRetry:MaxDeliveryAttempts", "1")),
            configureRabbitMq: (_, _) => configured = true);
        using var provider = services.BuildServiceProvider();
        Assert.Equal("secure.invalid", provider.GetRequiredService<IBus>().Address.Host);
        Assert.True(configured);
        Assert.Equal(0, provider.GetRequiredService<IOptions<NotificationDeliveryRetryOptions>>().Value.MassTransitRetryCount);
    }
}
