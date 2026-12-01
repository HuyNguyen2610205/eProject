using System.Net;
using System.Net.Mail;
using GiveAid.Shared;
using MailKit.Net.Smtp;
using MailKit.Security;
using Microsoft.Extensions.Options;
using MimeKit;
using Notification.Api.Configurations;
using Notification.Api.DTOs.Requests;
using Notification.Api.Services.Interfaces;
using SmtpClient = MailKit.Net.Smtp.SmtpClient;

namespace Notification.Api.Services.Implementations;

public class MailKitEmailSender : IEmailSender
{
    private readonly SmtpOptions _smtpOptions;
    private readonly string _frontendBaseUrl;
    private readonly IHostEnvironment _environment;
    private readonly ILogger<MailKitEmailSender> _logger;

    public MailKitEmailSender(
        IOptions<SmtpOptions> smtpOptions,
        IOptions<AppOptions> appOptions,
        IConfiguration configuration,
        IHostEnvironment environment,
        ILogger<MailKitEmailSender> logger)
    {
        _smtpOptions = smtpOptions.Value;
        _environment = environment;
        _logger = logger;
        _frontendBaseUrl = AppOptions.ResolveFrontendBaseUrl(
            appOptions.Value.FrontendBaseUrl,
            configuration["FRONTEND_BASE_URL"],
            environment.IsDevelopment());
    }

    public async Task<bool> SendEmailAsync(EmailSendRequest request, CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();
        try
        {
            var secureSocketOption = ValidateAndResolveSocketOption();

            var message = new MimeMessage();
            message.From.Add(new MailboxAddress(_smtpOptions.SenderName, _smtpOptions.SenderEmail));
            message.To.Add(MailboxAddress.Parse(request.ToEmail));
            message.Subject = request.Subject;

            var bodyBuilder = new BodyBuilder();
            if (request.IsHtml)
            {
                bodyBuilder.HtmlBody = request.Body;
            }
            else
            {
                bodyBuilder.TextBody = request.Body;
            }

            message.Body = bodyBuilder.ToMessageBody();

            using var client = new SmtpClient();
            client.Timeout = Math.Clamp(_smtpOptions.TimeoutSeconds, 5, 120) * 1000;

            // Sử dụng cơ chế kiểm tra chứng chỉ TLS/SSL mặc định của hệ thống/MailKit, tuyệt đối không bỏ qua lỗi certificate.
            _logger.LogInformation(
                "Đang kết nối SMTP Server: {Host}:{Port} (Security: {SecurityOption})...",
                _smtpOptions.Host,
                _smtpOptions.Port,
                secureSocketOption);

            await client.ConnectAsync(_smtpOptions.Host, _smtpOptions.Port, secureSocketOption, cancellationToken);

            if (!string.IsNullOrWhiteSpace(_smtpOptions.Username) && !string.IsNullOrWhiteSpace(_smtpOptions.Password))
            {
                await client.AuthenticateAsync(_smtpOptions.Username, _smtpOptions.Password, cancellationToken);
            }

            await client.SendAsync(message, cancellationToken);
            await client.DisconnectAsync(true, cancellationToken);

            _logger.LogInformation("Gửi email thành công với tiêu đề: {Subject}", request.Subject);
            return true;
        }
        catch (OperationCanceledException) when (cancellationToken.IsCancellationRequested)
        {
            throw;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Lỗi khi gửi email qua SMTP Server {Host}:{Port}.", _smtpOptions.Host, _smtpOptions.Port);
            return false;
        }
    }

    public async Task<bool> SendVerificationEmailAsync(SendVerificationEmailRequest request, CancellationToken cancellationToken = default)
    {
        var fullName = string.IsNullOrWhiteSpace(request.FullName) ? "Quý khách" : request.FullName.Trim();
        var subject = "[Give-AID] Xác thực địa chỉ Email của bạn";

        var link = ResolveVerificationLink(request);
        if (string.IsNullOrEmpty(link))
        {
            _logger.LogError("Không thể tạo liên kết xác thực email do thiếu UserId và ConfirmationLink hợp lệ.");
            return false;
        }

        var htmlBody = BuildVerificationHtmlTemplate(fullName, link);

        var sendRequest = new EmailSendRequest
        {
            ToEmail = request.Email,
            Subject = subject,
            Body = htmlBody,
            IsHtml = true
        };

        return await SendEmailAsync(sendRequest, cancellationToken);
    }

    internal string? ResolveVerificationLink(SendVerificationEmailRequest request)
    {
        if (!string.IsNullOrWhiteSpace(request.ConfirmationLink) &&
            AppOptions.IsAllowedFrontendUrl(request.ConfirmationLink, _environment.IsDevelopment()))
        {
            return request.ConfirmationLink.Trim();
        }

        if (request.UserId.HasValue && request.UserId.Value != Guid.Empty)
        {
            return AppOptions.BuildVerifyEmailUrl(_frontendBaseUrl, request.UserId.Value, request.Token);
        }

        return null;
    }

