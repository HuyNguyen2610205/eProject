using System.ComponentModel.DataAnnotations;
using Identity.Api.Configurations;

namespace Identity.Api.DTOs.Requests;

public class ChangePasswordRequest
{
    [Required(ErrorMessage = "Mật khẩu hiện tại không được để trống")]
    public string CurrentPassword { get; set; } = string.Empty;

    [Required(ErrorMessage = "Mật khẩu mới không được để trống")]
    [MinLength(PasswordPolicy.MinimumLength, ErrorMessage = "Mật khẩu mới phải có ít nhất 8 ký tự")]
    [StrongPassword]
    public string NewPassword { get; set; } = string.Empty;

    [Compare("NewPassword", ErrorMessage = "Mật khẩu xác nhận không khớp")]
    public string ConfirmNewPassword { get; set; } = string.Empty;
}
