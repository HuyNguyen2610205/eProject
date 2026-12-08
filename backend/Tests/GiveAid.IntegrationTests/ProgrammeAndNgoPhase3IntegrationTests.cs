using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using GiveAid.IntegrationTests.Fixtures;
using Identity.Api.Data.Entities;
using Identity.Api.Services.Interfaces;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.DependencyInjection;

namespace GiveAid.IntegrationTests;

[Collection("GiveAidIntegration")]
public class ProgrammeAndNgoPhase3IntegrationTests(GiveAidPlatformFixture fixture)
{
    private async Task<(string Token, string Email, Guid UserId)> CreateUserAndLoginAsync(
        HttpClient gatewayClient,
        string role,
        bool emailConfirmed = true)
    {
        var email = $"p3-{role.ToLowerInvariant()}-{Guid.NewGuid():N}@example.com";
        const string password = "StrongPass#2026";
        var userId = Guid.NewGuid();

        ApplicationUser createdUser;
        await using (var scope = fixture.IdentityFactory.Services.CreateAsyncScope())
        {
            var userManager = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
            createdUser = new ApplicationUser
            {
                Id = userId,
                UserName = email,
                Email = email,
                FullName = $"Phase3 {role}",
                EmailConfirmed = emailConfirmed,
                IsActive = true
            };
            Assert.True((await userManager.CreateAsync(createdUser, password)).Succeeded);
            Assert.True((await userManager.AddToRoleAsync(createdUser, role)).Succeeded);

            if (!emailConfirmed)
            {
                var tokenService = scope.ServiceProvider.GetRequiredService<ITokenService>();
                var (jwt, _, _) = await tokenService.GenerateAccessTokenAsync(createdUser, [role]);
                return (jwt, email, userId);
            }
        }

        var loginRes = await gatewayClient.PostAsJsonAsync("/api/auth/login", new { email, password });
        loginRes.EnsureSuccessStatusCode();
        var token = JsonDocument.Parse(await loginRes.Content.ReadAsStringAsync())
            .RootElement.GetProperty("data").GetProperty("accessToken").GetString()!;
        return (token, email, userId);
    }

    [Fact]
    public async Task SponsorDirectory_FullListRequiresAdmin()
    {
        const string url = "/api/content/partners?includeInactive=true";
        using var guest = fixture.CreateGatewayClient();
        Assert.Equal(HttpStatusCode.Unauthorized, (await guest.GetAsync(url)).StatusCode);
        foreach (var (role, status) in new[] { ("User", HttpStatusCode.Forbidden), ("Admin", HttpStatusCode.OK) })
        {
            using var client = fixture.CreateGatewayClient();
            var (token, _, _) = await CreateUserAndLoginAsync(client, role);
            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
            Assert.Equal(status, (await client.GetAsync(url)).StatusCode);
        }
    }

