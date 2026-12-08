using System.Net;
using GiveAid.Shared;
using GiveAid.Shared.Events;
using GiveAid.Shared.Security;
using MassTransit;
using Microsoft.Extensions.Options;
using Notification.Api.DTOs.Requests;
using Notification.Api.Services.Interfaces;

namespace Notification.Api.Consumers;

public class QueryRepliedConsumer(
    IEmailSender emailSender,
    IOutboxPayloadProtector payloadProtector,
    ILogger<QueryRepliedConsumer> logger,
    INotificationDeduplicationStore deduplicationStore) : IConsumer<QueryRepliedEvent>
{
    public async Task Consume(ConsumeContext<QueryRepliedEvent> context)
    {
        var msg = context.Message;
        await ConsumerIdempotencyHelper.ExecuteIdempotentlyAsync(
            context,
            deduplicationStore,
            logger,
            nameof(QueryRepliedConsumer),
            ct =>
            {
                var messageId = context.MessageId ?? Guid.Empty;
                var eventType = nameof(QueryRepliedEvent);
                var toEmail = payloadProtector.Unprotect(msg.ProtectedToEmail, messageId, eventType, msg.PayloadVersion);
                var fullName = payloadProtector.Unprotect(msg.ProtectedFullName, messageId, eventType, msg.PayloadVersion);
                var querySubject = payloadProtector.Unprotect(msg.ProtectedQuerySubject, messageId, eventType, msg.PayloadVersion);
                var replyMessage = payloadProtector.Unprotect(msg.ProtectedReplyMessage, messageId, eventType, msg.PayloadVersion);

                logger.LogInformation(
                    "RabbitMQ Consumer: Đang xử lý email phản hồi câu hỏi MessageId={MessageId}, CorrelationId={CorrelationId}.",
                    context.MessageId,
                    context.CorrelationId);

                var safeFullName = WebUtility.HtmlEncode(string.IsNullOrWhiteSpace(fullName) ? "Quý khách" : fullName.Trim());
                var safeSubject = WebUtility.HtmlEncode(querySubject);
                var safeReply = WebUtility.HtmlEncode(replyMessage);

                var htmlBody = $@"
<div style=""font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px;"">
    <div style=""text-align: center; margin-bottom: 24px;"">
        <h1 style=""color: #0d9488; margin: 0;"">Give-AID Help Centre</h1>
        <p style=""color: #64748b; font-size: 14px; margin-top: 4px;"">Phản hồi yêu cầu hỗ trợ / thắc mắc</p>
    </div>
    <div style=""background-color: #f8fafc; border-left: 4px solid #0d9488; padding: 16px; margin-bottom: 20px;"">
        <p style=""color: #334155; margin: 0 0 8px 0;"">Xin chào <strong>{safeFullName}</strong>,</p>
        <p style=""color: #334155; margin: 0; line-height: 1.5;"">
            Ban quản trị Give-AID đã phản hồi về câu hỏi: <strong>{safeSubject}</strong>
        </p>
    </div>
    <div style=""background-color: #ffffff; border: 1px solid #e2e8f0; padding: 16px; border-radius: 6px; margin-bottom: 20px;"">
        <h3 style=""color: #0f172a; margin: 0 0 8px 0; font-size: 15px;"">Nội dung phản hồi từ Admin:</h3>
        <p style=""color: #334155; margin: 0; line-height: 1.6; white-space: pre-wrap;"">{safeReply}</p>
    </div>
    <p style=""color: #64748b; font-size: 13px; line-height: 1.5; margin-top: 24px;"">
        Nếu bạn có thêm câu hỏi hoặc cần hỗ trợ thêm, bạn có thể gửi tiếp yêu cầu tại mục Help Centre trên website Give-AID.
    </p>
</div>";

                return emailSender.SendEmailAsync(new EmailSendRequest
                {
                    ToEmail = toEmail,
                    Subject = $"[Give-AID] Phản hồi thắc mắc: {querySubject}",
                    Body = htmlBody,
                    IsHtml = true
                }, ct);
            });
    }
}

