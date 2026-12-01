using System.Security.Cryptography;
using System.Text;

namespace GiveAid.Shared.Security;

public static class KeyMaterialHelper
{
    /// <summary>
    /// Giải mã key đối xứng từ Base64, Hex hoặc chuỗi UTF-8 độ dài tối thiểu minBytes.
    /// Đảm bảo trả về đúng 32 bytes khi requireExact32Bytes = true (cho AES-256).
    /// </summary>
    public static byte[] ParseKey(string? rawKey, int minBytes = 32, bool requireExact32Bytes = false)
    {
        if (string.IsNullOrWhiteSpace(rawKey))
        {
            throw new InvalidOperationException("Khóa mật mã không được để trống.");
        }

        var trimmed = rawKey.Trim();
        byte[] bytes;

        if (IsHexString(trimmed) && trimmed.Length >= minBytes * 2 && trimmed.Length % 2 == 0)
        {
            bytes = Convert.FromHexString(trimmed);
        }
        else if (TryFromBase64(trimmed, out var base64Bytes) && base64Bytes.Length >= minBytes)
        {
            bytes = base64Bytes;
        }
        else
        {
            bytes = Encoding.UTF8.GetBytes(trimmed);
        }

        if (bytes.Length < minBytes)
        {
            throw new InvalidOperationException($"Khóa mật mã phải có tối thiểu {minBytes} bytes (hiện có {bytes.Length} bytes).");
        }

        if (requireExact32Bytes && bytes.Length != 32)
        {
            return SHA256.HashData(bytes);
        }

        return bytes;
    }

    private static bool IsHexString(string value)
    {
        foreach (var ch in value)
        {
            var isHex = (ch >= '0' && ch <= '9') ||
                        (ch >= 'a' && ch <= 'f') ||
                        (ch >= 'A' && ch <= 'F');
            if (!isHex)
            {
                return false;
            }
        }

        return value.Length > 0;
    }

    private static bool TryFromBase64(string value, out byte[] bytes)
    {
        try
        {
            bytes = Convert.FromBase64String(value);
            return true;
        }
        catch (FormatException)
        {
            bytes = Array.Empty<byte>();
            return false;
        }
    }
}