    public async Task<bool> SendPasswordResetEmailAsync(SendPasswordResetEmailRequest request, CancellationToken cancellationToken = default)
    {
        var fullName = string.IsNullOrWhiteSpace(request.FullName) ? "Quý khách" : request.FullName.Trim();
        var subject = "[Give-AID] Hướng dẫn đặt lại mật khẩu tài khoản";

        var link = ResolvePasswordResetLink(request);
        var htmlBody = BuildPasswordResetHtmlTemplate(fullName, link);

        var sendRequest = new EmailSendRequest
        {
            ToEmail = request.Email,
            Subject = subject,
            Body = htmlBody,
            IsHtml = true
        };

        return await SendEmailAsync(sendRequest, cancellationToken);
    }

    internal string ResolvePasswordResetLink(SendPasswordResetEmailRequest request)
    {
        return !string.IsNullOrWhiteSpace(request.ResetLink) &&
               AppOptions.IsAllowedFrontendUrl(request.ResetLink, _environment.IsDevelopment())
            ? request.ResetLink.Trim()
            : AppOptions.BuildResetPasswordUrl(_frontendBaseUrl, request.Email, request.Token);
    }

    public SecureSocketOptions ValidateAndResolveSocketOption()
    {
        if (string.IsNullOrWhiteSpace(_smtpOptions.Host))
        {
            throw new InvalidOperationException("SmtpOptions:Host chưa được cấu hình.");
        }

        if (_smtpOptions.Port is < 1 or > 65535)
        {
            throw new InvalidOperationException("SmtpOptions:Port phải nằm trong khoảng 1–65535.");
        }

        if (string.IsNullOrWhiteSpace(_smtpOptions.SenderEmail) || !MailAddress.TryCreate(_smtpOptions.SenderEmail, out _))
        {
            throw new InvalidOperationException("SmtpOptions:SenderEmail không hợp lệ.");
        }

        if (!_environment.IsDevelopment())
        {
            if (!_smtpOptions.EnableSsl && !_smtpOptions.EnableStartTls)
            {
                throw new InvalidOperationException(
                    "Môi trường Staging/Production bắt buộc bật SSL/TLS hoặc STARTTLS cho kết nối SMTP.");
            }
        }

        if (_smtpOptions.Port == 465 || (_smtpOptions.EnableSsl && !_smtpOptions.EnableStartTls))
        {
            return SecureSocketOptions.SslOnConnect;
        }

        if (_smtpOptions.EnableStartTls)
        {
            return SecureSocketOptions.StartTls;
        }

        // Chỉ cho phép plaintext khi đang chạy ở Development (ví dụ Mailpit local)
        return SecureSocketOptions.None;
    }

    internal static string BuildVerificationHtmlTemplate(string fullName, string link)
    {
        var safeName = WebUtility.HtmlEncode(fullName);
        var safeLink = WebUtility.HtmlEncode(link);

        return $@"
<!DOCTYPE html>
<html lang=""vi"">
<head>
    <meta charset=""UTF-8"">
    <meta name=""viewport"" content=""width=device-width, initial-scale=1.0"">
    <title>Xác thực Email</title>
</head>
<body style=""margin: 0; padding: 0; background-color: #f4f6f8; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; color: #333333;"">
    <table role=""presentation"" width=""100%"" cellspacing=""0"" cellpadding=""0"" border=""0"" style=""background-color: #f4f6f8; padding: 40px 0;"">
        <tr>
            <td align=""center"">
                <table role=""presentation"" width=""600"" cellspacing=""0"" cellpadding=""0"" border=""0"" style=""background-color: #ffffff; border-radius: 8px; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.05); overflow: hidden;"">
                    <tr>
                        <td style=""background-color: #0f172a; padding: 30px; text-align: center;"">
                            <h1 style=""margin: 0; color: #38bdf8; font-size: 24px; font-weight: bold; letter-spacing: 1px;"">Give-AID Platform</h1>
                        </td>
                    </tr>
                    <tr>
                        <td style=""padding: 40px 30px;"">
                            <h2 style=""color: #1e293b; font-size: 20px; margin-top: 0;"">Chào mừng {safeName},</h2>
                            <p style=""font-size: 15px; line-height: 1.6; color: #475569;"">
                                Cảm ơn bạn đã đăng ký tài khoản tại hệ thống <strong>Give-AID</strong>. Để hoàn tất quy trình kích hoạt và bảo vệ tài khoản, vui lòng xác nhận địa chỉ email của bạn bằng nút bên dưới.
                            </p>
                            <div style=""text-align: center; margin: 30px 0;"">
                                <a href=""{safeLink}"" target=""_blank"" rel=""noopener noreferrer"" style=""display: inline-block; background-color: #2563eb; color: #ffffff; text-decoration: none; font-size: 16px; font-weight: 600; padding: 14px 32px; border-radius: 6px; box-shadow: 0 2px 4px rgba(37, 99, 235, 0.2);"">
                                    Xác thực địa chỉ Email
                                </a>
                            </div>
                            <p style=""font-size: 13px; line-height: 1.5; color: #64748b; word-break: break-all;"">
                                Nếu nút không hoạt động, hãy sao chép liên kết sau vào trình duyệt:<br/>
                                <a href=""{safeLink}"" style=""color: #2563eb;"">{safeLink}</a>
                            </p>
                            <p style=""font-size: 14px; line-height: 1.5; color: #64748b; margin-top: 25px;"">
                                Liên kết xác thực này có hiệu lực trong thời gian giới hạn và chỉ dùng một lần. Nếu bạn không tạo tài khoản trên Give-AID, vui lòng bỏ qua thư này.
                            </p>
                        </td>
                    </tr>
                    <tr>
                        <td style=""background-color: #f8fafc; padding: 20px 30px; text-align: center; border-top: 1px solid #e2e8f0; font-size: 12px; color: #94a3b8;"">
                            <p style=""margin: 0 0 5px 0;"">© {DateTime.UtcNow.Year} Give-AID NGO Platform. Mọi quyền được bảo lưu.</p>
                            <p style=""margin: 0;"">Đây là email tự động, vui lòng không trả lời trực tiếp email này.</p>
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
</body>
</html>";
    }

