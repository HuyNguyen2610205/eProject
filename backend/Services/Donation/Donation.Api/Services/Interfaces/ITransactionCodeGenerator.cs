using System.Security.Cryptography;

namespace Donation.Api.Services.Interfaces;

public interface ITransactionCodeGenerator
{
    string Generate();
}

public class RandomTransactionCodeGenerator : ITransactionCodeGenerator
{
    public string Generate()
    {
        var datePart = DateTime.UtcNow.ToString("yyyyMMdd");
        var randomNum = RandomNumberGenerator.GetInt32(100000, 999999);
        return $"GD-{datePart}-{randomNum}";
    }
}
