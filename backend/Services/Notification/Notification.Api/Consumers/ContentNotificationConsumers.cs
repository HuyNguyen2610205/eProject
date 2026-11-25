using GiveAid.Shared.Events;
using MassTransit;
using Notification.Api.DTOs.Requests;
using Notification.Api.Services.Interfaces;

namespace Notification.Api.Consumers;

public class QueryRepliedConsumer(
    IEmailSender emailSender,
    ILogger<QueryRepliedConsumer> logger) : IConsumer<QueryRepliedEvent>
{
    public async Task Consume(ConsumeContext<QueryRepliedEvent> context)
    {
        var msg = context.Message;
        logger.LogInformation("RabbitMQ Consumer: Đang xử lý email phản hồi câu hỏi cho {Email}", msg.ToEmail);

        var htmlBody = $@"
<div style=""font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px;"">
    <div style=""text-align: center; margin-bottom: 24px;"">
        <h1 style=""color: #0d9488; margin: 0;"">Give-AID Help Centre</h1>
        <p style=""color: #64748b; font-size: 14px; margin-top: 4px;"">Phản hồi yêu cầu hỗ trợ / thắc mắc</p>
    </div>
    <div style=""background-color: #f8fafc; border-left: 4px solid #0d9488; padding: 16px; margin-bottom: 20px;"">
        <p style=""color: #334155; margin: 0 0 8px 0;"">Xin chào <strong>{msg.FullName}</strong>,</p>
        <p style=""color: #334155; margin: 0; line-height: 1.5;"">
            Ban quản trị Give-AID đã phản hồi về câu hỏi: <strong>{msg.QuerySubject}</strong>
        </p>
    </div>
    <div style=""background-color: #ffffff; border: 1px solid #e2e8f0; padding: 16px; border-radius: 6px; margin-bottom: 20px;"">
        <h3 style=""color: #0f172a; margin: 0 0 8px 0; font-size: 15px;"">Nội dung phản hồi từ Admin:</h3>
        <p style=""color: #334155; margin: 0; line-height: 1.6; white-space: pre-wrap;"">{msg.ReplyMessage}</p>
    </div>
    <p style=""color: #64748b; font-size: 13px; line-height: 1.5; margin-top: 24px;"">
        Nếu bạn có thêm câu hỏi hoặc cần hỗ trợ thêm, bạn có thể gửi tiếp yêu cầu tại mục Help Centre trên website Give-AID.
    </p>
</div>";

        var ok = await emailSender.SendEmailAsync(new EmailSendRequest
        {
            ToEmail = msg.ToEmail,
            Subject = $"[Give-AID] Phản hồi thắc mắc: {msg.QuerySubject}",
            Body = htmlBody,
            IsHtml = true
        }, context.CancellationToken);

        if (!ok)
        {
            logger.LogWarning("RabbitMQ Consumer: Gửi phản hồi câu hỏi tới {Email} chưa thành công (kiểm tra cấu hình SMTP).", msg.ToEmail);
        }
    }
}

public class FriendInvitationRequestedConsumer(
    IEmailSender emailSender,
    ILogger<FriendInvitationRequestedConsumer> logger) : IConsumer<FriendInvitationRequestedEvent>
{
    public async Task Consume(ConsumeContext<FriendInvitationRequestedEvent> context)
    {
        var msg = context.Message;
        logger.LogInformation("RabbitMQ Consumer: Đang xử lý email mời bạn bè từ {Sender} tới {Email}", msg.SenderName, msg.ToEmail);

        var customMsg = string.IsNullOrWhiteSpace(msg.Message)
            ? "Hãy cùng tôi tham gia vào các hoạt động thiện nguyện ý nghĩa trên Give-AID nhé!"
            : msg.Message;

        var htmlBody = $@"
<div style=""font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px;"">
    <div style=""text-align: center; margin-bottom: 24px;"">
        <h1 style=""color: #0d9488; margin: 0;"">Give-AID</h1>
        <p style=""color: #64748b; font-size: 14px; margin-top: 4px;"">Lời Mời Chung Tay Vì Cộng Đồng</p>
    </div>
    <div style=""background-color: #f0fdfa; border-left: 4px solid #0d9488; padding: 16px; margin-bottom: 20px;"">
        <p style=""color: #334155; margin: 0 0 8px 0; font-size: 16px;"">
            Bạn nhận được lời mời từ <strong>{msg.SenderName}</strong>:
        </p>
        <blockquote style=""margin: 0; color: #0f172a; font-style: italic; font-size: 15px;"">
            ""{customMsg}""
        </blockquote>
    </div>
    <p style=""color: #334155; line-height: 1.6;"">
        Give-AID là nền tảng kết nối các nhà hảo tâm với các tổ chức phi chính phủ uy tín tại Việt Nam, mang lại sự minh bạch và hỗ trợ thiết thực cho trẻ em, giáo dục và người yếu thế.
    </p>
</div>";

        var ok = await emailSender.SendEmailAsync(new EmailSendRequest
        {
            ToEmail = msg.ToEmail,
            Subject = $"[Give-AID] {msg.SenderName} mời bạn cùng tham gia hoạt động thiện nguyện",
            Body = htmlBody,
            IsHtml = true
        }, context.CancellationToken);

        if (!ok)
        {
            logger.LogWarning("RabbitMQ Consumer: Gửi lời mời bạn bè tới {Email} chưa thành công (kiểm tra cấu hình SMTP).", msg.ToEmail);
        }
    }
}
