import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { donationService, CauseRequest } from '@/services/donationService'
import { queryKeys } from '@/constants/queryKeys'

export function useCauseDetailQuery(idOrSlug: string | number | undefined) {
  return useQuery({
    queryKey: queryKeys.causes.detail(idOrSlug ?? ''),
    queryFn: async () => {
      if (!idOrSlug) return null
      const res = await donationService.getCauseByIdOrSlug(idOrSlug)
      if (!res.success || !res.data) {
        throw new Error(res.message || 'Không tìm thấy mục tiêu quyên góp')
      }
      return res.data
    },
    enabled: Boolean(idOrSlug),
  })
}

export function useAdminCauseDetailQuery(idOrSlug: string | number | undefined) {
  return useQuery({
    queryKey: ['causes', 'admin-detail', idOrSlug ?? ''],
    queryFn: async () => {
      if (!idOrSlug) return null
      const res = await donationService.getAdminCampaignByIdOrSlug(idOrSlug)
      if (!res.success || !res.data) {
        throw new Error(res.message || 'Không tìm thấy chiến dịch')
      }
      return res.data
    },
    enabled: Boolean(idOrSlug),
  })
}

export function useMyCampaignsQuery(userId: string | undefined) {
  return useQuery({
    queryKey: ['causes', 'my', userId],
    meta: { accountScoped: true },
    queryFn: async ({ signal }) => {
      const res = await donationService.getMyCampaigns(signal)
      if (!res.success || !res.data) {
        throw new Error(res.message || 'Không thể tải danh sách chiến dịch của bạn')
      }
      return res.data
    },
    enabled: Boolean(userId),
  })
}

export function useCreateCauseMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: CauseRequest) => donationService.createCause(data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.causes.all })
    },
  })
}

export function useUpdateCauseMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: CauseRequest }) =>
      donationService.updateCause(id, data),
    onSuccess: (_, variables) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.causes.all })
      void queryClient.invalidateQueries({ queryKey: queryKeys.causes.detail(variables.id) })
    },
  })
}

export function useApproveCampaignMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => donationService.approveCampaign(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.causes.all })
    },
  })
}

export function useRejectCampaignMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => donationService.rejectCampaign(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.causes.all })
    },
  })
}

export function useSubmitCampaignForApprovalMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => donationService.submitCampaignForApproval(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['causes', 'my'] })
      void queryClient.invalidateQueries({ queryKey: queryKeys.causes.all })
    },
  })
}
