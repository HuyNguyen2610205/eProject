namespace Identity.Api.DTOs.Responses;

public class RegisterResponse
{
    public Guid UserId { get; set; }
    public string Email { get; set; } = string.Empty;
    public string FullName { get; set; } = string.Empty;
    public bool EmailConfirmed { get; set; }
    public bool RequiresEmailVerification { get; set; } = true;
}
