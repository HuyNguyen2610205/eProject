using System.Globalization;
using System.Net;
using GiveAid.Shared;
using GiveAid.Shared.Events;
using GiveAid.Shared.Security;
using MassTransit;
using Microsoft.Extensions.Options;
using Notification.Api.DTOs.Requests;
using Notification.Api.Services.Interfaces;

namespace Notification.Api.Consumers;

internal static class DonationEmailDeliveryHelper
{
    private static string FormatUsd(decimal amount) =>
        "$" + amount.ToString("N2", CultureInfo.InvariantCulture) + " USD";

    public static Task<bool> SendTrackingReceiptAsync(
        IEmailSender emailSender,
        IOptions<AppOptions>? appOptions,
        IConfiguration? configuration,
        IHostEnvironment? environment,
        string donorName,
        string donorEmail,
        string transactionCode,
        decimal amount,
        decimal? processingFee,
        decimal? totalCharged,
        string causeName,
        DateTime occurredAtUtc,
        string? trackingToken,
        bool isRotatedLink,
        CancellationToken cancellationToken)
    {
        var safeDonorName = WebUtility.HtmlEncode(string.IsNullOrWhiteSpace(donorName) ? "Quý nhà hảo tâm" : donorName.Trim());
        var safeTransactionCode = WebUtility.HtmlEncode(transactionCode);
        var safeCauseName = WebUtility.HtmlEncode(causeName);
        var processingFeeRow = processingFee is decimal fee && fee > 0
            ? $@"
        <tr style=""border-bottom: 1px solid #e2e8f0;"">
            <td style=""padding: 10px 0; color: #64748b;"">Phí xử lý giả lập (3%):</td>
            <td style=""padding: 10px 0; text-align: right; font-weight: bold; color: #0f172a;"">{FormatUsd(fee)}</td>
        </tr>"
            : string.Empty;
        var totalRow = totalCharged is decimal total
            ? $@"
        <tr style=""border-bottom: 1px solid #e2e8f0;"">
            <td style=""padding: 10px 0; font-weight: bold; color: #0f172a;"">Tổng thanh toán:</td>
            <td style=""padding: 10px 0; text-align: right; font-weight: bold; color: #0d9488; font-size: 18px;"">{FormatUsd(total)}</td>
        </tr>"
            : string.Empty;

        var trackingSection = string.Empty;
        if (!string.IsNullOrWhiteSpace(trackingToken))
        {
            var isDevelopment = environment?.IsDevelopment() ?? true;
            var frontendBaseUrl = AppOptions.ResolveFrontendBaseUrl(
                appOptions?.Value.FrontendBaseUrl,
                configuration?["FRONTEND_BASE_URL"],
                isDevelopment);
            var trackingUrl = AppOptions.BuildDonationTrackUrl(frontendBaseUrl, transactionCode, trackingToken);
            var safeTrackingUrl = WebUtility.HtmlEncode(trackingUrl);

            trackingSection = $@"
    <div style=""text-align: center; margin: 20px 0;"">
        <a href=""{safeTrackingUrl}"" target=""_blank"" rel=""noopener noreferrer"" style=""display: inline-block; background-color: #0d9488; color: #ffffff; text-decoration: none; font-size: 14px; font-weight: 600; padding: 12px 24px; border-radius: 6px;"">
            Tra cứu trạng thái quyên góp
        </a>
    </div>";
        }

        var heading = isRotatedLink
            ? "Liên Kết Tra Cứu Quyên Góp Mới"
            : "Thư Cảm Ơn Tấm Lòng Hảo Tâm";
        var intro = isRotatedLink
            ? $"Kính gửi <strong>{safeDonorName}</strong>,<br/>Liên kết tra cứu cũ cho giao dịch của bạn đã được thu hồi. Vui lòng sử dụng liên kết mới bên dưới:"
            : $"Kính gửi <strong>{safeDonorName}</strong>,<br/>Thay mặt những hoàn cảnh khó khăn, Give-AID chân thành cảm ơn sự đóng góp quý báu của bạn!";
        var subject = isRotatedLink
            ? $"[Give-AID] Liên kết tra cứu mới cho giao dịch - Mã GD: {transactionCode}"
            : $"[Give-AID] Xác nhận quyên góp thành công - Mã GD: {transactionCode}";

        var htmlBody = $@"
<div style=""font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px;"">
    <div style=""text-align: center; margin-bottom: 24px;"">
        <h1 style=""color: #0d9488; margin: 0;"">Give-AID</h1>
        <p style=""color: #64748b; font-size: 14px; margin-top: 4px;"">Cổng Thông Tin &amp; Quyên Góp Từ Thiện</p>
    </div>
    <div style=""background-color: #f0fdfa; border-left: 4px solid #0d9488; padding: 16px; margin-bottom: 20px;"">
        <h2 style=""color: #134e4a; margin: 0 0 8px 0; font-size: 18px;"">{heading}</h2>
        <p style=""color: #334155; margin: 0; line-height: 1.5;"">
            {intro}
        </p>
    </div>
    <table style=""width: 100%; border-collapse: collapse; margin-bottom: 20px;"">
        <tr style=""border-bottom: 1px solid #e2e8f0;"">
            <td style=""padding: 10px 0; color: #64748b;"">Mã giao dịch:</td>
            <td style=""padding: 10px 0; text-align: right; font-weight: bold; color: #0f172a;"">{safeTransactionCode}</td>
        </tr>
        <tr style=""border-bottom: 1px solid #e2e8f0;"">
            <td style=""padding: 10px 0; color: #64748b;"">Danh mục quyên góp:</td>
            <td style=""padding: 10px 0; text-align: right; font-weight: bold; color: #0f172a;"">{safeCauseName}</td>
        </tr>
        <tr style=""border-bottom: 1px solid #e2e8f0;"">
            <td style=""padding: 10px 0; color: #64748b;"">Số tiền quyên góp:</td>
            <td style=""padding: 10px 0; text-align: right; font-weight: bold; color: #0d9488; font-size: 18px;"">{FormatUsd(amount)}</td>
        </tr>
        {processingFeeRow}
        {totalRow}
        <tr>
            <td style=""padding: 10px 0; color: #64748b;"">Thời gian:</td>
            <td style=""padding: 10px 0; text-align: right; color: #0f172a;"">{occurredAtUtc:dd/MM/yyyy HH:mm} (UTC)</td>
        </tr>
    </table>
    {trackingSection}
    <p style=""color: #64748b; font-size: 13px; line-height: 1.5; margin-top: 24px;"">
        Đây là giao dịch quyên góp mô phỏng trong môi trường thử nghiệm của Give-AID NGO Platform. Mọi thông tin đóng góp đều được lưu vết để phục vụ mục đích học tập và kiểm thử.
    </p>
</div>";

        return emailSender.SendEmailAsync(new EmailSendRequest
        {
            ToEmail = donorEmail,
            Subject = subject,
            Body = htmlBody,
            IsHtml = true
        }, cancellationToken);
    }
}

