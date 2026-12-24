import { apiClient } from './apiClient'
import { ApiResponse } from '@/types/api'
import { AdminUserDetail, AdminUserListItem, PagedResponse } from '@/types/admin'

export interface GetUsersParams {
  page?: number
  pageSize?: number
  search?: string
  isActive?: boolean
  isLocked?: boolean
}

export interface PhilanthropistRequestItem {
  id: string
  userId: string
  userFullName: string
  userEmail: string
  organizationName?: string
  taxIdOrIdentityNumber?: string
  bio: string
  websiteOrSocialUrl?: string
  status: string
  adminNotes?: string
  createdAt: string
  reviewedAt?: string
}

export interface SubmitPhilanthropistRequestPayload {
  organizationName?: string
  taxIdOrIdentityNumber?: string
  bio: string
  websiteOrSocialUrl?: string
}

/**
 * Service gọi các API quản trị (đi qua ApiGateway với policy AdminOnly) và hồ sơ Nhà từ thiện.
 * Server sẽ tự chặn 401/403 nếu token không đủ quyền.
 */
export const adminService = {
  /**
   * Lấy danh sách thành viên có phân trang và tìm kiếm
   */
  async getUsers(params: GetUsersParams = {}): Promise<ApiResponse<PagedResponse<AdminUserListItem>>> {
    const response = await apiClient.get<ApiResponse<PagedResponse<AdminUserListItem>>>('/users', { params })
    return response.data
  },

  /**
   * Khóa tài khoản thành viên. days = null -> khóa vĩnh viễn, số -> khóa theo số ngày
   */
  async lockUser(id: string, days?: number): Promise<ApiResponse<AdminUserDetail>> {
    const response = await apiClient.put<ApiResponse<AdminUserDetail>>(
      `/users/${id}/lock`,
      null,
      days !== undefined ? { params: { days } } : undefined
    )
    return response.data
  },

  /**
   * Mở khóa tài khoản thành viên
   */
  async unlockUser(id: string): Promise<ApiResponse<AdminUserDetail>> {
    const response = await apiClient.put<ApiResponse<AdminUserDetail>>(`/users/${id}/unlock`)
    return response.data
  },

  /**
   * Gán vai trò cho tài khoản người dùng (AdminOnly)
   */
  async assignUserRoles(userId: string, roles: string[]): Promise<ApiResponse<boolean>> {
    const response = await apiClient.post<ApiResponse<boolean>>(`/roles/assign-to-user/${userId}`, {
      roles,
    })
    return response.data
  },

  // ==================== Hồ sơ Nhà từ thiện (Philanthropist Requests) ====================

  /**
   * Kiểm tra trạng thái hồ sơ đăng ký Nhà từ thiện của tài khoản hiện tại
   */
  async getMyPhilanthropistRequestStatus(): Promise<ApiResponse<PhilanthropistRequestItem | null>> {
    const response = await apiClient.get<ApiResponse<PhilanthropistRequestItem | null>>(
      '/users/philanthropist-request/my-status'
    )
    return response.data
  },

  /**
   * Gửi hồ sơ đăng ký trở thành Nhà từ thiện
   */
  async submitPhilanthropistRequest(
    payload: SubmitPhilanthropistRequestPayload
  ): Promise<ApiResponse<PhilanthropistRequestItem>> {
    const response = await apiClient.post<ApiResponse<PhilanthropistRequestItem>>(
      '/users/philanthropist-request',
      payload
    )
    return response.data
  },

  /**
   * Lấy danh sách hồ sơ đăng ký Nhà từ thiện (AdminOnly)
   */
  async getPhilanthropistRequests(status?: string): Promise<ApiResponse<PhilanthropistRequestItem[]>> {
    const response = await apiClient.get<ApiResponse<PhilanthropistRequestItem[]>>(
      '/users/philanthropist-requests',
      status && status !== 'all' ? { params: { status } } : undefined
    )
    return response.data
  },

  /**
   * Phê duyệt hồ sơ Nhà từ thiện (AdminOnly)
   */
  async approvePhilanthropistRequest(id: string, adminNotes: string): Promise<ApiResponse<boolean>> {
    const response = await apiClient.put<ApiResponse<boolean>>(
      `/users/philanthropist-requests/${id}/approve`,
      { adminNotes }
    )
    return response.data
  },

  /**
   * Từ chối hồ sơ Nhà từ thiện (AdminOnly)
   */
  async rejectPhilanthropistRequest(id: string, adminNotes: string): Promise<ApiResponse<boolean>> {
    const response = await apiClient.put<ApiResponse<boolean>>(
      `/users/philanthropist-requests/${id}/reject`,
      { adminNotes }
    )
    return response.data
  },
}
