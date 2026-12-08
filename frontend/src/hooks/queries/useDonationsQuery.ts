import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { donationService } from '@/services/donationService'
import { queryKeys } from '@/constants/queryKeys'
import { DonateRequest, DonorDirectoryParams } from '@/types/donation'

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

export function useAdminStatsQuery() {
  return useQuery({
    queryKey: queryKeys.donations.stats,
    queryFn: async () => {
      const res = await donationService.getAdminStats()
      if (!res.success || !res.data) {
        throw new Error(res.message || 'Không thể tải thống kê quyên góp')
      }
      return res.data
    },
  })
}

export function useAdminDonationsQuery(params?: {
  status?: string
  causeId?: number
  page?: number
  pageSize?: number
}) {
  return useQuery({
    queryKey: queryKeys.donations.all(params),
    queryFn: async () => {
      const res = await donationService.getAllDonations(params)
      if (!res.success || !res.data) {
        throw new Error(res.message || 'Không thể tải danh sách quyên góp')
      }
      return res.data
    },
  })
}

export function useMyDonationHistoryQuery(enabled = true) {
  return useQuery({
    queryKey: ['donations', 'my-history'],
    queryFn: async () => {
      const res = await donationService.getMyDonationHistory()
      if (!res.success || !res.data) {
        throw new Error(res.message || 'Không thể tải lịch sử quyên góp')
      }
      return res.data
    },
    enabled,
  })
}

export function useTrackDonationQuery(transactionCode: string, token?: string, enabled = false) {
  return useQuery({
    queryKey: ['donations', 'track', transactionCode, token ?? null],
    queryFn: async () => {
      const res = await donationService.trackDonation(transactionCode, token)
      if (!res.success || !res.data) {
        throw new Error(res.message || 'Không tìm thấy giao dịch quyên góp')
      }
      return res.data
    },
    enabled: Boolean(transactionCode) && enabled,
  })
}

export function useDonateMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: DonateRequest) => donationService.donate(data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.causes.all })
      void queryClient.invalidateQueries({ queryKey: queryKeys.donations.stats })
      void queryClient.invalidateQueries({ queryKey: ['donations'] })
    },
  })
}