public class DonationCompletedConsumer(
    IEmailSender emailSender,
    IOutboxPayloadProtector payloadProtector,
    ILogger<DonationCompletedConsumer> logger,
    INotificationDeduplicationStore deduplicationStore,
    IOptions<AppOptions>? appOptions = null,
    IConfiguration? configuration = null,
    IHostEnvironment? environment = null) : IConsumer<DonationCompletedEvent>
{
    public async Task Consume(ConsumeContext<DonationCompletedEvent> context)
    {
        var msg = context.Message;
        await ConsumerIdempotencyHelper.ExecuteIdempotentlyAsync(
            context,
            deduplicationStore,
            logger,
            nameof(DonationCompletedConsumer),
            ct =>
            {
                var messageId = context.MessageId ?? Guid.Empty;
                var eventType = nameof(DonationCompletedEvent);
                var donorName = payloadProtector.Unprotect(msg.ProtectedDonorName, messageId, eventType, msg.PayloadVersion);
                var donorEmail = payloadProtector.Unprotect(msg.ProtectedDonorEmail, messageId, eventType, msg.PayloadVersion);
                var trackingToken = payloadProtector.UnprotectOptional(msg.ProtectedTrackingToken, messageId, eventType, msg.PayloadVersion);

                logger.LogInformation(
                    "RabbitMQ Consumer: Đang xử lý thư cảm ơn quyên góp Code={Code}, CorrelationId={CorrelationId}.",
                    msg.TransactionCode,
                    context.CorrelationId);

                return DonationEmailDeliveryHelper.SendTrackingReceiptAsync(
                    emailSender,
                    appOptions,
                    configuration,
                    environment,
                    donorName,
                    donorEmail,
                    msg.TransactionCode,
                    msg.Amount,
                    msg.ProcessingFee,
                    msg.TotalCharged,
                    msg.CauseName,
                    msg.OccurredAtUtc,
                    trackingToken,
                    isRotatedLink: false,
                    ct);
            });
    }
}

public class DonationTrackingRotatedConsumer(
    IEmailSender emailSender,
    IOutboxPayloadProtector payloadProtector,
    ILogger<DonationTrackingRotatedConsumer> logger,
    INotificationDeduplicationStore deduplicationStore,
    IOptions<AppOptions>? appOptions = null,
    IConfiguration? configuration = null,
    IHostEnvironment? environment = null) : IConsumer<DonationTrackingRotatedEvent>
{
    public async Task Consume(ConsumeContext<DonationTrackingRotatedEvent> context)
    {
        var msg = context.Message;
        await ConsumerIdempotencyHelper.ExecuteIdempotentlyAsync(
            context,
            deduplicationStore,
            logger,
            nameof(DonationTrackingRotatedConsumer),
            ct =>
            {
                var messageId = context.MessageId ?? Guid.Empty;
                var eventType = nameof(DonationTrackingRotatedEvent);
                var donorName = payloadProtector.Unprotect(msg.ProtectedDonorName, messageId, eventType, msg.PayloadVersion);
                var donorEmail = payloadProtector.Unprotect(msg.ProtectedDonorEmail, messageId, eventType, msg.PayloadVersion);
                var trackingToken = payloadProtector.Unprotect(msg.ProtectedTrackingToken, messageId, eventType, msg.PayloadVersion);

                logger.LogInformation(
                    "RabbitMQ Consumer: Đang gửi liên kết tra cứu mới cho Code={Code}, CorrelationId={CorrelationId}.",
                    msg.TransactionCode,
                    context.CorrelationId);

                return DonationEmailDeliveryHelper.SendTrackingReceiptAsync(
                    emailSender,
                    appOptions,
                    configuration,
                    environment,
                    donorName,
                    donorEmail,
                    msg.TransactionCode,
                    msg.Amount,
                    msg.ProcessingFee,
                    msg.TotalCharged,
                    msg.CauseName,
                    msg.OccurredAtUtc,
                    trackingToken,
                    isRotatedLink: true,
                    ct);
            });
    }
}
