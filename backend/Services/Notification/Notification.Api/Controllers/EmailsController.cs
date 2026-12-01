using Microsoft.AspNetCore.Mvc;
using Notification.Api.DTOs.Requests;
using Notification.Api.Services.Interfaces;

namespace Notification.Api.Controllers;

[ApiController]
[Route("api/notifications/[controller]")]
public class EmailsController : ControllerBase
{
    private readonly IEmailSender _emailSender;
    private readonly ILogger<EmailsController> _logger;

    public EmailsController(
        IEmailSender emailSender,
        ILogger<EmailsController> logger,
        INotificationDeduplicationStore? deduplicationStore = null)
    {
        _emailSender = emailSender;
        _logger = logger;
        _deduplicationStore = deduplicationStore;
    }

    private readonly INotificationDeduplicationStore? _deduplicationStore;

    /// <summary>
    /// Cho phép Ops/Admin nội bộ (có X-Internal-Secret) mở khóa bản ghi DeadLettered có kiểm soát trước khi redrive queue *_error (F-03).
    /// </summary>
    [HttpPost("deduplication/{consumerName}/{messageId:guid}/allow-redrive")]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> AllowRedrive(string consumerName, Guid messageId, CancellationToken cancellationToken)
    {
        if (_deduplicationStore == null)
        {
            return StatusCode(StatusCodes.Status503ServiceUnavailable,
                ApiResponse<bool>.Fail("Deduplication store chưa được cấu hình."));
        }

        var updated = await _deduplicationStore.RequeueDeadLetteredAsync(
            messageId,
            consumerName,
            cancellationToken: cancellationToken);

        if (!updated)
        {
            return NotFound(ApiResponse<bool>.Fail("Không tìm thấy bản ghi DeadLettered phù hợp để chuẩn bị redrive."));
        }

        _logger.LogInformation(
            "Ops Redrive Prepare: Đã chuyển bản ghi DeadLettered sang Failed (AttemptCount=0) cho MessageId={MessageId}, Consumer={Consumer}.",
            messageId,
            consumerName);
        return Ok(ApiResponse<bool>.Ok(true, "Đã mở khóa bản ghi để tiếp nhận redrive từ queue *_error."));
    }

    [HttpPost("send")]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> SendEmail([FromBody] EmailSendRequest request, CancellationToken cancellationToken)
    {
        _logger.LogInformation("Nhận yêu cầu gửi email với tiêu đề: {Subject}", request.Subject);
        var success = await _emailSender.SendEmailAsync(request, cancellationToken);

        if (!success)
        {
            return BadRequest(ApiResponse<bool>.Fail("Gửi email thất bại. Vui lòng kiểm tra lại cấu hình SMTP hoặc thông tin người nhận."));
        }

        return Ok(ApiResponse<bool>.Ok(true, "Email đã được gửi thành công."));
    }

    [HttpPost("send-verification")]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> SendVerificationEmail([FromBody] SendVerificationEmailRequest request, CancellationToken cancellationToken)
    {
        _logger.LogInformation("Nhận yêu cầu gửi email xác thực cho UserId {UserId}.", request.UserId);
        var success = await _emailSender.SendVerificationEmailAsync(request, cancellationToken);

        if (!success)
        {
            return BadRequest(ApiResponse<bool>.Fail("Gửi email xác thực thất bại. Vui lòng kiểm tra lại cấu hình SMTP."));
        }

        return Ok(ApiResponse<bool>.Ok(true, "Email xác thực đã được gửi thành công."));
    }

    [HttpPost("send-password-reset")]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<bool>), StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> SendPasswordResetEmail([FromBody] SendPasswordResetEmailRequest request, CancellationToken cancellationToken)
    {
        _logger.LogInformation("Nhận yêu cầu gửi email đặt lại mật khẩu.");
        var success = await _emailSender.SendPasswordResetEmailAsync(request, cancellationToken);

        if (!success)
        {
            return BadRequest(ApiResponse<bool>.Fail("Gửi email đặt lại mật khẩu thất bại. Vui lòng kiểm tra lại cấu hình SMTP."));
        }

        return Ok(ApiResponse<bool>.Ok(true, "Email đặt lại mật khẩu đã được gửi thành công."));
    }
}
