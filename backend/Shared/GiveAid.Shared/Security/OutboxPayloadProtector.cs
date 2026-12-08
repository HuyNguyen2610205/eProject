using System.Security.Cryptography;
using System.Text;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Options;

namespace GiveAid.Shared.Security;

public sealed class OutboxEncryptionOptions
{
    public const string SectionName = "OutboxEncryption";

    public string CurrentKeyId { get; set; } = "outbox-v1";
    public string CurrentKey { get; set; } = string.Empty;
    public Dictionary<string, string> PreviousKeys { get; set; } = new(StringComparer.Ordinal);
}

public interface IOutboxPayloadProtector
{
    string CurrentKeyId { get; }
    string Protect(string plaintext, Guid messageId, string eventType, int payloadVersion = 1);
    string? ProtectOptional(string? plaintext, Guid messageId, string eventType, int payloadVersion = 1);
    string Unprotect(string protectedPayload, Guid messageId, string eventType, int payloadVersion = 1);
    string? UnprotectOptional(string? protectedPayload, Guid messageId, string eventType, int payloadVersion = 1);
}

public sealed class AesGcmOutboxPayloadProtector : IOutboxPayloadProtector
{
    private const int NonceSizeBytes = 12;
    private const int TagSizeBytes = 16;

    private readonly string _currentKeyId;
    private readonly byte[] _currentKey;
    private readonly Dictionary<string, byte[]> _keyring;

    public string CurrentKeyId => _currentKeyId;