    [Fact]
    public async Task NgoVisibility_IncludeInactiveAndDetailAndCauseValidation_EnforcedEndToEnd()
    {
        var client = fixture.CreateGatewayClient();
        var (adminJwt, _, _) = await CreateUserAndLoginAsync(client, "Admin");
        var (userJwt, _, _) = await CreateUserAndLoginAsync(client, "User");

        // 1. Invalid CauseIds rejected
        using var badNgoReq = new HttpRequestMessage(HttpMethod.Post, "/api/content/ngos")
        {
            Content = JsonContent.Create(new
            {
                name = $"Bad Cause NGO {Guid.NewGuid():N}",
                isActive = false,
                causeIds = new[] { 999999 }
            })
        };
        badNgoReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", adminJwt);
        var badNgoRes = await client.SendAsync(badNgoReq);
        Assert.Equal(HttpStatusCode.BadRequest, badNgoRes.StatusCode);

        // 2. Create inactive NGO
        var ngoName = $"Hidden Phase3 NGO {Guid.NewGuid():N}";
        using var createNgoReq = new HttpRequestMessage(HttpMethod.Post, "/api/content/ngos")
        {
            Content = JsonContent.Create(new
            {
                name = ngoName,
                description = "Inactive by default",
                isActive = false,
                displayOrder = 10
            })
        };
        createNgoReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", adminJwt);
        var createNgoRes = await client.SendAsync(createNgoReq);
        Assert.Equal(HttpStatusCode.Created, createNgoRes.StatusCode);
        var ngoId = JsonDocument.Parse(await createNgoRes.Content.ReadAsStringAsync())
            .RootElement.GetProperty("data").GetProperty("id").GetInt32();

        // 3. Public list & detail hide inactive NGO
        var pubListJson = JsonDocument.Parse(await (await client.GetAsync("/api/content/ngos")).Content.ReadAsStringAsync());
        Assert.DoesNotContain(pubListJson.RootElement.GetProperty("data").EnumerateArray(),
            n => n.GetProperty("id").GetInt32() == ngoId);
        Assert.Equal(HttpStatusCode.NotFound, (await client.GetAsync($"/api/content/ngos/{ngoId}")).StatusCode);

        // 4. includeInactive=true blocked for Anonymous (401) and non-Admin (403)
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync("/api/content/ngos?includeInactive=true")).StatusCode);
        using var nonAdminInc = new HttpRequestMessage(HttpMethod.Get, "/api/content/ngos?includeInactive=true");
        nonAdminInc.Headers.Authorization = new AuthenticationHeaderValue("Bearer", userJwt);
        Assert.Equal(HttpStatusCode.Forbidden, (await client.SendAsync(nonAdminInc)).StatusCode);

        // 5. Admin sees inactive NGO in list and admin detail endpoint
        using var adminInc = new HttpRequestMessage(HttpMethod.Get, "/api/content/ngos?includeInactive=true");
        adminInc.Headers.Authorization = new AuthenticationHeaderValue("Bearer", adminJwt);
        var adminIncRes = await client.SendAsync(adminInc);
        Assert.Equal(HttpStatusCode.OK, adminIncRes.StatusCode);
        var adminIncJson = JsonDocument.Parse(await adminIncRes.Content.ReadAsStringAsync());
        Assert.Contains(adminIncJson.RootElement.GetProperty("data").EnumerateArray(),
            n => n.GetProperty("id").GetInt32() == ngoId);

        using var adminDetail = new HttpRequestMessage(HttpMethod.Get, $"/api/content/ngos/admin/{ngoId}");
        adminDetail.Headers.Authorization = new AuthenticationHeaderValue("Bearer", adminJwt);
        Assert.Equal(HttpStatusCode.OK, (await client.SendAsync(adminDetail)).StatusCode);
    }

    [Fact]
    public async Task ProgrammeRegistration_And_VolunteerApproval_EndToEndWithEmailAndArchive()
    {
        await fixture.ClearMailpitAsync();

        var client = fixture.CreateGatewayClient();
        var (adminJwt, _, _) = await CreateUserAndLoginAsync(client, "Admin");
        var (user1Jwt, user1Email, _) = await CreateUserAndLoginAsync(client, "User", emailConfirmed: true);
        var (user2Jwt, user2Email, _) = await CreateUserAndLoginAsync(client, "User", emailConfirmed: true);
        var (unverifiedJwt, _, _) = await CreateUserAndLoginAsync(client, "User", emailConfirmed: false);

        // 1. Admin creates Active NGO + Ongoing Programme
        using var ngoReq = new HttpRequestMessage(HttpMethod.Post, "/api/content/ngos")
        {
            Content = JsonContent.Create(new { name = $"Active NGO {Guid.NewGuid():N}", isActive = true })
        };
        ngoReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", adminJwt);
        var ngoRes = await client.SendAsync(ngoReq);
        ngoRes.EnsureSuccessStatusCode();
        var ngoId = JsonDocument.Parse(await ngoRes.Content.ReadAsStringAsync())
            .RootElement.GetProperty("data").GetProperty("id").GetInt32();

        var progTitle = $"Phase3 Volunteer Drive {Guid.NewGuid():N}";
        using var progReq = new HttpRequestMessage(HttpMethod.Post, "/api/content/programmes")
        {
            Content = JsonContent.Create(new
            {
                ngoId,
                title = progTitle,
                description = "Community volunteer initiative",
                startDate = DateOnly.FromDateTime(DateTime.UtcNow.AddDays(-1)).ToString("yyyy-MM-dd"),
                endDate = DateOnly.FromDateTime(DateTime.UtcNow.AddDays(14)).ToString("yyyy-MM-dd"),
                status = "Ongoing",
                isFeatured = false
            })
        };
        progReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", adminJwt);
        var progRes = await client.SendAsync(progReq);
        Assert.Equal(HttpStatusCode.Created, progRes.StatusCode);
        var programmeId = JsonDocument.Parse(await progRes.Content.ReadAsStringAsync())
            .RootElement.GetProperty("data").GetProperty("id").GetInt32();

        // 2. Anonymous -> 401; Unverified email -> 403
        var anonReg = await client.PostAsJsonAsync($"/api/content/programmes/{programmeId}/register", new
        {
            fullName = "Anon",
            email = "anon@example.com"
        });
        Assert.Equal(HttpStatusCode.Unauthorized, anonReg.StatusCode);

        using var unverifiedReq = new HttpRequestMessage(HttpMethod.Post, $"/api/content/programmes/{programmeId}/register")
        {
            Content = JsonContent.Create(new { fullName = "Unverified", email = "unverified@example.com" })
        };
        unverifiedReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", unverifiedJwt);
        Assert.Equal(HttpStatusCode.Forbidden, (await client.SendAsync(unverifiedReq)).StatusCode);

        // 3. Verified user 1 registers (attempting to spoof email -> ignored, JWT Claim email stored; status = Pending)
        using var reg1Req = new HttpRequestMessage(HttpMethod.Post, $"/api/content/programmes/{programmeId}/register")
        {
            Content = JsonContent.Create(new
            {
                fullName = "Volunteer One",
                email = "spoofed@evil.com",
                phone = "0901112222",
                motivation = "Want to help"
            })
        };
        reg1Req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", user1Jwt);
        var reg1Res = await client.SendAsync(reg1Req);
        reg1Res.EnsureSuccessStatusCode();
        var reg1Data = JsonDocument.Parse(await reg1Res.Content.ReadAsStringAsync()).RootElement.GetProperty("data");
        var reg1Id = reg1Data.GetProperty("id").GetInt32();
        Assert.Equal("Pending", reg1Data.GetProperty("status").GetString());
        Assert.Equal(user1Email, reg1Data.GetProperty("email").GetString());

        // 4. Duplicate registration by same user blocked
        using var dupReq = new HttpRequestMessage(HttpMethod.Post, $"/api/content/programmes/{programmeId}/register")
        {
            Content = JsonContent.Create(new { fullName = "Volunteer One Again" })
        };
        dupReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", user1Jwt);
        Assert.Equal(HttpStatusCode.BadRequest, (await client.SendAsync(dupReq)).StatusCode);

        // 5. Verified user 2 registers
        using var reg2Req = new HttpRequestMessage(HttpMethod.Post, $"/api/content/programmes/{programmeId}/register")
        {
            Content = JsonContent.Create(new { fullName = "Volunteer Two", motivation = "Ready to join" })
        };
        reg2Req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", user2Jwt);
        var reg2Res = await client.SendAsync(reg2Req);
        reg2Res.EnsureSuccessStatusCode();
        var reg2Id = JsonDocument.Parse(await reg2Res.Content.ReadAsStringAsync())
            .RootElement.GetProperty("data").GetProperty("id").GetInt32();

        // 6. Non-admin cannot approve/reject (403)
        using var userApproveReq = new HttpRequestMessage(HttpMethod.Put, $"/api/content/programmes/registrations/{reg1Id}/approve");
        userApproveReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", user1Jwt);
        Assert.Equal(HttpStatusCode.Forbidden, (await client.SendAsync(userApproveReq)).StatusCode);

        // 7. Admin approves user 1 & rejects user 2 with reason -> sends emails to Mailpit
        using var approveReq = new HttpRequestMessage(HttpMethod.Put, $"/api/content/programmes/registrations/{reg1Id}/approve");
        approveReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", adminJwt);
        var approveRes = await client.SendAsync(approveReq);
        approveRes.EnsureSuccessStatusCode();
        var approvedData = JsonDocument.Parse(await approveRes.Content.ReadAsStringAsync()).RootElement.GetProperty("data");
        Assert.Equal("Approved", approvedData.GetProperty("status").GetString());
        Assert.NotEqual(JsonValueKind.Null, approvedData.GetProperty("reviewedBy").ValueKind);

        using var rejectReq = new HttpRequestMessage(HttpMethod.Put, $"/api/content/programmes/registrations/{reg2Id}/reject")
        {
            Content = JsonContent.Create(new { rejectionReason = "Full capacity" })
        };
        rejectReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", adminJwt);
        var rejectRes = await client.SendAsync(rejectReq);
        rejectRes.EnsureSuccessStatusCode();
        var rejectedData = JsonDocument.Parse(await rejectRes.Content.ReadAsStringAsync()).RootElement.GetProperty("data");
        Assert.Equal("Rejected", rejectedData.GetProperty("status").GetString());
        Assert.Equal("Full capacity", rejectedData.GetProperty("rejectionReason").GetString());

        // Verify Mailpit received both review emails
        var mail1 = await fixture.WaitForMailpitMessagesAsync(
            m => m.To.Any(t => string.Equals(t.Address, user1Email, StringComparison.OrdinalIgnoreCase)),
            TimeSpan.FromSeconds(30));
        Assert.Contains(mail1.Messages, m => m.To.Any(t => string.Equals(t.Address, user1Email, StringComparison.OrdinalIgnoreCase)));

        var mail2 = await fixture.WaitForMailpitMessagesAsync(
            m => m.To.Any(t => string.Equals(t.Address, user2Email, StringComparison.OrdinalIgnoreCase)),
            TimeSpan.FromSeconds(30));
        Assert.Contains(mail2.Messages, m => m.To.Any(t => string.Equals(t.Address, user2Email, StringComparison.OrdinalIgnoreCase)));

        // 8. User 2 checks my-registrations -> sees Rejected + rejectionReason
        using var myRegsReq = new HttpRequestMessage(HttpMethod.Get, "/api/content/programmes/my-registrations");
        myRegsReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", user2Jwt);
        var myRegsRes = await client.SendAsync(myRegsReq);
        myRegsRes.EnsureSuccessStatusCode();
        var myRegsJson = JsonDocument.Parse(await myRegsRes.Content.ReadAsStringAsync());
        var myReg = myRegsJson.RootElement.GetProperty("data").EnumerateArray()
            .First(r => r.GetProperty("id").GetInt32() == reg2Id);
        Assert.Equal("Rejected", myReg.GetProperty("status").GetString());
        Assert.Equal("Full capacity", myReg.GetProperty("rejectionReason").GetString());

        // 9. Delete programme with existing registrations -> archives instead of deleting
        using var delReq = new HttpRequestMessage(HttpMethod.Delete, $"/api/content/programmes/{programmeId}");
        delReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", adminJwt);
        var delRes = await client.SendAsync(delReq);
        delRes.EnsureSuccessStatusCode();

        // Hidden from public, but still present in admin includeInactive=true with Status = Archived
        Assert.Equal(HttpStatusCode.NotFound, (await client.GetAsync($"/api/content/programmes/{programmeId}")).StatusCode);
        using var adminProgsReq = new HttpRequestMessage(HttpMethod.Get, "/api/content/programmes?includeInactive=true");
        adminProgsReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", adminJwt);
        var adminProgsJson = JsonDocument.Parse(await (await client.SendAsync(adminProgsReq)).Content.ReadAsStringAsync());
        var archivedProg = adminProgsJson.RootElement.GetProperty("data").EnumerateArray()
            .First(p => p.GetProperty("id").GetInt32() == programmeId);
        Assert.Equal("Archived", archivedProg.GetProperty("status").GetString());
    }
}
