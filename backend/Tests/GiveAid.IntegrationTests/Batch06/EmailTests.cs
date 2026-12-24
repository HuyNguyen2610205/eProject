using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using GiveAid.IntegrationTests.Fixtures;

namespace GiveAid.IntegrationTests.Batch06;

[Collection("GiveAidIntegration")]
public sealed class EmailTests(GiveAidPlatformFixture platform)
{
    private const string Root = "/api/notifications/emails/";
    private const string Verify = "send-verification";
    private const string Reset = "send-password-reset";
    private readonly string _email = $"b06+{Guid.NewGuid():N}@example.test";

    private async Task Post(string action, object payload, HttpStatusCode expected = HttpStatusCode.OK, bool internalCall = true)
    {
        using var client = platform.NotificationFactory.CreateClient();
        client.Timeout = TimeSpan.FromSeconds(15);
        if (internalCall) client.DefaultRequestHeaders.Add("X-Internal-Secret", GiveAidPlatformFixture.InternalSecret);
        using var response = await client.PostAsJsonAsync(Root + action, payload);
        Assert.Equal(expected, response.StatusCode);
        if (expected == HttpStatusCode.OK)
        {
            var json = await response.Content.ReadFromJsonAsync<JsonElement>();
            Assert.True(json.GetProperty("success").GetBoolean());
            Assert.True(json.GetProperty("data").GetBoolean());
        }
    }

    private async Task<MailpitMessageDetail> ReadMail()
    {
        bool Matches(MailpitMessageSummary message) => message.To.Any(to => to.Address == _email);
        var mailbox = await platform.WaitForMailpitMessagesAsync(Matches, TimeSpan.FromSeconds(8));
        var item = Assert.Single(mailbox.Messages, Matches);
        Assert.Single(item.To);
        var detail = await platform.GetMailpitMessageDetailAsync(item.ID);
        Assert.NotNull(detail);
        return detail;
    }

    [Fact]
    public Task B06_039_ExternalCallDeniedBeforeEmailDispatch() =>
        Post("send", new { toEmail = _email, subject = "Test", body = "Notice" }, HttpStatusCode.Unauthorized, false);

    [Fact]
    public Task B06_040_MalformedRecipientRejected() =>
        Post("send", new { toEmail = "missing-domain", subject = "Test", body = "Notice" }, HttpStatusCode.BadRequest);

    [Fact]
    public Task B06_041_WhitespaceSubjectRejected() =>
        Post("send", new { toEmail = _email, subject = "   ", body = "Notice" }, HttpStatusCode.BadRequest);

    [Fact]
    public async Task B06_042_Utf8PlainTextDeliveredWithoutHtml()
    {
        const string text = "Cảm ơn bạn đã đồng hành!";
        await Post("send", new { toEmail = _email, subject = "Thư cảm ơn", body = text, isHtml = false });
        var message = await ReadMail();
        Assert.Equal("Thư cảm ơn", message.Subject);
        Assert.Equal(text, message.Text.Trim());
        Assert.True(string.IsNullOrWhiteSpace(message.HTML));
    }

    [Fact]
    public async Task B06_043_DefaultBodyFormatIsHtml()
    {
        const string markup = "<strong>GiveAid</strong>";
        await Post("send", new { toEmail = _email, subject = "News", body = markup });
        Assert.Contains(markup, (await ReadMail()).HTML);
    }

    [Fact]
    public Task B06_044_VerificationRequiresTokenEvenWithUserId() =>
        Post(Verify, new { email = _email, userId = Guid.NewGuid() }, HttpStatusCode.BadRequest);

    [Fact]
    public Task B06_045_VerificationNeedsLinkOrUserId() =>
        Post(Verify, new { email = _email, token = "test-only" }, HttpStatusCode.BadRequest);

    [Fact]
    public async Task B06_046_VerificationLinkCarriesUserAndEncodedToken()
    {
        var id = Guid.NewGuid();
        await Post(Verify, new { email = _email, userId = id, token = "A+B/=" });
        var html = WebUtility.HtmlDecode((await ReadMail()).HTML);
        Assert.Contains($"{GiveAidPlatformFixture.FrontendBaseUrl}/verify-email?userId={id}&token=A%2BB%2F%3D", html);
    }

    [Fact]
    public async Task B06_047_VerificationCanUseExplicitLocalLinkWithoutUserId()
    {
        var link = GiveAidPlatformFixture.FrontendBaseUrl + "/verify-email?token=from-local-link";
        await Post(Verify, new { email = _email, confirmationLink = link, token = "test-only" });
        Assert.Contains(link, (await ReadMail()).HTML);
    }

    [Fact]
    public Task B06_048_ResetRequiresNonBlankToken() =>
        Post(Reset, new { email = _email, token = "  " }, HttpStatusCode.BadRequest);

    [Fact]
    public async Task B06_049_ResetLinkPreservesPlusAddressAndSpecialCharacters()
    {
        await Post(Reset, new { email = _email, token = "A+B/=" });
        var html = WebUtility.HtmlDecode((await ReadMail()).HTML);
        Assert.Contains($"/reset-password?email={Uri.EscapeDataString(_email)}&token=A%2BB%2F%3D", html);
    }

    [Fact]
    public async Task B06_050_ResetEmailUsesConfiguredLocalLinkAndDisplayName()
    {
        var link = GiveAidPlatformFixture.FrontendBaseUrl + "/reset-password?token=local";
        await Post(Reset, new { email = _email, token = "test-only", resetLink = link, fullName = "An Nguyen" });
        var html = WebUtility.HtmlDecode((await ReadMail()).HTML);
        Assert.Contains(link, html);
        Assert.Contains("An Nguyen", html);
    }
}
