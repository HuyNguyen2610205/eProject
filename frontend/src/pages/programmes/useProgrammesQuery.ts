import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { contentService } from '@/services/contentService'
import { queryKeys } from '@/constants/queryKeys'
import { ProgrammeRequest, RegisterProgrammeRequest } from '@/types/content'

export function useProgrammesQuery(params?: {
  featuredOnly?: boolean
  status?: string
  includeInactive?: boolean
  page?: number
  pageSize?: number
}) {
  return useQuery({
    queryKey: queryKeys.programmes.all(params),
    queryFn: async () => {
      const res = await contentService.getProgrammes(params)
      if (!res.success || !res.data) {
        throw new Error(res.message || 'Không thể tải danh sách chương trình')
      }
      return res.data.map(programme =>
        programme.status?.toLowerCase() === 'active' ? { ...programme, status: 'Ongoing' } : programme
      )
    },
  })
}

export function useProgrammeRegistrationsQuery(programmeId: number | null) {
  return useQuery({
    queryKey: queryKeys.programmes.registrations(programmeId ?? 0),
    queryFn: async () => {
      if (!programmeId) return []
      const res = await contentService.getProgrammeRegistrations(programmeId)
      if (!res.success || !res.data) {
        throw new Error(res.message || 'Không thể tải danh sách đăng ký')
      }
      return res.data
    },
    enabled: Boolean(programmeId),
  })
}

export function useMyRegistrationsQuery(userId: string | undefined) {
  return useQuery({
    queryKey: ['programmes', 'my-registrations', userId],
    meta: { accountScoped: true },
    queryFn: async ({ signal }) => {
      const res = await contentService.getMyRegistrations(signal)
      if (!res.success || !res.data) {
        throw new Error(res.message || 'Không thể tải danh sách hoạt động đã đăng ký')
      }
      return res.data
    },
    enabled: Boolean(userId),
  })
}

export function useCreateProgrammeMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: ProgrammeRequest) => contentService.createProgramme(data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['programmes'] })
    },
  })
}

export function useUpdateProgrammeMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: ProgrammeRequest }) =>
      contentService.updateProgramme(id, data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['programmes'] })
    },
  })
}

export function useDeleteProgrammeMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => contentService.deleteProgramme(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['programmes'] })
    },
  })
}

export function useRegisterProgrammeMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      programmeId,
      data,
    }: {
      programmeId: number
      data: RegisterProgrammeRequest
    }) => contentService.registerProgramme(programmeId, data),
    onSuccess: (_, variables) => {
      void queryClient.invalidateQueries({ queryKey: ['programmes'] })
      void queryClient.invalidateQueries({
        queryKey: queryKeys.programmes.registrations(variables.programmeId),
      })
    },
  })
}

export function useApproveRegistrationMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      registrationId,
      programmeId: _programmeId,
    }: {
      registrationId: number
      programmeId: number
    }) => contentService.approveProgrammeRegistration(registrationId),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ['programmes'] })
    },
  })
}

export function useRejectRegistrationMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      registrationId,
      programmeId: _programmeId,
      rejectionReason,
    }: {
      registrationId: number
      programmeId: number
      rejectionReason?: string
    }) => contentService.rejectProgrammeRegistration(registrationId, rejectionReason),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ['programmes'] })
    },
  })
}
