import { apiClient } from './apiClient'
import { ApiResponse } from '@/types/api'
import { PagedResponse } from '@/types/admin'
import {
  Cause,
  CampaignStatus,
  CampaignStatusAction,
  CampaignStatusHistoryItem,
  DonateRequest,
  DonationResponse,
  DonationHistorySummary,
  DonorDirectoryParams,
  DonorGift,
  DonorSummary,
  PublicDonationTrackResponse,
  TrackingTokenRotateResponse,
} from '@/types/donation'

/** Thống kê tổng hợp dòng tiền quyên góp (FR-26, dùng cho Admin Dashboard) */
export interface CauseStatisticItem {
  causeId: number
  causeName: string
  causeSlug: string
  totalDonations: number
  successfulDonations: number
  totalAmountRaised: number
}

export interface DonationSummary {
  totalAmountRaised: number
  totalDonationsCount: number
  successfulDonationsCount: number
  pendingDonationsCount: number
  failedDonationsCount: number
  causesStats: CauseStatisticItem[]
}

export interface PhilanthropistImpactSummary {
  totalDonatedAmount: number
  successfulDonationsCount: number
  estimatedMealsDelivered: number
  estimatedChildrenSupported: number
  certificateCode: string
  donorName: string
  donorEmail: string
  verifiedAt: string | null
  sponsoredCampaignsCount: number
}

export interface ProposeCampaignRequest {
  name: string
  description: string
  imageUrl?: string
  isActive?: boolean
}

/** Body tạo / cập nhật danh mục quyên góp (FR-08) */
export interface CauseRequest {
  name: string
  slug?: string | null
  description?: string | null
  category?: string | null
  shortDescription?: string | null
  metaTitle?: string | null
  notifyEmail?: boolean | null
  notifyFacebook?: boolean | null
  iconUrl?: string | null
  imageUrl?: string | null
  isActive?: boolean
  saveAsDraft?: boolean
  displayOrder: number
  fundingGoal?: number
  startDate?: string | null
  endDate?: string | null
}

