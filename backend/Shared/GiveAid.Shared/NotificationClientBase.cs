using System.Net.Http.Json;
using Microsoft.Extensions.Logging;

namespace GiveAid.Shared;

/// <summary>
/// Lớp cơ sở cho các client gọi Notification.Api — gom phần plumbing chung
/// (POST JSON, xử lý response lỗi, log, try/catch). Các service kế thừa và
/// chỉ khai báo endpoint + payload riêng.
/// </summary>
public abstract class NotificationClientBase
{
    protected readonly HttpClient HttpClient;
    protected readonly ILogger Logger;

    protected NotificationClientBase(HttpClient httpClient, ILogger logger)
    {
        HttpClient = httpClient;
        Logger = logger;
    }

    /// <summary>
    /// POST payload tới endpoint email của NotificationService; trả về true/false và tự log.
    /// </summary>
    /// <param name="endpoint">Đường dẫn tương đối, ví dụ "api/notifications/emails/send-verification".</param>
    /// <param name="payload">Body JSON.</param>
    /// <param name="recipientEmail">Email người nhận (dùng cho log).</param>
    /// <param name="actionName">Tên hành động mô tả (dùng cho log), ví dụ "gửi email xác thực".</param>
    protected async Task<bool> PostEmailRequestAsync(
        string endpoint,
        object payload,
        string recipientEmail,
        string actionName,
        CancellationToken cancellationToken = default)
    {
        try
        {
            var response = await HttpClient.PostAsJsonAsync(endpoint, payload, cancellationToken);
            if (response.IsSuccessStatusCode)
            {
                Logger.LogInformation("Gửi yêu cầu {Action} sang NotificationService thành công cho: {Email}", actionName, recipientEmail);
                return true;
            }

            var errorBody = await response.Content.ReadAsStringAsync(cancellationToken);
            Logger.LogWarning("NotificationService phản hồi lỗi khi {Action} cho {Email}. StatusCode: {StatusCode}, Body: {Body}",
                actionName, recipientEmail, response.StatusCode, errorBody);
            return false;
        }
        catch (Exception ex)
        {
            Logger.LogError(ex, "Không thể kết nối tới NotificationService khi {Action} cho {Email}", actionName, recipientEmail);
            return false;
        }
    }
}
