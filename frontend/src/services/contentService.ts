import { apiClient } from './apiClient'
import { ApiResponse } from '@/types/api'
import {
  Ngo,
  NgoRequest,
  Programme,
  ProgrammeRegistration,
  RegisterProgrammeRequest,
  ProgrammeRequest,
  ContactQueryRequest,
  QueryResponse,
  QueryInboxPage,
  QueryInboxParams,
  ReplyQueryRequest,
  Partner,
  PartnerRequest,
  GalleryItem,
  GalleryRequest,
  AboutPageContent,
  AboutPageUpdateRequest,
} from '@/types/content'

export const contentService = {
  /**
   * Lấy danh sách các tổ chức NGO đối tác
   */
  async getNgos(includeInactive = false): Promise<ApiResponse<Ngo[]>> {
    const response = await apiClient.get<ApiResponse<Ngo[]>>(
      '/content/ngos',
      includeInactive ? { params: { includeInactive: true } } : undefined
    )
    return response.data
  },

  /**
   * Lấy danh sách các chương trình thiện nguyện
   */
  async getProgrammes(params?: {
    featuredOnly?: boolean
    status?: string
    page?: number
    pageSize?: number
    includeInactive?: boolean
  }): Promise<ApiResponse<Programme[]>> {
    const response = await apiClient.get<ApiResponse<Programme[]>>('/content/programmes', {
      params,
    })
    return response.data
  },

  /**
   * Gửi câu hỏi / yêu cầu hỗ trợ đến Help Centre
   */
  async submitQuery(data: ContactQueryRequest): Promise<ApiResponse<unknown>> {
    const response = await apiClient.post<ApiResponse<unknown>>('/content/queries', data)
    return response.data
  },

  /**
   * Đăng ký tham gia một chương trình thiện nguyện (FR-20)
   */
  async registerProgramme(
    programmeId: number,
    data: RegisterProgrammeRequest
  ): Promise<ApiResponse<ProgrammeRegistration>> {
    const response = await apiClient.post<ApiResponse<ProgrammeRegistration>>(
      `/content/programmes/${programmeId}/register`,
      data
    )
    return response.data
  },

  /**
   * Danh sách sự kiện người dùng hiện hành đã đăng ký tham gia (FR-20, yêu cầu đăng nhập)
   */
  async getMyRegistrations(signal?: AbortSignal): Promise<ApiResponse<ProgrammeRegistration[]>> {
    const response = await apiClient.get<ApiResponse<ProgrammeRegistration[]>>(
      '/content/programmes/my-registrations', { signal }
    )
    return response.data
  },

  // ==================== About CMS (FR-04) ====================

  /**
   * Danh sách trang About Us theo quyền hiển thị
   */
  async getAllAboutPages(forAdmin = false): Promise<ApiResponse<AboutPageContent[]>> {
    const response = await apiClient.get<ApiResponse<AboutPageContent[]>>(forAdmin ? '/content/about/admin' : '/content/about')
    return response.data
  },

  /**
   * Lấy nội dung một trang con About Us theo slug (công khai)
   */
  async getAboutPage(slug: string): Promise<ApiResponse<AboutPageContent>> {
    const response = await apiClient.get<ApiResponse<AboutPageContent>>(`/content/about/${encodeURIComponent(slug)}`, { timeout: 15_000 })
    return response.data
  },

  /**
   * Admin soạn nội dung trang con About Us (FR-04, AC-03)
   */
  async updateAboutPage(
    slug: string,
    data: AboutPageUpdateRequest
  ): Promise<ApiResponse<AboutPageContent>> {
    const response = await apiClient.put<ApiResponse<AboutPageContent>>(
      `/content/about/${slug}`,
      data
    )
    return response.data
  },

  // ==================== Help Centre / Queries (FR-06, FR-11, FR-24) ====================

  /**
   * Admin: toàn bộ câu hỏi độc giả gửi lên
   */
  async getQueryInbox(params: QueryInboxParams, signal?: AbortSignal): Promise<QueryInboxPage> {
    const { data } = await apiClient.get<ApiResponse<QueryInboxPage>>('/content/queries/admin/inbox', { params, signal })
    if (!data.success || !data.data) throw new Error(data.message)
    return data.data
  },

  async getAdminQueries(): Promise<ApiResponse<QueryResponse[]>> {
    const response = await apiClient.get<ApiResponse<QueryResponse[]>>('/content/queries/admin/all')
    return response.data
  },

  /**
   * Admin: trả lời câu hỏi — hệ thống tự gửi email phản hồi cho độc giả
   */
  async replyQuery(id: number, data: ReplyQueryRequest): Promise<ApiResponse<QueryResponse>> {
    const response = await apiClient.post<ApiResponse<QueryResponse>>(
      `/content/queries/${id}/reply`,
      data
    )
    return response.data
  },

  /**
   * Admin: mở lại câu hỏi đã giải quyết (Resolved -> InProgress, xóa ResolvedAt)
   */
  async reopenQuery(id: number, reason?: string): Promise<ApiResponse<QueryResponse>> {
    const response = await apiClient.put<ApiResponse<QueryResponse>>(
      `/content/queries/${id}/reopen`,
      reason ? { reason } : {}
    )
    return response.data
  },

  // ==================== Partners (FR-05) ====================

  /**
   * Danh sách đối tác tài trợ (công khai)
   */
  async getPartners(includeInactive = false): Promise<ApiResponse<Partner[]>> {
    const response = await apiClient.get<ApiResponse<Partner[]>>(
      '/content/partners',
      includeInactive ? { params: { includeInactive: true } } : undefined
    )
    return response.data
  },

  async createPartner(data: PartnerRequest): Promise<ApiResponse<Partner>> {
    const response = await apiClient.post<ApiResponse<Partner>>('/content/partners', data)
    return response.data
  },

  async updatePartner(id: number, data: PartnerRequest): Promise<ApiResponse<Partner>> {
    const response = await apiClient.put<ApiResponse<Partner>>(`/content/partners/${id}`, data)
    return response.data
  },

  async deletePartner(id: number): Promise<ApiResponse<unknown>> {
    const response = await apiClient.delete<ApiResponse<unknown>>(`/content/partners/${id}`)
    return response.data
  },

  // ==================== Gallery (FR-12) ====================

  /**
   * Thư viện ảnh chương trình (công khai)
   */
  async getGalleries(): Promise<ApiResponse<GalleryItem[]>> {
    const response = await apiClient.get<ApiResponse<GalleryItem[]>>('/content/galleries')
    return response.data
  },

  async createGallery(data: GalleryRequest): Promise<ApiResponse<GalleryItem>> {
    const response = await apiClient.post<ApiResponse<GalleryItem>>('/content/galleries', data)
    return response.data
  },

  async deleteGallery(id: number): Promise<ApiResponse<unknown>> {
    const response = await apiClient.delete<ApiResponse<unknown>>(`/content/galleries/${id}`)
    return response.data
  },

  // ==================== NGOs (FR-09) ====================

  async createNgo(data: NgoRequest): Promise<ApiResponse<Ngo>> {
    const response = await apiClient.post<ApiResponse<Ngo>>('/content/ngos', data)
    return response.data
  },

  async updateNgo(id: number, data: NgoRequest): Promise<ApiResponse<Ngo>> {
    const response = await apiClient.put<ApiResponse<Ngo>>(`/content/ngos/${id}`, data)
    return response.data
  },

  /**
   * Bật / tắt hiển thị tổ chức NGO
   */
  async toggleNgoStatus(id: number): Promise<ApiResponse<Ngo>> {
    const response = await apiClient.patch<ApiResponse<Ngo>>(`/content/ngos/${id}/toggle-status`)
    return response.data
  },

  // ==================== Programmes (FR-10, FR-20, FR-21) ====================

  async createProgramme(data: ProgrammeRequest): Promise<ApiResponse<Programme>> {
    const response = await apiClient.post<ApiResponse<Programme>>('/content/programmes', data)
    return response.data
  },

  async updateProgramme(id: number, data: ProgrammeRequest): Promise<ApiResponse<Programme>> {
    const response = await apiClient.put<ApiResponse<Programme>>(
      `/content/programmes/${id}`,
      data
    )
    return response.data
  },

  async deleteProgramme(id: number): Promise<ApiResponse<unknown>> {
    const response = await apiClient.delete<ApiResponse<unknown>>(`/content/programmes/${id}`)
    return response.data
  },

  /**
   * Admin: danh sách người đã đăng ký tham gia một chương trình
   */
  async getProgrammeRegistrations(id: number): Promise<ApiResponse<ProgrammeRegistration[]>> {
    const response = await apiClient.get<ApiResponse<ProgrammeRegistration[]>>(
      `/content/programmes/${id}/registrations`
    )
    return response.data
  },

  /**
   * Admin: phê duyệt đơn đăng ký tình nguyện viên
   */
  async approveProgrammeRegistration(registrationId: number): Promise<ApiResponse<ProgrammeRegistration>> {
    const response = await apiClient.put<ApiResponse<ProgrammeRegistration>>(
      `/content/programmes/registrations/${registrationId}/approve`
    )
    return response.data
  },

  /**
   * Admin: từ chối đơn đăng ký tình nguyện viên (kèm lý do tùy chọn)
   */
  async rejectProgrammeRegistration(
    registrationId: number,
    rejectionReason?: string
  ): Promise<ApiResponse<ProgrammeRegistration>> {
    const response = await apiClient.put<ApiResponse<ProgrammeRegistration>>(
      `/content/programmes/registrations/${registrationId}/reject`,
      rejectionReason ? { rejectionReason } : {}
    )
    return response.data
  },
}
