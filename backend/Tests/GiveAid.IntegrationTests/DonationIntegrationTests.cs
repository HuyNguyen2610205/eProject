using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text.Json;
using System.Text.RegularExpressions;
using Donation.Api.Data;
using GiveAid.IntegrationTests.Fixtures;
using Identity.Api.Data.Entities;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace GiveAid.IntegrationTests;

[Collection("GiveAidIntegration")]
public class DonationIntegrationTests(GiveAidPlatformFixture fixture)
{
    [Fact]
    public async Task EndToEndDonation_PersistsTrackingHash_SendsMailpitEmail_IsIdempotent_AndProtectsPii()
    {
        await fixture.ClearMailpitAsync();

        var gatewayClient = fixture.CreateGatewayClient();
        var donorEmail = $"donor-it-{Guid.NewGuid():N}@example.com";
        const string donorPwd = "StrongPass#2026";

        // Tạo donor đã xác thực email và đăng nhập để lấy JWT (POST /api/donations yêu cầu xác thực)
        await using (var idScope = fixture.IdentityFactory.Services.CreateAsyncScope())
        {
            var userManager = idScope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
            var user = new ApplicationUser
            {
                Id = Guid.NewGuid(),
                UserName = donorEmail,
                Email = donorEmail,
                FullName = "Tran Thi Donor",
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

        await using var seedScope = fixture.DonationFactory.Services.CreateAsyncScope();
        var db = seedScope.ServiceProvider.GetRequiredService<DonationDbContext>();
        var cause = await db.Causes.FirstAsync(c => c.IsActive);

        var idemKey = $"don-it-{Guid.NewGuid():N}";

        // 1. Thẻ sai Luhn phải bị từ chối ở Gateway/Donation API trước khi lưu DB
        using var badCardReq = new HttpRequestMessage(HttpMethod.Post, "/api/donations")
        {
            Content = JsonContent.Create(new
            {
                causeId = cause.Id,
                donorName = "Bad Card",
                donorEmail,
                amount = 50m,
                cardHolderName = "BAD CARD",
                cardNumber = "4242424242424243",
                expiryDate = "12/29",
                cvv = "888"
            })
        };
        badCardReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", jwt);
        var badCardRes = await gatewayClient.SendAsync(badCardReq);
        Assert.Equal(HttpStatusCode.BadRequest, badCardRes.StatusCode);

        // 2. Quyên góp hợp lệ với Idempotency-Key -> lưu DB (hash SHA-256) + không lưu PAN/CVV + gửi mail cảm ơn Mailpit
        using var req1 = new HttpRequestMessage(HttpMethod.Post, "/api/donations")
        {
            Content = JsonContent.Create(new
            {
                causeId = cause.Id,
                donorName = "Tran Thi Donor",
                donorEmail,
                donorPhone = "0987654321",
                amount = 150m,
                notes = "Confidential note should not leak",
                cardHolderName = "TRAN THI DONOR",
                cardNumber = "4242 4242 4242 4242",
                expiryDate = "12/29",
                cvv = "888",
                idempotencyKey = idemKey
            })
        };
        req1.Headers.Authorization = new AuthenticationHeaderValue("Bearer", jwt);
        var res1 = await gatewayClient.SendAsync(req1);
        res1.EnsureSuccessStatusCode();

        var doc1 = JsonDocument.Parse(await res1.Content.ReadAsStringAsync()).RootElement.GetProperty("data");
        var txCode = doc1.GetProperty("transactionCode").GetString()!;
        // R-01 / FIX-01: trackingToken property is completely removed from Donation HTTP DTOs
        Assert.False(doc1.TryGetProperty("trackingToken", out _));

        // Gửi lại cùng IdempotencyKey & cùng payload -> replay 200 OK, không tạo giao dịch mới, không có trackingToken
        using var req2 = new HttpRequestMessage(HttpMethod.Post, "/api/donations")
        {
            Content = JsonContent.Create(new
            {
                causeId = cause.Id,
                donorName = "Tran Thi Donor",
                donorEmail,
                donorPhone = "0987654321",
                amount = 150m,
                notes = "Confidential note should not leak",
                cardHolderName = "TRAN THI DONOR",
                cardNumber = "4242 4242 4242 4242",
                expiryDate = "12/29",
                cvv = "888",
                idempotencyKey = idemKey
            })
        };
        req2.Headers.Authorization = new AuthenticationHeaderValue("Bearer", jwt);
        var res2 = await gatewayClient.SendAsync(req2);
        res2.EnsureSuccessStatusCode();
        var doc2 = JsonDocument.Parse(await res2.Content.ReadAsStringAsync()).RootElement.GetProperty("data");
        Assert.Equal(txCode, doc2.GetProperty("transactionCode").GetString());
        Assert.False(doc2.TryGetProperty("trackingToken", out _));

        // Gửi cùng IdempotencyKey nhưng khác payload (amount = 200m hoặc donorPhone/notes khác) -> 409 Conflict
        using var reqConflict = new HttpRequestMessage(HttpMethod.Post, "/api/donations")
        {
            Content = JsonContent.Create(new
            {
                causeId = cause.Id,
                donorName = "Tran Thi Donor",
                donorEmail,
                donorPhone = "0987654321",
                amount = 200m,
                notes = "Confidential note should not leak",
                cardHolderName = "TRAN THI DONOR",
                cardNumber = "4242 4242 4242 4242",
                expiryDate = "12/29",
                cvv = "888",
                idempotencyKey = idemKey
            })
        };
        reqConflict.Headers.Authorization = new AuthenticationHeaderValue("Bearer", jwt);
        var resConflict = await gatewayClient.SendAsync(reqConflict);
        Assert.Equal(HttpStatusCode.Conflict, resConflict.StatusCode);

        // FIX-02: Đổi notes/donorPhone cùng IdempotencyKey -> 409 Conflict
        using var reqNotesConflict = new HttpRequestMessage(HttpMethod.Post, "/api/donations")
        {
            Content = JsonContent.Create(new
            {
                causeId = cause.Id,
                donorName = "Tran Thi Donor",
                donorEmail,
                donorPhone = "0999888777",
                amount = 150m,
                notes = "Different note triggers v2 conflict",
                cardHolderName = "TRAN THI DONOR",
                cardNumber = "4242 4242 4242 4242",
                expiryDate = "12/29",
                cvv = "888",
                idempotencyKey = idemKey
            })
        };
        reqNotesConflict.Headers.Authorization = new AuthenticationHeaderValue("Bearer", jwt);
        var resNotesConflict = await gatewayClient.SendAsync(reqNotesConflict);
        Assert.Equal(HttpStatusCode.Conflict, resNotesConflict.StatusCode);

        var savedRows = await db.Donations.AsNoTracking()
            .Where(d => d.TransactionCode == txCode)
            .ToListAsync();
        Assert.Single(savedRows);
        Assert.Equal("4242", savedRows[0].CardLastFour);
        Assert.NotNull(savedRows[0].TrackingTokenHash);
        Assert.False(string.IsNullOrWhiteSpace(savedRows[0].IdempotencyScope));
        Assert.False(string.IsNullOrWhiteSpace(savedRows[0].RequestFingerprint));

        // 3. Donation Tracking ẩn danh: thiếu token hoặc sai token bị từ chối
        var noTokenTrack = await gatewayClient.GetAsync($"/api/donations/track/{txCode}");
        Assert.False(noTokenTrack.IsSuccessStatusCode);

        var badTokenTrack = await gatewayClient.GetAsync($"/api/donations/track/{txCode}?token=wrong-token-value");
        Assert.False(badTokenTrack.IsSuccessStatusCode);

        // 4. Mailpit nhận được email cảm ơn quyên góp chứa link tracking hợp lệ
        var mailEnvelope = await fixture.WaitForMailpitMessagesAsync(
            m => m.To.Any(t => string.Equals(t.Address, donorEmail, StringComparison.OrdinalIgnoreCase)),
            TimeSpan.FromSeconds(25));
        var mailMsg = mailEnvelope.Messages.First(
            m => m.To.Any(t => string.Equals(t.Address, donorEmail, StringComparison.OrdinalIgnoreCase)));
        var mailDetail = await fixture.GetMailpitMessageDetailAsync(mailMsg.ID);
        Assert.NotNull(mailDetail);
        Assert.Contains(txCode, mailDetail!.HTML);
        Assert.Contains("/donations/track?", mailDetail.HTML);

        var trackMatch = Regex.Match(mailDetail.HTML, @"token=([^&""'\s<]+)");
        Assert.True(trackMatch.Success, "Mailpit thank-you email must include tracking token link.");
        var trackingToken = Uri.UnescapeDataString(trackMatch.Groups[1].Value);
        Assert.Equal(SHA256.HashData(System.Text.Encoding.UTF8.GetBytes(trackingToken)), savedRows[0].TrackingTokenHash);

        // 5. Đúng token lấy từ Mailpit trả về PublicDonationTrackResponse không có PII
        var validTrack = await gatewayClient.GetAsync($"/api/donations/track/{txCode}?token={Uri.EscapeDataString(trackingToken)}");
        validTrack.EnsureSuccessStatusCode();
        var trackRaw = await validTrack.Content.ReadAsStringAsync();

        Assert.DoesNotContain(donorEmail, trackRaw);
        Assert.DoesNotContain("0987654321", trackRaw);
        Assert.DoesNotContain("Tran Thi Donor", trackRaw);
        Assert.DoesNotContain("Confidential note", trackRaw);
        Assert.DoesNotContain("cardLastFour", trackRaw, StringComparison.OrdinalIgnoreCase);

        // 6. FIX-01: Xoay vòng Tracking Token qua HTTP -> HTTP response không lộ token mới; link mới chỉ gửi qua Mailpit
        await fixture.ClearMailpitAsync();
        using var rotateReq = new HttpRequestMessage(HttpMethod.Post, $"/api/donations/track/{txCode}/rotate-token");
        rotateReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", jwt);
        var rotateRes = await gatewayClient.SendAsync(rotateReq);
        rotateRes.EnsureSuccessStatusCode();

        var rotateRaw = await rotateRes.Content.ReadAsStringAsync();
        Assert.DoesNotContain("trackingToken", rotateRaw, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain("token=", rotateRaw, StringComparison.OrdinalIgnoreCase);
        var rotateData = JsonDocument.Parse(rotateRaw).RootElement.GetProperty("data");
        Assert.True(rotateData.GetProperty("requestAccepted").GetBoolean());
        Assert.True(rotateData.GetProperty("trackingLinkRequested").GetBoolean());

        var rotatedMailEnvelope = await fixture.WaitForMailpitMessagesAsync(
            m => m.To.Any(t => string.Equals(t.Address, donorEmail, StringComparison.OrdinalIgnoreCase)),
            TimeSpan.FromSeconds(25));
        var rotatedMailMsg = rotatedMailEnvelope.Messages.First(
            m => m.To.Any(t => string.Equals(t.Address, donorEmail, StringComparison.OrdinalIgnoreCase)));
        var rotatedMailDetail = await fixture.GetMailpitMessageDetailAsync(rotatedMailMsg.ID);
        Assert.NotNull(rotatedMailDetail);

        var rotatedMatch = Regex.Match(rotatedMailDetail!.HTML, @"token=([^&""'\s<]+)");
        Assert.True(rotatedMatch.Success, "Mailpit rotated tracking email must include the new token link.");
        var newTrackingToken = Uri.UnescapeDataString(rotatedMatch.Groups[1].Value);
        Assert.NotEqual(trackingToken, newTrackingToken);
        Assert.DoesNotContain(newTrackingToken, rotateRaw);

        // Token cũ bị vô hiệu hóa ngay lập tức (404), token mới hoạt động bình thường (200)
        var oldTokenPostRotate = await gatewayClient.GetAsync($"/api/donations/track/{txCode}?token={Uri.EscapeDataString(trackingToken)}");
        Assert.Equal(HttpStatusCode.NotFound, oldTokenPostRotate.StatusCode);

        var newTokenPostRotate = await gatewayClient.GetAsync($"/api/donations/track/{txCode}?token={Uri.EscapeDataString(newTrackingToken)}");
        newTokenPostRotate.EnsureSuccessStatusCode();
    }
}
