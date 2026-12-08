import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { adminService, GetUsersParams } from '@/services/adminService'
import { contentService } from '@/services/contentService'
import { queryKeys } from '@/constants/queryKeys'
import { ReplyQueryRequest } from '@/types/content'

export function useAdminUsersQuery(params: GetUsersParams = {}) {
  return useQuery({
    queryKey: queryKeys.users.list(params),
    queryFn: async () => {
      const res = await adminService.getUsers(params)
      if (!res.success || !res.data) {
        throw new Error(res.message || 'Không thể tải danh sách thành viên')
      }
      return res.data
    },
    placeholderData: keepPreviousData,
  })
}

export function useLockUserMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, days }: { id: string; days?: number }) => adminService.lockUser(id, days),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['users'] }),
  })
}

export function useUnlockUserMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => adminService.unlockUser(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['users'] }),
  })
}

export function useAdminQueriesQuery() {
  return useQuery({
    queryKey: queryKeys.queries.all(),
    queryFn: async () => {
      const res = await contentService.getAdminQueries()
      if (!res.success || !res.data) {
        throw new Error(res.message || 'Không thể tải danh sách thắc mắc')
      }
      return res.data
    },
  })
}

export function useReplyQueryMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: ReplyQueryRequest }) =>
      contentService.replyQuery(id, data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.queries.all() })
    },
  })
}

export function useReopenQueryMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, reason }: { id: number; reason?: string }) =>
      contentService.reopenQuery(id, reason),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.queries.all() })
    },
  })
}
