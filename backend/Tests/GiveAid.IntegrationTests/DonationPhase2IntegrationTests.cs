using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.RegularExpressions;
using Donation.Api.Data;
using Donation.Api.Data.Entities;
using GiveAid.IntegrationTests.Fixtures;
using Identity.Api.Data.Entities;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace GiveAid.IntegrationTests;

[Collection("GiveAidIntegration")]
public class DonationPhase2IntegrationTests(GiveAidPlatformFixture fixture)
{
    [Fact]
    public async Task LegacyFeeFlag_PledgeAnonymousAndFailedState_PersistedAndProjectedConsistently()
    {
        await fixture.ClearMailpitAsync();

        var gatewayClient = fixture.CreateGatewayClient();
        var donorEmail = $"donor-p2-{Guid.NewGuid():N}@example.com";
        const string donorPwd = "StrongPass#2026";

        await using (var idScope = fixture.IdentityFactory.Services.CreateAsyncScope())
        {
            var userManager = idScope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
            var user = new ApplicationUser
            {
                Id = Guid.NewGuid(),
                UserName = donorEmail,
                Email = donorEmail,
                FullName = "Tran Van Phase2",
                EmailConfirmed = true,
                IsActive = true
            };
            Assert.True((await userManager.CreateAsync(user, donorPwd)).Succeeded);
            Assert.True((await userManager.AddToRoleAsync(user, "User")).Succeeded);
        }

        var loginRes = await gatewayClient.PostAsJsonAsync("/api/auth/login", new { email = donorEmail, password = donorPwd });
        loginRes.EnsureSuccessStatusCode();
        var jwt = JsonDocument.Parse(await loginRes.Content.ReadAsStringAsync())
            .RootElement.GetProperty("data").GetProperty("accessToken").GetString()!;

        int causeId;
        await using (var donScope = fixture.DonationFactory.Services.CreateAsyncScope())
        {
            var db = donScope.ServiceProvider.GetRequiredService<DonationDbContext>();
            var cause = new Cause
            {
                Name = $"Phase2 Isolated Cause {Guid.NewGuid():N}",
                Slug = $"p2-cause-{Guid.NewGuid():N}",
                IsActive = true,
                ApprovalStatus = "Approved",
                DisplayOrder = 100
            };
            db.Causes.Add(cause);
            await db.SaveChangesAsync();
            causeId = cause.Id;
        }

        // 1. Unsupported payment method bị chặn 400
        using var badMethodReq = new HttpRequestMessage(HttpMethod.Post, "/api/donations")
        {
            Content = JsonContent.Create(new
            {
                causeId,
                donorName = "Tran Van Phase2",
                donorEmail,
                amount = 100m,
                coverProcessingFee = true,
                isAnonymous = true,
                frequency = "MonthlyPledge",
                paymentMethod = "PayPal",
                cardHolderName = "TRAN VAN PHASE2",
                cardNumber = "4242424242424242",
                expiryDate = "12/29",
                cvv = "123"
            })
        };
        badMethodReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", jwt);
        Assert.Equal(HttpStatusCode.BadRequest, (await gatewayClient.SendAsync(badMethodReq)).StatusCode);

        // 2. Client cũ gửi CoverProcessingFee = true nhưng không bị cộng phí.
        using var okReq = new HttpRequestMessage(HttpMethod.Post, "/api/donations")
        {
            Content = JsonContent.Create(new
            {
                causeId,
                donorName = "Tran Van Phase2",
                donorEmail,
                amount = 100m,
                coverProcessingFee = true,
                isAnonymous = true,
                frequency = "MonthlyPledge",
                paymentMethod = "MockCard",
                cardHolderName = "TRAN VAN PHASE2",
                cardNumber = "4242424242424242",
                expiryDate = "12/29",
                cvv = "123"
            })
        };
        okReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", jwt);
        var okRes = await gatewayClient.SendAsync(okReq);
        Assert.Equal(HttpStatusCode.OK, okRes.StatusCode);

        var okData = JsonDocument.Parse(await okRes.Content.ReadAsStringAsync()).RootElement.GetProperty("data");
        var txCode = okData.GetProperty("transactionCode").GetString()!;
        Assert.Equal(100.00m, okData.GetProperty("amount").GetDecimal());
        Assert.Equal(0m, okData.GetProperty("processingFee").GetDecimal());
        Assert.Equal(100m, okData.GetProperty("totalCharged").GetDecimal());
        Assert.True(okData.GetProperty("isAnonymous").GetBoolean());
        Assert.Equal("MonthlyPledge", okData.GetProperty("frequency").GetString());
        Assert.Equal("Successful", okData.GetProperty("status").GetString());
        Assert.Equal(JsonValueKind.Null, okData.GetProperty("failedAt").ValueKind);

        // Lấy tracking token từ Mailpit và kiểm tra public projection ẩn danh
        var envelope = await fixture.WaitForMailpitMessagesAsync(
            m => m.To.Any(t => string.Equals(t.Address, donorEmail, StringComparison.OrdinalIgnoreCase)),
            TimeSpan.FromSeconds(25));
        var mailMsg = envelope.Messages.First(
            m => m.To.Any(t => string.Equals(t.Address, donorEmail, StringComparison.OrdinalIgnoreCase)));
        var mailDetail = await fixture.GetMailpitMessageDetailAsync(mailMsg.ID);
        Assert.NotNull(mailDetail);
        Assert.DoesNotContain("Phí xử lý giả lập", mailDetail!.HTML);
        var match = Regex.Match(mailDetail.HTML, @"token=([^&""'\s<]+)");
        Assert.True(match.Success);
        var trackingToken = Uri.UnescapeDataString(match.Groups[1].Value);

        var trackRes = await gatewayClient.GetAsync($"/api/donations/track/{txCode}?token={Uri.EscapeDataString(trackingToken)}");
        Assert.Equal(HttpStatusCode.OK, trackRes.StatusCode);
        var trackData = JsonDocument.Parse(await trackRes.Content.ReadAsStringAsync()).RootElement.GetProperty("data");
        Assert.Equal("Anonymous Supporter", trackData.GetProperty("donorDisplayName").GetString());
        Assert.Equal(0m, trackData.GetProperty("processingFee").GetDecimal());
        Assert.Equal(100m, trackData.GetProperty("totalCharged").GetDecimal());
        Assert.Equal("MonthlyPledge", trackData.GetProperty("frequency").GetString());

        // 3. Giao dịch Failed trả 402 PaymentRequired, FailedAt != null, CompletedAt == null, và không cộng TotalRaised
        using var failReq = new HttpRequestMessage(HttpMethod.Post, "/api/donations")
        {
            Content = JsonContent.Create(new
            {
                causeId,
                donorName = "Tran Van Phase2",
                donorEmail,
                amount = 200m,
                coverProcessingFee = true,
                isAnonymous = false,
                frequency = "OneTime",
                paymentMethod = "MockCard",
                cardHolderName = "TRAN VAN PHASE2",
                cardNumber = "4242424242420000",
                expiryDate = "12/29",
                cvv = "123"
            })
        };
        failReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", jwt);
        var failRes = await gatewayClient.SendAsync(failReq);
        Assert.Equal(HttpStatusCode.PaymentRequired, failRes.StatusCode);

        var failJson = JsonDocument.Parse(await failRes.Content.ReadAsStringAsync()).RootElement;
        Assert.False(failJson.GetProperty("success").GetBoolean());
        var failData = failJson.GetProperty("data");
        Assert.Equal("Failed", failData.GetProperty("status").GetString());
        Assert.Equal(JsonValueKind.Null, failData.GetProperty("completedAt").ValueKind);
        Assert.NotEqual(JsonValueKind.Null, failData.GetProperty("failedAt").ValueKind);

        // Cause TotalRaised chỉ cộng giao dịch thành công.
        var causeDetail = await gatewayClient.GetAsync($"/api/donations/campaigns/{causeId}");
        Assert.Equal(HttpStatusCode.OK, causeDetail.StatusCode);
        var causeData = JsonDocument.Parse(await causeDetail.Content.ReadAsStringAsync()).RootElement.GetProperty("data");
        Assert.Equal(100.00m, causeData.GetProperty("totalRaised").GetDecimal());

        gatewayClient.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", jwt);
        var ids = new HashSet<Guid>();
        foreach (var page in new[] { 1, 2 })
        {
            var history = await gatewayClient.GetFromJsonAsync<JsonElement>(
                $"/api/donations/my-history?page={page}&pageSize=1");
            var item = Assert.Single(history.GetProperty("data").EnumerateArray());
            Assert.True(ids.Add(item.GetProperty("id").GetGuid()));
            var summary = history.GetProperty("summary");
            Assert.Equal(2, summary.GetProperty("totalCount").GetInt32());
            Assert.Equal(1, summary.GetProperty("receiptCount").GetInt32());
            Assert.Equal(1, summary.GetProperty("campaignCount").GetInt32());
            Assert.Equal(100m, summary.GetProperty("totalAmount").GetDecimal());
        }
    }
}
