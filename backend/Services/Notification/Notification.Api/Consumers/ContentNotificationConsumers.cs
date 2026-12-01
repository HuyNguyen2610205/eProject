using System.Net;
using GiveAid.Shared;
using GiveAid.Shared.Events;
using GiveAid.Shared.Security;
using MassTransit;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Options;
using Notification.Api.DTOs.Requests;
using Notification.Api.Services.Interfaces;

namespace Notification.Api.Consumers;

public class QueryRepliedConsumer(
    IEmailSender emailSender,
    IOutboxPayloadProtector payloadProtector,
    ILogger<QueryRepliedConsumer> logger,
    INotificationDeduplicationStore? deduplicationStore = null,
    IMemoryCache? memoryCache = null) : IConsumer<QueryRepliedEvent>
{
    public async Task Consume(ConsumeContext<QueryRepliedEvent> context)
    {
        var msg = context.Message;
        await ConsumerIdempotencyHelper.ExecuteIdempotentlyAsync(
            context,
            deduplicationStore,
            memoryCache,
            logger,
            nameof(QueryRepliedConsumer),
            () =>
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
                }, context.CancellationToken);
            });
    }
}

public class FriendInvitationRequestedConsumer(
    IEmailSender emailSender,
    IOutboxPayloadProtector payloadProtector,
    ILogger<FriendInvitationRequestedConsumer> logger,
    IOptions<AppOptions>? appOptions = null,
    IConfiguration? configuration = null,
    IHostEnvironment? environment = null,
    INotificationDeduplicationStore? deduplicationStore = null,
    IMemoryCache? memoryCache = null) : IConsumer<FriendInvitationRequestedEvent>
{
    public async Task Consume(ConsumeContext<FriendInvitationRequestedEvent> context)
    {
        var msg = context.Message;
        await ConsumerIdempotencyHelper.ExecuteIdempotentlyAsync(
            context,
            deduplicationStore,
            memoryCache,
            logger,
            nameof(FriendInvitationRequestedConsumer),
            () =>
            {
                var messageId = context.MessageId ?? Guid.Empty;
                var eventType = nameof(FriendInvitationRequestedEvent);
                var toEmail = payloadProtector.Unprotect(msg.ProtectedToEmail, messageId, eventType, msg.PayloadVersion);
                var senderName = payloadProtector.Unprotect(msg.ProtectedSenderName, messageId, eventType, msg.PayloadVersion);
                var personalMessage = payloadProtector.UnprotectOptional(msg.ProtectedMessage, messageId, eventType, msg.PayloadVersion);

                logger.LogInformation(
                    "RabbitMQ Consumer: Đang xử lý email mời bạn bè MessageId={MessageId}, CorrelationId={CorrelationId}.",
                    context.MessageId,
                    context.CorrelationId);

                var isDevelopment = environment?.IsDevelopment() ?? true;
                var frontendBaseUrl = AppOptions.ResolveFrontendBaseUrl(
                    appOptions?.Value.FrontendBaseUrl,
                    configuration?["FRONTEND_BASE_URL"],
                    isDevelopment);

                var safeSenderName = WebUtility.HtmlEncode(string.IsNullOrWhiteSpace(senderName) ? "Một người bạn" : senderName.Trim());
                var safeInviteUrl = WebUtility.HtmlEncode(frontendBaseUrl.TrimEnd('/') + "/register");
                var messageSection = string.IsNullOrWhiteSpace(personalMessage)
                    ? string.Empty
                    : $@"
    <div style=""background-color: #ffffff; border: 1px solid #e2e8f0; border-left: 4px solid #0d9488; padding: 14px 16px; border-radius: 6px; margin: 18px 0;"">
        <p style=""margin: 0 0 6px 0; font-size: 13px; color: #64748b;"">Lời nhắn từ {safeSenderName}:</p>
        <p style=""margin: 0; color: #1e293b; line-height: 1.6; white-space: pre-wrap;"">{WebUtility.HtmlEncode(personalMessage.Trim())}</p>
    </div>";

                var htmlBody = $@"
<div style=""font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px;"">
    <div style=""text-align: center; margin-bottom: 24px;"">
        <h1 style=""color: #0d9488; margin: 0;"">Give-AID • Rooted Together</h1>
        <p style=""color: #64748b; font-size: 14px; margin-top: 4px;"">Lời mời đồng hành cùng cộng đồng thiện nguyện</p>
    </div>
    <p style=""color: #334155; font-size: 15px; line-height: 1.6;"">
        Xin chào,<br/><br/>
        <strong>{safeSenderName}</strong> trân trọng mời bạn cùng tham gia <strong>Give-AID (Rooted Together)</strong> để khám phá và chung tay ủng hộ các chiến dịch nhân đạo minh bạch.
    </p>
    {messageSection}
    <div style=""text-align: center; margin: 26px 0;"">
        <a href=""{safeInviteUrl}"" target=""_blank"" rel=""noopener noreferrer"" style=""display: inline-block; background-color: #0d9488; color: #ffffff; text-decoration: none; font-size: 15px; font-weight: 600; padding: 13px 28px; border-radius: 6px;"">
            Tham gia Give-AID ngay
        </a>
    </div>
    <p style=""color: #64748b; font-size: 12px; line-height: 1.5;"">
        Nếu nút không hoạt động, hãy mở liên kết: <a href=""{safeInviteUrl}"" style=""color: #0d9488;"">{safeInviteUrl}</a>
    </p>
</div>";

                return emailSender.SendEmailAsync(new EmailSendRequest
                {
                    ToEmail = toEmail,
                    Subject = $"[Give-AID] {senderName.Trim()} mời bạn tham gia cộng đồng thiện nguyện",
                    Body = htmlBody,
                    IsHtml = true
                }, context.CancellationToken);
            });
    }
}
