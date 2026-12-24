import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { donationService } from '@/services/donationService'
import { queryKeys } from '@/constants/queryKeys'
import { DonateRequest } from '@/types/donation'

export function usePhilanthropistImpactQuery(userId?: string) {
  return useQuery({
    queryKey: queryKeys.philanthropist.impact(userId),
    meta: { accountScoped: true },
    queryFn: async ({ signal }) => {
      const { success, data, message } = await donationService.getPhilanthropistImpactSummary(signal)
      if (
        !success || !data || !data.certificateCode?.trim() ||
        ![data.totalDonatedAmount, data.successfulDonationsCount, data.estimatedMealsDelivered,
          data.estimatedChildrenSupported, data.sponsoredCampaignsCount].every(Number.isFinite)
      ) {
        throw new Error(message || 'Invalid impact summary')
      }
      return data
    },
    retry: false,
    staleTime: 0,
    gcTime: 0,
  })
}

export const HISTORY_PAGE_SIZE = 20

export function useMyDonationHistoryQuery(userId: string | undefined, page: number) {
  return useQuery({
    queryKey: ['donations', 'my-history', userId, page],
    meta: { accountScoped: true },
    queryFn: async ({ signal }) => {
      const res = await donationService.getMyDonationHistory(page, HISTORY_PAGE_SIZE, signal)
      if (!res.success || !Array.isArray(res.data) || !res.summary) {
        throw new Error(res.message || 'Missing donation history')
      }
      const { totalAmount, receiptCount, totalCount, campaignCount } = res.summary
      if (![totalAmount, receiptCount, totalCount, campaignCount].every(Number.isFinite)) {
        throw new Error('Incomplete donation totals')
      }
      return { items: res.data, summary: res.summary }
    },
    enabled: Boolean(userId),
    retry: false,
    staleTime: 0,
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
