using System.Globalization;
using System.Text.RegularExpressions;

namespace Donation.Api.Services.Implementations;

public static partial class CardValidationHelper
{
    public static string NormalizeCardDigits(string? cardNumber)
    {
        if (string.IsNullOrWhiteSpace(cardNumber))
        {
            return string.Empty;
        }

        return cardNumber.Trim().Replace(" ", string.Empty).Replace("-", string.Empty);
    }

    public static bool IsValidLuhn(string? cardNumber)
    {
        var digits = NormalizeCardDigits(cardNumber);
        if (digits.Length != 16)
        {
            return false;
        }

        var sum = 0;
        var doubleDigit = false;
        for (var i = digits.Length - 1; i >= 0; i--)
        {
            var ch = digits[i];
            if (ch < '0' || ch > '9')
            {
                return false;
            }

            var d = ch - '0';
            if (doubleDigit)
            {
                d *= 2;
                if (d > 9)
                {
                    d -= 9;
                }
            }

            sum += d;
            doubleDigit = !doubleDigit;
        }

        return sum % 10 == 0;
    }

    public static bool IsValidExpiryDate(string? expiryDate, DateTime? utcNow = null)
    {
        if (string.IsNullOrWhiteSpace(expiryDate))
        {
            return false;
        }

        var match = ExpiryRegex().Match(expiryDate.Trim());
        if (!match.Success)
        {
            return false;
        }

        if (!int.TryParse(match.Groups[1].Value, NumberStyles.None, CultureInfo.InvariantCulture, out var month) ||
            !int.TryParse(match.Groups[2].Value, NumberStyles.None, CultureInfo.InvariantCulture, out var twoDigitYear))
        {
            return false;
        }

        var year = 2000 + twoDigitYear;
        var daysInMonth = DateTime.DaysInMonth(year, month);
        var cardExpiryEndUtc = new DateTime(year, month, daysInMonth, 23, 59, 59, DateTimeKind.Utc);

        return cardExpiryEndUtc >= (utcNow ?? DateTime.UtcNow);
    }

    public static bool IsValidCvv(string? cvv)
    {
        if (string.IsNullOrWhiteSpace(cvv))
        {
            return false;
        }

        var trimmed = cvv.Trim();
        if (trimmed.Length is < 3 or > 4)
        {
            return false;
        }

        foreach (var ch in trimmed)
        {
            if (ch < '0' || ch > '9')
            {
                return false;
            }
        }

        return true;
    }

    [GeneratedRegex(@"^(0[1-9]|1[0-2])\/?([0-9]{2})$")]
    private static partial Regex ExpiryRegex();
}
