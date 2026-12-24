import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { contentService } from '@/services/contentService'
import { queryKeys } from '@/constants/queryKeys'
import {
  PartnerRequest,
  NgoRequest,
  GalleryRequest,
  AboutPageUpdateRequest,
  ContactQueryRequest,
} from '@/types/content'

// ========== PARTNERS ==========
export function usePartnersQuery(includeInactive = false) {
  return useQuery({
    queryKey: [...queryKeys.content.partners, { includeInactive }],
    queryFn: async () => {
      const res = await contentService.getPartners(includeInactive)
      if (!res.success || !res.data) {
        throw new Error(res.message || 'Không thể tải danh sách đối tác')
      }
      return res.data
    },
  })
}

export function useCreatePartnerMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: PartnerRequest) => contentService.createPartner(data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.content.partners })
    },
  })
}

export function useUpdatePartnerMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: PartnerRequest }) =>
      contentService.updatePartner(id, data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.content.partners })
    },
  })
}

export function useDeletePartnerMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => contentService.deletePartner(id),
    onSuccess: (response) => {
      if (!response.success) return
      void queryClient.invalidateQueries({ queryKey: queryKeys.content.partners })
    },
  })
}

// ========== NGOS ==========
export function useNgosQuery(includeInactive = false) {
  return useQuery({
    queryKey: includeInactive ? [...queryKeys.content.ngos, { includeInactive: true }] : queryKeys.content.ngos,
    queryFn: async () => {
      const res = await contentService.getNgos(includeInactive)
      if (!res.success || !res.data) {
        throw new Error(res.message || 'Không thể tải danh sách NGO')
      }
      return res.data
    },
  })
}

export function useCreateNgoMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: NgoRequest) => contentService.createNgo(data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.content.ngos })
    },
  })
}

export function useUpdateNgoMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: NgoRequest }) =>
      contentService.updateNgo(id, data),
    onSuccess: (response) => {
      if (!response.success) return
      void queryClient.invalidateQueries({ queryKey: queryKeys.content.ngos })
      void queryClient.invalidateQueries({ queryKey: ['programmes'] })
    },
  })
}

export function useToggleNgoStatusMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => contentService.toggleNgoStatus(id),
    onSuccess: (response) => {
      if (!response.success) return
      void queryClient.invalidateQueries({ queryKey: queryKeys.content.ngos })
      void queryClient.invalidateQueries({ queryKey: ['programmes'] })
    },
  })
}

// ========== GALLERY ==========
export function useGalleriesQuery() {
  return useQuery({
    queryKey: queryKeys.content.galleries,
    queryFn: async () => {
      const res = await contentService.getGalleries()
      if (!res.success || !res.data) {
        throw new Error(res.message || 'Không thể tải thư viện ảnh')
      }
      return res.data
    },
  })
}

export function useCreateGalleryMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: GalleryRequest) => contentService.createGallery(data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.content.galleries })
    },
  })
}

export function useDeleteGalleryMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => contentService.deleteGallery(id),
    onSuccess: (response) => {
      if (!response.success) return
      void queryClient.invalidateQueries({ queryKey: queryKeys.content.galleries })
    },
  })
}

// ========== ABOUT CMS ==========
export function useAboutPagesQuery(forAdmin = false) {
  return useQuery({
    queryKey: [...queryKeys.content.aboutPages, { forAdmin }],
    queryFn: async () => {
      const res = await contentService.getAllAboutPages(forAdmin)
      if (!res.success || !res.data) {
        throw new Error(res.message || 'Không thể tải danh sách trang About')
      }
      return res.data
    },
  })
}

export function useAboutPageQuery(slug: string | undefined) {
  return useQuery({
    queryKey: queryKeys.content.aboutPage(slug ?? ''),
    queryFn: async () => {
      if (!slug) return null
      const res = await contentService.getAboutPage(slug)
      if (!res.success || !res.data) {
        throw new Error(res.message || 'Không tìm thấy nội dung trang')
      }
      return res.data
    },
    enabled: Boolean(slug),
    retry: false,
    refetchOnReconnect: false,
    // Let an offline request fail visibly so the visitor can retry it.
    networkMode: 'always',
  })
}

export function useUpdateAboutPageMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ slug, data }: { slug: string; data: AboutPageUpdateRequest }) =>
      contentService.updateAboutPage(slug, data),
    onSuccess: (_, variables) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.content.aboutPages })
      void queryClient.invalidateQueries({
        queryKey: queryKeys.content.aboutPage(variables.slug),
      })
    },
  })
}

// ========== HELP CENTRE / QUERIES ==========
export function useSubmitQueryMutation() {
  return useMutation({
    mutationFn: (data: ContactQueryRequest) => contentService.submitQuery(data),
  })
}