    public AesGcmOutboxPayloadProtector(
        IOptions<OutboxEncryptionOptions> options,
        IConfiguration configuration,
        IHostEnvironment? environment = null)
    {
        var opts = options.Value;
        var keyId = !string.IsNullOrWhiteSpace(opts.CurrentKeyId)
            ? opts.CurrentKeyId.Trim()
            : (!string.IsNullOrWhiteSpace(configuration["OUTBOX_ENCRYPTION_KEY_ID"])
                ? configuration["OUTBOX_ENCRYPTION_KEY_ID"]!.Trim()
                : "outbox-v1");

        var rawKey = !string.IsNullOrWhiteSpace(opts.CurrentKey)
            ? opts.CurrentKey
            : configuration["OUTBOX_ENCRYPTION_KEY"];

        if (string.IsNullOrWhiteSpace(rawKey))
        {
            throw new InvalidOperationException(
                "OutboxEncryption:CurrentKey (hoặc OUTBOX_ENCRYPTION_KEY) chưa được cấu hình. Không cho phép khởi chạy không có khóa mã hóa Outbox.");
        }

        _currentKeyId = keyId;
        _currentKey = KeyMaterialHelper.ParseKey(rawKey, minBytes: 32, requireExact32Bytes: true);
        _keyring = new Dictionary<string, byte[]>(StringComparer.Ordinal)
        {
            [_currentKeyId] = _currentKey
        };

        foreach (var kv in opts.PreviousKeys)
        {
            if (!string.IsNullOrWhiteSpace(kv.Key) && !string.IsNullOrWhiteSpace(kv.Value))
            {
                _keyring[kv.Key.Trim()] = KeyMaterialHelper.ParseKey(kv.Value, minBytes: 32, requireExact32Bytes: true);
            }
        }

        var prevEnv = configuration["OUTBOX_ENCRYPTION_PREVIOUS_KEYS"];
        if (!string.IsNullOrWhiteSpace(prevEnv))
        {
            foreach (var entry in prevEnv.Split(';', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
            {
                var idx = entry.IndexOf('=');
                if (idx > 0 && idx < entry.Length - 1)
                {
                    var prevId = entry[..idx].Trim();
                    var prevVal = entry[(idx + 1)..].Trim();
                    if (!string.IsNullOrEmpty(prevId) && !string.IsNullOrEmpty(prevVal))
                    {
                        _keyring[prevId] = KeyMaterialHelper.ParseKey(prevVal, minBytes: 32, requireExact32Bytes: true);
                    }
                }
            }
        }

        _ = environment;
    }

    private AesGcmOutboxPayloadProtector(string currentKeyId, byte[] currentKey, Dictionary<string, byte[]>? previousKeys = null)
    {
        _currentKeyId = currentKeyId;
        _currentKey = currentKey;
        _keyring = new Dictionary<string, byte[]>(StringComparer.Ordinal)
        {
            [currentKeyId] = currentKey
        };
        if (previousKeys != null)
        {
            foreach (var kv in previousKeys)
            {
                _keyring[kv.Key] = kv.Value;
            }
        }
    }

    public static AesGcmOutboxPayloadProtector CreateForTests(
        string? currentKeyRaw = null,
        string currentKeyId = "outbox-v1",
        Dictionary<string, string>? previousKeys = null)
    {
        var currentBytes = string.IsNullOrWhiteSpace(currentKeyRaw)
            ? KeyMaterialHelper.ParseKey("unit-test-fixed-outbox-aes-256-gcm-key-32b", minBytes: 32, requireExact32Bytes: true)
            : KeyMaterialHelper.ParseKey(currentKeyRaw, minBytes: 32, requireExact32Bytes: true);

        Dictionary<string, byte[]>? parsedPrev = null;
        if (previousKeys != null)
        {
            parsedPrev = new Dictionary<string, byte[]>(StringComparer.Ordinal);
            foreach (var kv in previousKeys)
            {
                parsedPrev[kv.Key] = KeyMaterialHelper.ParseKey(kv.Value, minBytes: 32, requireExact32Bytes: true);
            }
        }

        return new AesGcmOutboxPayloadProtector(currentKeyId, currentBytes, parsedPrev);
    }

    public string Protect(string plaintext, Guid messageId, string eventType, int payloadVersion = 1)
    {
        ArgumentNullException.ThrowIfNull(plaintext);
        if (messageId == Guid.Empty)
        {
            throw new ArgumentException("MessageId không được rỗng khi mã hóa AAD cho Outbox.", nameof(messageId));
        }

        var plaintextBytes = Encoding.UTF8.GetBytes(plaintext);
        var nonce = RandomNumberGenerator.GetBytes(NonceSizeBytes);
        var ciphertext = new byte[plaintextBytes.Length];
        var tag = new byte[TagSizeBytes];
        var aad = BuildAad(messageId, eventType, payloadVersion);

        using var aes = new AesGcm(_currentKey, TagSizeBytes);
        aes.Encrypt(nonce, plaintextBytes, ciphertext, tag, aad);

        return $"v{payloadVersion}:{_currentKeyId}:{Convert.ToBase64String(nonce)}:{Convert.ToBase64String(ciphertext)}:{Convert.ToBase64String(tag)}";
    }

    public string? ProtectOptional(string? plaintext, Guid messageId, string eventType, int payloadVersion = 1)
    {
        return string.IsNullOrWhiteSpace(plaintext)
            ? null
            : Protect(plaintext, messageId, eventType, payloadVersion);
    }

    public string Unprotect(string protectedPayload, Guid messageId, string eventType, int payloadVersion = 1)
    {
        if (string.IsNullOrWhiteSpace(protectedPayload))
        {
            throw new CryptographicException("Protected payload không được để trống.");
        }

        if (messageId == Guid.Empty)
        {
            throw new CryptographicException("MessageId không hợp lệ để xác thực AAD.");
        }

        var parts = protectedPayload.Split(':');
        if (parts.Length != 5 || !string.Equals(parts[0], $"v{payloadVersion}", StringComparison.Ordinal))
        {
            throw new CryptographicException("Định dạng ciphertext Outbox không hợp lệ hoặc sai phiên bản.");
        }

        var keyId = parts[1];
        if (!_keyring.TryGetValue(keyId, out var keyBytes))
        {
            throw new CryptographicException($"Không tìm thấy khóa Outbox phù hợp cho KeyId '{keyId}'.");
        }

        byte[] nonce;
        byte[] ciphertext;
        byte[] tag;
        try
        {
            nonce = Convert.FromBase64String(parts[2]);
            ciphertext = Convert.FromBase64String(parts[3]);
            tag = Convert.FromBase64String(parts[4]);
        }
        catch (FormatException ex)
        {
            throw new CryptographicException("Dữ liệu Base64 trong Outbox payload không hợp lệ.", ex);
        }

        if (nonce.Length != NonceSizeBytes || tag.Length != TagSizeBytes)
        {
            throw new CryptographicException("Độ dài nonce hoặc authentication tag không hợp lệ.");
        }

        var plaintextBytes = new byte[ciphertext.Length];
        var aad = BuildAad(messageId, eventType, payloadVersion);

        using var aes = new AesGcm(keyBytes, TagSizeBytes);
        aes.Decrypt(nonce, ciphertext, tag, plaintextBytes, aad);

        return Encoding.UTF8.GetString(plaintextBytes);
    }

    public string? UnprotectOptional(string? protectedPayload, Guid messageId, string eventType, int payloadVersion = 1)
    {
        return string.IsNullOrWhiteSpace(protectedPayload)
            ? null
            : Unprotect(protectedPayload, messageId, eventType, payloadVersion);
    }

    private static byte[] BuildAad(Guid messageId, string eventType, int payloadVersion)
    {
        if (string.IsNullOrWhiteSpace(eventType))
        {
            throw new ArgumentException("EventType không được để trống khi tạo AAD.", nameof(eventType));
        }

        return Encoding.UTF8.GetBytes($"v{payloadVersion}|{eventType.Trim()}|{messageId:D}");
    }
}

public static class OutboxEncryptionServiceCollectionExtensions
{
    public static IServiceCollection AddGiveAidOutboxEncryption(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        services.Configure<OutboxEncryptionOptions>(configuration.GetSection(OutboxEncryptionOptions.SectionName));
        services.AddSingleton<IOutboxPayloadProtector, AesGcmOutboxPayloadProtector>();
        return services;
    }
}
