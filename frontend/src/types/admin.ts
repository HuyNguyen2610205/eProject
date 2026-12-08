/** Các type dùng riêng cho khu vực Quản trị (Admin Portal) */

/** Cấu trúc phân trang chuẩn trả về từ các API admin */
export interface PagedResponse<T> {
  page: number
  pageSize: number
  totalCount: number
  totalPages: number
  items: T[]
}

/** Một thành viên trong danh sách quản lý người dùng */
export interface AdminUserListItem {
  id: string
  email: string
  fullName: string | null
  occupation: string | null
  avatarUrl: string | null
  emailConfirmed: boolean
  isActive: boolean
  isLockedOut: boolean
  lockoutEnd: string | null
  roles: string[]
  createdAt: string
}

/** Chi tiết đầy đủ của một thành viên */
export interface AdminUserDetail extends AdminUserListItem {
  phoneNumber: string | null
  lockoutEnabled: boolean
  accessFailedCount: number
  updatedAt: string | null
}
