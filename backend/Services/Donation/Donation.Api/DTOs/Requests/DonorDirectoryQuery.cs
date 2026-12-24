using System.ComponentModel.DataAnnotations;

namespace Donation.Api.DTOs.Requests;

public sealed class DonorDirectoryQuery
{
    [Range(1, 10_000_000)]
    public int Page { get; init; } = 1;

    [Range(1, 100)]
    public int PageSize { get; init; } = 15;

    [StringLength(256)]
    public string? Search { get; init; }

    [RegularExpression("Gold|Silver|Bronze|Supporter")]
    public string? Tier { get; init; }

    [AllowedValues(null, 30, 90)]
    public int? Days { get; init; }
}
