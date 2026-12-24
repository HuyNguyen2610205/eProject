namespace Notification.Api.Configurations;

public class SmtpOptions
{
    public const string SectionName = "SmtpOptions";

    public string Host { get; set; } = string.Empty;
    public int Port { get; set; } = 587;
    public string Username { get; set; } = string.Empty;
    public string Password { get; set; } = string.Empty;
    public string SenderEmail { get; set; } = "noreply@giveaid.local";
    public string SenderName { get; set; } = "Give-AID Platform";
    public bool EnableSsl { get; set; } = false;
    public bool EnableStartTls { get; set; } = true;
    public int TimeoutSeconds { get; set; } = 30;
}
