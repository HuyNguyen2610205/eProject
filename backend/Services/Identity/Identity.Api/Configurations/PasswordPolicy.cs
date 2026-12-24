using System.ComponentModel.DataAnnotations;
using System.Text.RegularExpressions;
using Identity.Api.Data.Entities;
using Microsoft.AspNetCore.Identity;

namespace Identity.Api.Configurations;

public static partial class PasswordPolicy
{
    public const int MinimumLength = 8;

    private static readonly HashSet<string> CommonWeakPasswords = new(StringComparer.OrdinalIgnoreCase)
    {
        "Password1!",
        "Password123!",
        "P@ssword1",
        "P@ssw0rd!",
        "Qwerty123!",
        "12345678!aA",
        "Welcome123!",
        "Letmein123!",
        "Changeme123!",
        "Admin123!"
    };

    public static bool IsStrongPassword(string? password, out string? errorMessage)
    {
        if (string.IsNullOrWhiteSpace(password))
        {
            errorMessage = "Mật khẩu không được để trống.";
            return false;
        }

        if (password.Length < MinimumLength)
        {
            errorMessage = $"Mật khẩu phải có ít nhất {MinimumLength} ký tự.";
            return false;
        }

        if (!LowercaseRegex().IsMatch(password))
        {
            errorMessage = "Mật khẩu phải chứa ít nhất một chữ cái thường (a-z).";
            return false;
        }

        if (!UppercaseRegex().IsMatch(password))
        {
            errorMessage = "Mật khẩu phải chứa ít nhất một chữ cái hoa (A-Z).";
            return false;
        }

        if (!DigitRegex().IsMatch(password))
        {
            errorMessage = "Mật khẩu phải chứa ít nhất một chữ số (0-9).";
            return false;
        }

        if (!SpecialCharRegex().IsMatch(password))
        {
            errorMessage = "Mật khẩu phải chứa ít nhất một ký tự đặc biệt.";
            return false;
        }

        if (IsCommonWeakPassword(password))
        {
            errorMessage = "Mật khẩu này quá phổ biến hoặc dễ đoán. Vui lòng chọn mật khẩu mạnh hơn.";
            return false;
        }

        errorMessage = null;
        return true;
    }

    public static bool IsCommonWeakPassword(string password) =>
        CommonWeakPasswords.Contains(password.Trim());

    [GeneratedRegex("[a-z]")]
    private static partial Regex LowercaseRegex();

    [GeneratedRegex("[A-Z]")]
    private static partial Regex UppercaseRegex();

    [GeneratedRegex("[0-9]")]
    private static partial Regex DigitRegex();

    [GeneratedRegex("[^a-zA-Z0-9]")]
    private static partial Regex SpecialCharRegex();
}

[AttributeUsage(AttributeTargets.Property | AttributeTargets.Field)]
public sealed class StrongPasswordAttribute : ValidationAttribute
{
    protected override ValidationResult? IsValid(object? value, ValidationContext validationContext)
    {
        var password = value as string;
        if (string.IsNullOrEmpty(password))
        {
            // [Required] handles empty check
            return ValidationResult.Success;
        }

        if (PasswordPolicy.IsStrongPassword(password, out var errorMessage))
        {
            return ValidationResult.Success;
        }

        var memberNames = string.IsNullOrEmpty(validationContext.MemberName)
            ? null
            : new[] { validationContext.MemberName };
        return new ValidationResult(errorMessage, memberNames);
    }
}

public class CommonPasswordValidator : IPasswordValidator<ApplicationUser>
{
    public Task<IdentityResult> ValidateAsync(UserManager<ApplicationUser> manager, ApplicationUser user, string? password)
    {
        if (!string.IsNullOrWhiteSpace(password) && PasswordPolicy.IsCommonWeakPassword(password))
        {
            return Task.FromResult(IdentityResult.Failed(new IdentityError
            {
                Code = "CommonWeakPassword",
                Description = "Mật khẩu này quá phổ biến hoặc dễ đoán. Vui lòng chọn mật khẩu mạnh hơn."
            }));
        }

        return Task.FromResult(IdentityResult.Success);
    }
}
