import { useQuery } from '@tanstack/react-query'
import { donationService } from '@/services/donationService'
import { queryKeys } from '@/constants/queryKeys'
import { DonorDirectoryParams } from '@/types/donation'

export function useDonorDirectoryQuery(params: DonorDirectoryParams) {
  return useQuery({
    queryKey: queryKeys.donations.donors(params),
    queryFn: ({ signal }) => donationService.getDonors(params, signal),
  })
}

export function useDonorGiftsQuery(id: string, page: number) {
  return useQuery({
    queryKey: queryKeys.donations.donorGifts(id, page),
    queryFn: ({ signal }) => donationService.getDonorGifts(id, page, signal),
    enabled: Boolean(id),
  })
}