export const donationService = {
  async changeCampaignStatus(id: number, action: CampaignStatusAction, expectedStatus: CampaignStatus) {
    const path = `/donations/campaigns/${id}`
    const response = action === 'delete'
      ? await apiClient.delete<ApiResponse<boolean>>(path)
      : action === 'approve' || action === 'reject'
        ? await apiClient.put<ApiResponse<boolean>>(`${path}/${action}`)
        : await apiClient.patch<ApiResponse<boolean>>(`${path}/status`, { action, expectedStatus })
    if (!response.data.success) throw new Error(response.data.message)
    return response.data
  },

  async getCampaignStatusHistory(id: number, signal?: AbortSignal) {
    const { data } = await apiClient.get<ApiResponse<CampaignStatusHistoryItem[]>>(
      `/donations/campaigns/admin/${id}/status-history`, { signal }
    )
    if (!data.success || !data.data) throw new Error(data.message)
    return data.data
  },
  async getAdminReceipt(id: string, signal?: AbortSignal) {
    const { data } = await apiClient.get<ApiResponse<DonationResponse>>('/donations/admin/receipts/' + encodeURIComponent(id), { signal })
    if (!data.success || !data.data) throw new Error(data.message)
    return data.data
  },
  async getDonors(params: DonorDirectoryParams, signal?: AbortSignal): Promise<PagedResponse<DonorSummary>> {
    const { data } = await apiClient.get<ApiResponse<PagedResponse<DonorSummary>>>('/donations/admin/donors', { params, signal })
    if (!data.success || !data.data) throw new Error(data.message)
    return data.data
  },

  async getDonorGifts(id: string, page: number, signal?: AbortSignal): Promise<PagedResponse<DonorGift>> {
    const { data } = await apiClient.get<ApiResponse<PagedResponse<DonorGift>>>(`/donations/admin/donors/${id}/gifts`, { params: { page }, signal })
    if (!data.success || !data.data) throw new Error(data.message)
    return data.data
  },
  /**
   * Lấy danh sách tất cả các chiến dịch / danh mục quyên góp (Campaigns)
   */
  async getAllCampaigns(includeInactive = false): Promise<ApiResponse<Cause[]> & { distinctDonors?: number }> {
    const response = await apiClient.get<ApiResponse<Cause[]>>('/donations/campaigns', {
      params: { includeInactive },
    })
    return response.data
  },

  /**
   * Lấy chi tiết một chiến dịch theo Id hoặc Slug (public)
   */
  async getCampaignByIdOrSlug(idOrSlug: string | number): Promise<ApiResponse<Cause>> {
    const response = await apiClient.get<ApiResponse<Cause>>(`/donations/campaigns/${idOrSlug}`)
    return response.data
  },

  /**
   * Lấy chi tiết chiến dịch cho Admin (bao gồm pending/inactive)
   */
  async getAdminCampaignByIdOrSlug(idOrSlug: string | number): Promise<ApiResponse<Cause>> {
    const response = await apiClient.get<ApiResponse<Cause>>(`/donations/campaigns/admin/${idOrSlug}`)
    return response.data
  },

  /**
   * Alias tương thích ngược: Lấy danh sách tất cả các causes
   */
  async getAllCauses(includeInactive = false): Promise<ApiResponse<Cause[]> & { distinctDonors?: number }> {
    return this.getAllCampaigns(includeInactive)
  },

  /**
   * Alias tương thích ngược: Lấy chi tiết một cause theo Id hoặc Slug
   */
  async getCauseByIdOrSlug(idOrSlug: string | number): Promise<ApiResponse<Cause>> {
    return this.getCampaignByIdOrSlug(idOrSlug)
  },

  /**
   * Tiếp nhận quyên góp trực tuyến
   */
  async donate(data: DonateRequest): Promise<ApiResponse<DonationResponse>> {
    const response = await apiClient.post<ApiResponse<DonationResponse>>('/donations', data)
    return response.data
  },

  /**
   * Tra cứu trạng thái giao dịch quyên góp công khai (không lộ PII, cần tracking token hoặc quyền chủ sở hữu)
   */
  async trackDonation(transactionCode: string, token?: string, signal?: AbortSignal): Promise<ApiResponse<PublicDonationTrackResponse>> {
    const response = await apiClient.get<ApiResponse<PublicDonationTrackResponse>>(
      `/donations/track/${encodeURIComponent(transactionCode)}`,
      { params: token ? { token } : undefined, signal }
    )
    return response.data
  },

  /**
   * Yêu cầu cấp lại liên kết tra cứu mới (token chỉ gửi qua email xác nhận, không trả trong HTTP JSON)
   */
  async rotateTrackingToken(transactionCode: string): Promise<ApiResponse<TrackingTokenRotateResponse>> {
    const response = await apiClient.post<ApiResponse<TrackingTokenRotateResponse>>(
      `/donations/track/${encodeURIComponent(transactionCode)}/rotate-token`
    )
    return response.data
  },

  /**
   * Lấy lịch sử quyên góp của người dùng hiện hành (yêu cầu đăng nhập)
   */
  async getMyDonationHistory(page = 1, pageSize = 20, signal?: AbortSignal) {
    const response = await apiClient.get<ApiResponse<DonationResponse[]> & { summary: DonationHistorySummary }>(
      '/donations/my-history', { params: { page, pageSize }, signal }
    )
    return response.data
  },

  // ==================== Khu vực Quản trị (AdminOnly) ====================

  /**
   * Thống kê tổng hợp dòng tiền: tổng tiền, số GD theo trạng thái, theo từng cause (FR-26)
   */
  async getDailyDonationTotals(timeZone: string, signal?: AbortSignal) {
    const { data } = await apiClient.get<ApiResponse<{ day: string; amount: number }[]>>('/donations/admin/trends', { params: { timeZone }, signal })
    if (!data.success || !data.data) throw new Error(data.message)
    return data.data
  },

  async getAdminStats(): Promise<ApiResponse<DonationSummary>> {
    const response = await apiClient.get<ApiResponse<DonationSummary>>('/donations/admin/stats')
    return response.data
  },

  /**
   * Toàn bộ giao dịch quyên góp, lọc theo trạng thái / cause và phân trang
   */
  async getAllDonations(params?: {
    status?: string
    causeId?: number
    page?: number
    pageSize?: number
  }): Promise<ApiResponse<DonationResponse[]> & { hasNextPage: boolean }> {
    const response = await apiClient.get<ApiResponse<DonationResponse[]> & { hasNextPage: boolean }>('/donations/admin/all', { params })
    return response.data
  },

  /**
   * Tạo mới chiến dịch quyên góp (FR-08)
   */
  async createCampaign(data: CauseRequest): Promise<ApiResponse<Cause>> {
    const response = await apiClient.post<ApiResponse<Cause>>('/donations/campaigns', data)
    return response.data
  },

  /**
   * Cập nhật chiến dịch quyên góp
   */
  async updateCampaign(id: number, data: CauseRequest): Promise<ApiResponse<Cause>> {
    const response = await apiClient.put<ApiResponse<Cause>>(`/donations/campaigns/${id}`, data)
    return response.data
  },

  /**
   * Bật / tắt hiển thị chiến dịch trên trang công khai
   */
  async toggleCampaignStatus(id: number): Promise<ApiResponse<Cause>> {
    const response = await apiClient.patch<ApiResponse<Cause>>(`/donations/campaigns/${id}/toggle-status`)
    return response.data
  },

  /**
   * Admin lưu trữ (soft-archive) chiến dịch mà không xóa lịch sử Donation
   */
  async archiveCampaign(id: number): Promise<ApiResponse<boolean>> {
    const response = await apiClient.patch<ApiResponse<boolean>>(`/donations/campaigns/${id}/archive`)
    return response.data
  },

  /**
   * Philanthropist gửi duyệt chiến dịch đang ở trạng thái Draft
   */
  async submitCampaignForApproval(id: number): Promise<ApiResponse<boolean>> {
    const response = await apiClient.patch<ApiResponse<boolean>>(`/donations/campaigns/${id}/submit`)
    return response.data
  },

  /**
   * Philanthropist: lấy danh sách chiến dịch do chính mình đề xuất/tạo
   */
  async getMyCampaigns(signal?: AbortSignal): Promise<ApiResponse<Cause[]>> {
    const response = await apiClient.get<ApiResponse<Cause[]>>('/donations/campaigns/my', { signal })
    return response.data
  },

  /**
   * Admin phê duyệt chiến dịch đang PendingApproval
   */
  async approveCampaign(id: number): Promise<ApiResponse<boolean>> {
    const response = await apiClient.put<ApiResponse<boolean>>(`/donations/campaigns/${id}/approve`)
    return response.data
  },

  /**
   * Admin từ chối chiến dịch đang PendingApproval
   */
  async rejectCampaign(id: number): Promise<ApiResponse<boolean>> {
    const response = await apiClient.put<ApiResponse<boolean>>(`/donations/campaigns/${id}/reject`)
    return response.data
  },

  /**
   * Tạo mới danh mục quyên góp (FR-08)
   */
  async createCause(data: CauseRequest): Promise<ApiResponse<Cause>> {
    return this.createCampaign(data)
  },

  /**
   * Cập nhật danh mục quyên góp
   */
  async updateCause(id: number, data: CauseRequest): Promise<ApiResponse<Cause>> {
    return this.updateCampaign(id, data)
  },

  /**
   * Bật / tắt hiển thị danh mục trên trang công khai
   */
  async toggleCauseStatus(id: number): Promise<ApiResponse<Cause>> {
    return this.toggleCampaignStatus(id)
  },

  // ==================== Khu vực Nhà từ thiện (Philanthropist) ====================

  /**
   * Lấy báo cáo tác động đối soát trực tiếp từ sổ cái quyên góp
   */
  async getPhilanthropistImpactSummary(signal?: AbortSignal): Promise<ApiResponse<PhilanthropistImpactSummary>> {
    const response = await apiClient.get<ApiResponse<PhilanthropistImpactSummary>>(
      '/donations/philanthropist/impact-summary',
      { signal }
    )
    return response.data
  },

  /**
   * Đề xuất chiến dịch mới (chờ Admin phê duyệt)
   */
  async proposeCampaign(data: ProposeCampaignRequest): Promise<ApiResponse<Cause>> {
    const response = await apiClient.post<ApiResponse<Cause>>('/donations/campaigns', {
      ...data,
      isActive: false,
    })
    return response.data
  },
}
