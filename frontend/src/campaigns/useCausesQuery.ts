import { useQuery } from '@tanstack/react-query'
import { donationService } from '@/services/donationService'
import { queryKeys } from '@/constants/queryKeys'

export function useCausesQuery(includeInactive = false) {
  const query = useQuery({
    queryKey: includeInactive ? queryKeys.causes.all : queryKeys.causes.active,
    queryFn: async () => {
      const res = await donationService.getAllCauses(includeInactive)
      if (!res.success || !res.data) {
        throw new Error(res.message || 'Không thể tải danh sách mục tiêu quyên góp')
      }
      return { items: res.data, distinctDonors: res.distinctDonors }
    },
  })
  return { ...query, data: query.data?.items, distinctDonors: query.data?.distinctDonors }
}