public class ProgrammeRegistrationReviewedConsumer(
    IEmailSender emailSender,
    IOutboxPayloadProtector payloadProtector,
    ILogger<ProgrammeRegistrationReviewedConsumer> logger,
    INotificationDeduplicationStore deduplicationStore) : IConsumer<ProgrammeRegistrationReviewedEvent>
{
    public async Task Consume(ConsumeContext<ProgrammeRegistrationReviewedEvent> context)
    {
        var msg = context.Message;
        await ConsumerIdempotencyHelper.ExecuteIdempotentlyAsync(
            context,
            deduplicationStore,
            logger,
            nameof(ProgrammeRegistrationReviewedConsumer),
            ct =>
            {
                var messageId = context.MessageId ?? Guid.Empty;
                var eventType = nameof(ProgrammeRegistrationReviewedEvent);
                var toEmail = payloadProtector.Unprotect(msg.ProtectedToEmail, messageId, eventType, msg.PayloadVersion);
                var fullName = payloadProtector.Unprotect(msg.ProtectedFullName, messageId, eventType, msg.PayloadVersion);
                var rejectionReason = string.IsNullOrWhiteSpace(msg.ProtectedRejectionReason)
                    ? null
                    : payloadProtector.Unprotect(msg.ProtectedRejectionReason, messageId, eventType, msg.PayloadVersion);

                var isApproved = string.Equals(msg.Status, "Approved", StringComparison.OrdinalIgnoreCase);
                var safeName = WebUtility.HtmlEncode(string.IsNullOrWhiteSpace(fullName) ? "Tình nguyện viên" : fullName.Trim());
                var safeTitle = WebUtility.HtmlEncode(msg.ProgrammeTitle);
                var safeReason = string.IsNullOrWhiteSpace(rejectionReason) ? null : WebUtility.HtmlEncode(rejectionReason.Trim());

                var subject = isApproved
                    ? $"[Give-AID] Đăng ký tình nguyện đã được phê duyệt: {msg.ProgrammeTitle}"
                    : $"[Give-AID] Thông báo kết quả đăng ký tình nguyện: {msg.ProgrammeTitle}";

                var statusHeading = isApproved
                    ? "Đơn đăng ký tình nguyện của bạn đã được CHẤP THUẬN!"
                    : "Rất tiếc, đơn đăng ký tình nguyện của bạn chưa được chấp thuận.";

                var reasonHtml = (!isApproved && !string.IsNullOrWhiteSpace(safeReason))
                    ? $@"<div style=""background-color:#fff1f2;border-left:4px solid #e11d48;padding:12px 16px;margin-bottom:20px;""><p style=""margin:0;color:#881337;""><strong>Lý do:</strong> {safeReason}</p></div>"
                    : string.Empty;

                var htmlBody = $@"
<div style=""font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px;"">
    <div style=""text-align: center; margin-bottom: 24px;"">
        <h1 style=""color: #0d9488; margin: 0;"">Give-AID Volunteer</h1>
        <p style=""color: #64748b; font-size: 14px; margin-top: 4px;"">Thông báo xét duyệt đăng ký chương trình</p>
    </div>
    <div style=""background-color: #f8fafc; border-left: 4px solid #0d9488; padding: 16px; margin-bottom: 20px;"">
        <p style=""color: #334155; margin: 0 0 8px 0;"">Xin chào <strong>{safeName}</strong>,</p>
        <p style=""color: #334155; margin: 0; line-height: 1.5;"">{statusHeading}</p>
        <p style=""color: #334155; margin: 8px 0 0 0;"">Chương trình: <strong>{safeTitle}</strong></p>
    </div>
    {reasonHtml}
    <p style=""color: #64748b; font-size: 13px; line-height: 1.5; margin-top: 24px;"">
        Bạn có thể kiểm tra chi tiết trạng thái đăng ký trong trang Hồ sơ cá nhân (Profile) trên website Give-AID.
    </p>
</div>";

                logger.LogInformation(
                    "RabbitMQ Consumer: Gửi email kết quả xét duyệt ({Status}) cho Programme={ProgrammeTitle}, MessageId={MessageId}.",
                    msg.Status,
                    msg.ProgrammeTitle,
                    context.MessageId);

                return emailSender.SendEmailAsync(new EmailSendRequest
                {
                    ToEmail = toEmail,
                    Subject = subject,
                    Body = htmlBody,
                    IsHtml = true
                }, ct);
            });
    }
}
