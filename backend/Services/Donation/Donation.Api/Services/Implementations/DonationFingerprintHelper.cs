using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using Donation.Api.DTOs.Requests;
using Donation.Api.Services.Interfaces;
using GiveAid.Shared.Security;
using Microsoft.Extensions.Options;

namespace Donation.Api.Services.Implementations;

public sealed class DonationSecurityOptions
{
    public const string SectionName = "DonationSecurity";

    public string FingerprintKeyId { get; set; } = "fp-v1";
    public string FingerprintKey { get; set; } = string.Empty;
    public Dictionary<string, string> PreviousKeys { get; set; } = new(StringComparer.Ordinal);
}

public sealed class HmacDonationFingerprintHelper : IDonationFingerprintHelper
{
    private readonly string _currentKeyId;
    private readonly byte[] _currentKey;
    private readonly Dictionary<string, byte[]> _keyring;

    public string CurrentKeyId => _currentKeyId;

    public HmacDonationFingerprintHelper(
        IOptions<DonationSecurityOptions> options,
        IConfiguration configuration,
        IHostEnvironment environment)
    {
        var opts = options.Value;
        var keyId = string.IsNullOrWhiteSpace(opts.FingerprintKeyId)
            ? (configuration["DONATION_FINGERPRINT_KEY_ID"] ?? "fp-v1")
            : opts.FingerprintKeyId.Trim();

        var rawKey = !string.IsNullOrWhiteSpace(opts.FingerprintKey)
            ? opts.FingerprintKey
            : configuration["DONATION_FINGERPRINT_KEY"];

        if (string.IsNullOrWhiteSpace(rawKey))
        {
            if (!environment.IsDevelopment())
            {
                throw new InvalidOperationException(
                    "DonationSecurity:FingerprintKey (hoặc DONATION_FINGERPRINT_KEY) bắt buộc phải được cấu hình ngoài Development.");
            }

            // Chỉ tạo khóa tạm trong Development nếu chưa thiết lập qua .env / start.ps1
            rawKey = configuration["JwtOptions:Secret"];
            if (string.IsNullOrWhiteSpace(rawKey))
            {
                throw new InvalidOperationException("DONATION_FINGERPRINT_KEY chưa được cấu hình.");
            }
        }

        _currentKeyId = keyId;
        _currentKey = KeyMaterialHelper.ParseKey(rawKey, minBytes: 32);
        _keyring = new Dictionary<string, byte[]>(StringComparer.Ordinal)
        {
            [_currentKeyId] = _currentKey
        };

        foreach (var kv in opts.PreviousKeys)
        {
            if (!string.IsNullOrWhiteSpace(kv.Key) && !string.IsNullOrWhiteSpace(kv.Value))
            {
                _keyring[kv.Key.Trim()] = KeyMaterialHelper.ParseKey(kv.Value, minBytes: 32);
            }
        }

        var prevEnv = configuration["DONATION_FINGERPRINT_PREVIOUS_KEYS"];
        if (!string.IsNullOrWhiteSpace(prevEnv))
        {
            foreach (var entry in prevEnv.Split(';', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
            {
                var idx = entry.IndexOf('=');
                if (idx > 0 && idx < entry.Length - 1)
                {
                    var kId = entry[..idx].Trim();
                    var kVal = entry[(idx + 1)..].Trim();
                    if (!string.IsNullOrEmpty(kId) && !string.IsNullOrEmpty(kVal))
                    {
                        _keyring[kId] = KeyMaterialHelper.ParseKey(kVal, minBytes: 32);
                    }
                }
            }
        }
    }

    private HmacDonationFingerprintHelper(string keyId, byte[] key)
    {
        _currentKeyId = keyId;
        _currentKey = key;
        _keyring = new Dictionary<string, byte[]>(StringComparer.Ordinal) { [keyId] = key };
    }

    public static HmacDonationFingerprintHelper CreateForTests(string? rawKey = null, string keyId = "fp-test")
    {
        var bytes = string.IsNullOrWhiteSpace(rawKey)
            ? RandomNumberGenerator.GetBytes(32)
            : KeyMaterialHelper.ParseKey(rawKey, minBytes: 32);
        return new HmacDonationFingerprintHelper(keyId, bytes);
    }

    public (string KeyId, string FingerprintHex) Compute(DonateRequest request, string paymentMethod, string cardLastFour)
    {
        var canonical = CanonicalizePayload(request, paymentMethod, cardLastFour, _currentKey);
        var hex = ComputeHmacHex(_currentKey, canonical);
        return (_currentKeyId, hex);
    }

    public bool Verify(DonateRequest request, string paymentMethod, string cardLastFour, string? storedKeyId, string? storedFingerprintHex)
    {
        if (string.IsNullOrWhiteSpace(storedFingerprintHex))
        {
            return false;
        }

        var keyIdToUse = string.IsNullOrWhiteSpace(storedKeyId) ? _currentKeyId : storedKeyId.Trim();
        if (!_keyring.TryGetValue(keyIdToUse, out var keyBytes))
        {
            return false;
        }

        var canonical = CanonicalizePayload(request, paymentMethod, cardLastFour, keyBytes);
        var expectedHex = ComputeHmacHex(keyBytes, canonical);

        var a = Encoding.UTF8.GetBytes(expectedHex);
        var b = Encoding.UTF8.GetBytes(storedFingerprintHex.Trim().ToLowerInvariant());
        return a.Length == b.Length && CryptographicOperations.FixedTimeEquals(a, b);
    }

    internal static string CanonicalizePayload(
        DonateRequest request,
        string paymentMethod,
        string cardLastFour,
        byte[]? cardDigestKey = null)
    {
        // Canonical string cố định thứ tự (v2) và invariant culture; không bao gồm full PAN hay CVV dạng plaintext.
        // Khi có secret key trong RAM, tạo digest ngắn định danh thẻ giả lập để phân biệt 2 thẻ khác nhau cùng 4 số cuối.
        var cleanCard = CardValidationHelper.NormalizeCardDigits(request.CardNumber);
        var cardTokenDigest = cardDigestKey != null && !string.IsNullOrEmpty(cleanCard)
            ? ComputeHmacHex(cardDigestKey, $"card:{cleanCard}")[..16]
            : string.Empty;

        return string.Join('|',
            "v2",
            request.CauseId.ToString(CultureInfo.InvariantCulture),
            request.Amount.ToString("0.00", CultureInfo.InvariantCulture),
            request.CoverProcessingFee ? "1" : "0",
            request.IsAnonymous ? "1" : "0",
            (request.Frequency ?? "OneTime").Trim().ToLowerInvariant(),
            (request.DonorName ?? string.Empty).Trim(),
            (request.DonorEmail ?? string.Empty).Trim().ToLowerInvariant(),
            (request.DonorPhone ?? string.Empty).Trim(),
            (request.Notes ?? string.Empty).Trim(),
            (paymentMethod ?? string.Empty).Trim().ToLowerInvariant(),
            (cardLastFour ?? string.Empty).Trim(),
            request.SimulateFailure ? "1" : "0",
            cardTokenDigest);
    }

    private static string ComputeHmacHex(byte[] key, string canonicalPayload)
    {
        using var hmac = new HMACSHA256(key);
        var mac = hmac.ComputeHash(Encoding.UTF8.GetBytes(canonicalPayload));
        return Convert.ToHexString(mac).ToLowerInvariant();
    }
}
