import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import axios from 'axios'
import { donationService } from '@/services/donationService'
import { queryKeys } from '@/constants/queryKeys'
import type { CampaignStatus, CampaignStatusAction } from '@/types/donation'

export function useCampaignStatusMutation() {
  const client = useQueryClient()
  const refresh = () => client.invalidateQueries({ queryKey: queryKeys.causes.all })
  return useMutation({
    mutationFn: ({ id, action, status }: { id: number; action: CampaignStatusAction; status: CampaignStatus }) =>
      donationService.changeCampaignStatus(id, action, status),
    onSuccess: refresh,
    onError: error => {
      if (axios.isAxiosError(error) && error.response?.status === 409) return refresh()
    },
  })
}

export function useCampaignStatusHistoryQuery(id: number) {
  return useQuery({
    queryKey: ['causes', 'status-history', id],
    queryFn: ({ signal }) => donationService.getCampaignStatusHistory(id, signal),
  })
}