    internal static string BuildPasswordResetHtmlTemplate(string fullName, string link)
    {
        var safeName = WebUtility.HtmlEncode(fullName);
        var safeLink = WebUtility.HtmlEncode(link);

        return $@"
<!DOCTYPE html>
<html lang=""vi"">
<head>
    <meta charset=""UTF-8"">
    <meta name=""viewport"" content=""width=device-width, initial-scale=1.0"">
    <title>Đặt lại mật khẩu</title>
</head>
<body style=""margin: 0; padding: 0; background-color: #f4f6f8; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; color: #333333;"">
    <table role=""presentation"" width=""100%"" cellspacing=""0"" cellpadding=""0"" border=""0"" style=""background-color: #f4f6f8; padding: 40px 0;"">
        <tr>
            <td align=""center"">
                <table role=""presentation"" width=""600"" cellspacing=""0"" cellpadding=""0"" border=""0"" style=""background-color: #ffffff; border-radius: 8px; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.05); overflow: hidden;"">
                    <tr>
                        <td style=""background-color: #0f172a; padding: 30px; text-align: center;"">
                            <h1 style=""margin: 0; color: #38bdf8; font-size: 24px; font-weight: bold; letter-spacing: 1px;"">Give-AID Security</h1>
                        </td>
                    </tr>
                    <tr>
                        <td style=""padding: 40px 30px;"">
                            <h2 style=""color: #1e293b; font-size: 20px; margin-top: 0;"">Chào {safeName},</h2>
                            <p style=""font-size: 15px; line-height: 1.6; color: #475569;"">
                                Chúng tôi nhận được yêu cầu đặt lại mật khẩu cho tài khoản Give-AID của bạn. Hãy bấm vào nút bên dưới để tiến hành tạo mật khẩu mới:
                            </p>
                            <div style=""text-align: center; margin: 30px 0;"">
                                <a href=""{safeLink}"" target=""_blank"" rel=""noopener noreferrer"" style=""display: inline-block; background-color: #ef4444; color: #ffffff; text-decoration: none; font-size: 16px; font-weight: 600; padding: 14px 32px; border-radius: 6px; box-shadow: 0 2px 4px rgba(239, 68, 68, 0.2);"">
                                    Đặt lại mật khẩu của bạn
                                </a>
                            </div>
                            <p style=""font-size: 13px; line-height: 1.5; color: #64748b; word-break: break-all;"">
                                Nếu nút không hoạt động, hãy sao chép liên kết sau vào trình duyệt:<br/>
                                <a href=""{safeLink}"" style=""color: #ef4444;"">{safeLink}</a>
                            </p>
                            <div style=""border-left: 4px solid #f59e0b; background-color: #fffbeb; padding: 12px 16px; border-radius: 0 4px 4px 0; margin-top: 20px;"">
                                <p style=""margin: 0; font-size: 13px; color: #92400e; line-height: 1.5;"">
                                    <strong>Cảnh báo an toàn:</strong> Nếu bạn không yêu cầu hành động này, vui lòng bỏ qua email. Mật khẩu hiện tại của bạn sẽ không bị thay đổi.
                                </p>
                            </div>
                        </td>
                    </tr>
                    <tr>
                        <td style=""background-color: #f8fafc; padding: 20px 30px; text-align: center; border-top: 1px solid #e2e8f0; font-size: 12px; color: #94a3b8;"">
                            <p style=""margin: 0 0 5px 0;"">© {DateTime.UtcNow.Year} Give-AID NGO Platform. Mọi quyền được bảo lưu.</p>
                            <p style=""margin: 0;"">Đây là email bảo mật hệ thống gửi tự động.</p>
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
</body>
</html>";
    }
}
