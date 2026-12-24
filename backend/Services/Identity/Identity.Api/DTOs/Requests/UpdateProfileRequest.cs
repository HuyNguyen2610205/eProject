using System.ComponentModel.DataAnnotations;

namespace Identity.Api.DTOs.Requests;

public class UpdateProfileRequest
{
    [Required(ErrorMessage = "Họ và tên không được để trống")]
    [MaxLength(100, ErrorMessage = "Họ và tên không vượt quá 100 ký tự")]
    public string FullName { get; set; } = string.Empty;

    [RegularExpression(@"(?=(?:[^0-9]*[0-9]){8,15}[^0-9]*$)\+?[0-9][0-9\s-]*", ErrorMessage = "Số điện thoại không hợp lệ (8–15 chữ số).")]
    [MaxLength(20, ErrorMessage = "Số điện thoại không vượt quá 20 ký tự")]
    public string? PhoneNumber { get; set; }

    private string? _avatarUrl;

    [Url(ErrorMessage = "Đường dẫn ảnh đại diện không đúng định dạng URL")]
    [MaxLength(500, ErrorMessage = "Đường dẫn ảnh đại diện không vượt quá 500 ký tự")]
    public string? AvatarUrl
    {
        get => _avatarUrl;
        set { _avatarUrl = value; AvatarUrlProvided = true; }
    }

    [System.Text.Json.Serialization.JsonIgnore]
    public bool AvatarUrlProvided { get; private set; }

    [MaxLength(200, ErrorMessage = "Nghề nghiệp không vượt quá 200 ký tự")]
    public string? Occupation { get; set; }
}
