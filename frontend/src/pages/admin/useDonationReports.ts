import { useQuery } from '@tanstack/react-query'
import { donationService } from '@/services/donationService'
import { queryKeys } from '@/constants/queryKeys'

export function useDailyDonationTotalsQuery() {
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
  return useQuery({
    queryKey: queryKeys.donations.trends(timeZone),
    queryFn: ({ signal }) => donationService.getDailyDonationTotals(timeZone, signal),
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

export function useAdminLedgerQuery(params: { status?: string; page: number; pageSize: number }) {
  return useQuery({
    queryKey: ['donations', 'ledger', params],
    queryFn: async () => {
      const res = await donationService.getAllDonations(params)
      if (!res.success || !res.data) throw new Error(res.message)
      return { items: res.data, hasNextPage: res.hasNextPage }
    },
  })
}

export function useAdminReceiptQuery(id: string | null) {
  return useQuery({
    queryKey: ['donations', 'receipt', id],
    queryFn: ({ signal }) => donationService.getAdminReceipt(id!, signal),
    enabled: Boolean(id),
    retry: false,
  })
}
