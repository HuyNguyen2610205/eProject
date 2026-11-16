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

/**
 * Service gọi các API quản trị (đi qua ApiGateway với policy AdminOnly).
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
      days ? { params: { days } } : undefined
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
}
