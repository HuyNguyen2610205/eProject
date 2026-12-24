namespace Donation.Api.DTOs.Responses;

public sealed class DonationLedgerResponse : ApiResponse<List<DonationResponse>>
{
    public bool HasNextPage { get; set; }
}
