using Content.Api.Data;
using Content.Api.DTOs;
using Content.Api.Services.Implementations;
using Content.Api.Services.Interfaces;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Moq;

namespace GiveAid.Tests;

public class QueryPhase4Tests
{
    private static ContentDbContext CreateInMemoryDb()
    {
        var options = new DbContextOptionsBuilder<ContentDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        return new ContentDbContext(options);
    }

    [Fact]
    public async Task SubmitQuery_SetsOpen_NullResolvedAt_AndInitialHistory()
    {
        await using var db = CreateInMemoryDb();
        var service = new QueryService(db, Mock.Of<INotificationClient>(), NullLogger<QueryService>.Instance);

        var res = await service.SubmitQueryAsync(new CreateQueryRequest
        {
            FullName = "Nguyen Van A",
            Email = "A@Example.com",
            Subject = "Need help",
            Message = "How to donate?"
        }, Guid.NewGuid());

        Assert.True(res.Success);
        Assert.Equal("Open", res.Data!.Status);
        Assert.Null(res.Data.ResolvedAt);
        Assert.Single(res.Data.StatusHistories);
        Assert.Equal("Open", res.Data.StatusHistories[0].ToStatus);
    }

    [Fact]
    public async Task ReplyToQuery_ClearsResolvedAt_WhenMarkAsResolvedIsFalse()
    {
        await using var db = CreateInMemoryDb();
        var notificationMock = new Mock<INotificationClient>();
        var service = new QueryService(db, notificationMock.Object, NullLogger<QueryService>.Instance);
        var adminId = Guid.NewGuid();

        var created = await service.SubmitQueryAsync(new CreateQueryRequest
        {
            FullName = "Donor",
            Email = "donor@example.com",
            Subject = "Receipt",
            Message = "Where is my receipt?"
        });
        var queryId = created.Data!.Id;

        var resolved = await service.ReplyToQueryAsync(queryId, new ReplyQueryRequest
        {
            ReplyMessage = "Sent to your email.",
            MarkAsResolved = true
        }, adminId);
        Assert.True(resolved.Success);
        Assert.Equal("Resolved", resolved.Data!.Status);
        Assert.NotNull(resolved.Data.ResolvedAt);

        // Reply again with MarkAsResolved = false -> must transition to InProgress and clear ResolvedAt
        var followUp = await service.ReplyToQueryAsync(queryId, new ReplyQueryRequest
        {
            ReplyMessage = "Following up with updated copy.",
            MarkAsResolved = false
        }, adminId);
        Assert.True(followUp.Success);
        Assert.Equal("InProgress", followUp.Data!.Status);
        Assert.Null(followUp.Data.ResolvedAt);

        notificationMock.Verify(n => n.SendQueryReplyEmailAsync(
            "donor@example.com", "Donor", "Receipt", It.IsAny<string>()), Times.Exactly(2));
    }

    [Fact]
    public async Task ReopenQuery_FromResolved_ClearsResolvedAt_AndRecordsHistory()
    {
        await using var db = CreateInMemoryDb();
        var service = new QueryService(db, Mock.Of<INotificationClient>(), NullLogger<QueryService>.Instance);
        var adminId = Guid.NewGuid();

        var created = await service.SubmitQueryAsync(new CreateQueryRequest
        {
            FullName = "Volunteer",
            Email = "vol@example.com",
            Subject = "Event",
            Message = "Schedule?"
        });
        var queryId = created.Data!.Id;

        // Cannot reopen when Open
        var badReopen = await service.ReopenQueryAsync(queryId, adminId, "Not resolved yet");
        Assert.False(badReopen.Success);

        await service.ReplyToQueryAsync(queryId, new ReplyQueryRequest
        {
            ReplyMessage = "Answered.",
            MarkAsResolved = true
        }, adminId);

        var reopened = await service.ReopenQueryAsync(queryId, adminId, "User asked follow-up");
        Assert.True(reopened.Success);
        Assert.Equal("InProgress", reopened.Data!.Status);
        Assert.Null(reopened.Data.ResolvedAt);
        Assert.Contains(reopened.Data.StatusHistories,
            h => h.FromStatus == "Resolved" && h.ToStatus == "InProgress" && h.Reason == "User asked follow-up");
    }

    [Fact]
    public async Task GetAllQueries_ValidatesStatusFilterAndClampsPaging()
    {
        await using var db = CreateInMemoryDb();
        var service = new QueryService(db, Mock.Of<INotificationClient>(), NullLogger<QueryService>.Instance);

        await service.SubmitQueryAsync(new CreateQueryRequest
        {
            FullName = "User 1",
            Email = "u1@example.com",
            Subject = "S1",
            Message = "M1"
        });

        var invalidFilter = await service.GetAllQueriesAsync(status: "UnknownStatus");
        Assert.False(invalidFilter.Success);

        var validFilter = await service.GetAllQueriesAsync(status: "open", page: 0, pageSize: 500);
        Assert.True(validFilter.Success);
        Assert.Single(validFilter.Data!);
    }
}
