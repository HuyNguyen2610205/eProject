using System.ComponentModel.DataAnnotations;

namespace Identity.Api.DTOs.Requests;

public class LoginRequest
{
    public bool RememberMe { get; set; }

    [Required(ErrorMessage = "Email không được để trống")]
    [EmailAddress(ErrorMessage = "Email không đúng định dạng")]
    public string Email { get; set; } = string.Empty;

    [Required(ErrorMessage = "Mật khẩu không được để trống")]
    public string Password { get; set; } = string.Empty;
}
