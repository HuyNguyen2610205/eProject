using System.Security.Claims;
using Donation.Api.Controllers;
using Donation.Api.DTOs.Requests;
using Donation.Api.DTOs.Responses;
using Donation.Api.Services.Interfaces;
using GiveAid.Shared;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Moq;

namespace GiveAid.Tests.Batch17;

public class DonationTests
{
    private readonly Guid _id = Guid.NewGuid();
    private readonly Mock<IDonationService> _service = new(MockBehavior.Strict);
    private readonly DonationsController _controller;

    public DonationTests()
    {
        _controller = new DonationsController(_service.Object)
        {
            ControllerContext = new ControllerContext { HttpContext = new DefaultHttpContext() }
        };
        _controller.HttpContext.User = new ClaimsPrincipal(new ClaimsIdentity([new Claim("sub", _id.ToString())], "test"));
    }

    [Fact]
    public async Task B17_043_DonationWithoutAccountStopsBeforePayment()
    {
        _controller.HttpContext.User = new ClaimsPrincipal(new ClaimsIdentity());
        Assert.IsType<UnauthorizedObjectResult>(await _controller.Donate(new DonateRequest { Amount = 25 }));
        _service.VerifyNoOtherCalls();
    }

    [Fact]
    public async Task B17_044_SubjectFallbackBindsHeaderKeyToAccountAndPreservesCents()
    {
        _controller.Request.Headers["Idempotency-Key"] = "client-17";
        var request = new DonateRequest { Amount = 12.50m, IdempotencyKey = " " };
        _service.Setup(s => s.ProcessDonationAsync(It.Is<DonateRequest>(r =>
            r.IdempotencyKey == "client-17" && r.Amount == 12.50m), _id, $"user:{_id:D}"))
            .ReturnsAsync(ApiResponse<DonationReceiptResponse>.Ok(new DonationReceiptResponse()));
        Assert.IsType<OkObjectResult>(await _controller.Donate(request));
        Assert.Single(_service.Invocations);
    }

    [Fact]
    public async Task B17_045_OverlongHeaderKeyStopsBeforeDonationProcessing()
    {
        _controller.Request.Headers["Idempotency-Key"] = new string('x', DonateRequest.MaxIdempotencyKeyLength + 1);
        var error = Assert.IsType<BadRequestObjectResult>(await _controller.Donate(new DonateRequest()));
        Assert.Equal(DonateRequest.IdempotencyKeyLengthError, Assert.IsType<ApiResponse<DonationReceiptResponse>>(error.Value).Message);
        _service.VerifyNoOtherCalls();
    }

    [Fact]
    public async Task B17_046_DeclinedSimulationReturns402WithoutRetryingOrReplacingBodyKey()
    {
        _controller.Request.Headers["Idempotency-Key"] = "other";
        var request = new DonateRequest { IdempotencyKey = "original", SimulateFailure = true };
        _service.Setup(s => s.ProcessDonationAsync(request, _id, $"user:{_id:D}"))
            .ReturnsAsync(ApiResponse<DonationReceiptResponse>.Fail("declined", ["PAYMENT_SIMULATION_FAILED"]));
        var result = Assert.IsType<ObjectResult>(await _controller.Donate(request));
        Assert.Equal(402, result.StatusCode);
        Assert.Equal("original", request.IdempotencyKey);
        Assert.Single(_service.Invocations);
    }

    [Fact]
    public async Task B17_047_ValidationFailureWithoutErrorCodesRemainsBadRequest()
    {
        var request = new DonateRequest();
        _service.Setup(s => s.ProcessDonationAsync(request, _id, $"user:{_id:D}"))
            .ReturnsAsync(new ApiResponse<DonationReceiptResponse> { Success = false, Message = "paused" });
        var result = Assert.IsType<BadRequestObjectResult>(await _controller.Donate(request));
        Assert.Equal("paused", Assert.IsType<ApiResponse<DonationReceiptResponse>>(result.Value).Message);
    }

    [Fact]
    public async Task B17_048_MissingIdentityCannotRotateTrackingLink()
    {
        _controller.HttpContext.User = new ClaimsPrincipal(new ClaimsIdentity());
        Assert.IsType<UnauthorizedObjectResult>(await _controller.RotateTrackingToken("TX17"));
        _service.VerifyNoOtherCalls();
    }

    [Fact]
    public async Task B17_049_TrackingDeliveryOutagePreservesRecoveryMessage()
    {
        const string message = "Không thể cấp lại liên kết tra cứu lúc này. Liên kết hiện tại vẫn được giữ nguyên.";
        _service.Setup(s => s.RotateTrackingTokenAsync("TX17", _id, false))
            .ReturnsAsync(ApiResponse<TrackingTokenRotateResponse>.Fail(message));
        var result = Assert.IsType<ObjectResult>(await _controller.RotateTrackingToken("TX17"));
        Assert.Equal(500, result.StatusCode);
        Assert.Equal(message, Assert.IsType<ApiResponse<TrackingTokenRotateResponse>>(result.Value).Message);
    }

    [Fact]
    public async Task B17_050_AuthenticatedAdminTrackingForwardsRoleAndSubjectWithoutPublicToken()
    {
        ((ClaimsIdentity)_controller.User.Identity!).AddClaim(new Claim(ClaimTypes.Role, "Admin"));
        _service.Setup(s => s.TrackDonationAsync("TX17", null, _id, true))
            .ReturnsAsync(ApiResponse<PublicDonationTrackResponse>.Fail("not found"));
        Assert.IsType<NotFoundObjectResult>(await _controller.TrackDonation("TX17"));
        _service.Verify(s => s.TrackDonationAsync("TX17", null, _id, true), Times.Once);
    }
}
