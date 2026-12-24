import { apiClient, ensureCsrfToken, refreshSessionToken } from './apiClient'
import { persistAndroidSession } from '@/services/session/androidSession'
import { ApiResponse } from '@/types/api'
import {
  AuthResponseData,
  RegisterResponseData,
  LoginCredentials,
  RegisterCredentials,
  RefreshTokenRequest,
  ForgotPasswordRequest,
  ForgotPasswordResponseData,
  ResetPasswordRequest,
  VerifyEmailRequest,
  ResendVerificationEmailRequest,
  ChangePasswordRequest,
  UpdateProfileRequest,
} from '@/types/auth'
import { UserProfile } from '@/types/user'

export const authService = {
  /**
   * Lấy CSRF token mới cho các thao tác xác thực dùng cookie
   */
  async getCsrfToken(): Promise<string | null> {
    return ensureCsrfToken(true)
  },

  /**
   * Đăng nhập với email và mật khẩu
   */
  async login(credentials: LoginCredentials, signal?: AbortSignal): Promise<ApiResponse<AuthResponseData>> {
    const response = await apiClient.post<ApiResponse<AuthResponseData>>(
      'demoRole' in credentials ? `/auth/login/demo/${credentials.demoRole}` : '/auth/login',
      'demoRole' in credentials ? {} : credentials,
      { signal }
    )
    signal?.throwIfAborted()
    await persistAndroidSession()
    return response.data
  },

  /**
   * Đăng ký tài khoản người dùng mới (không cấp token khi chưa xác thực email)
   */
  async register(credentials: RegisterCredentials): Promise<ApiResponse<RegisterResponseData | null>> {
    const response = await apiClient.post<ApiResponse<RegisterResponseData>>(
      '/auth/register',
      credentials
    )
    if (response.status === 204 || !response.data) {
      return {
        success: true,
        message: 'Đăng ký tài khoản thành công. Vui lòng kiểm tra email để xác thực tài khoản.',
        data: null,
        errors: null,
      }
    }
    return response.data
  },

  /**
   * Xác thực địa chỉ email với UserId và Token
   */
  async verifyEmail(data: VerifyEmailRequest): Promise<ApiResponse<boolean>> {
    const response = await apiClient.post<ApiResponse<boolean>>(
      '/auth/verify-email',
      data
    )
    return response.data
  },

  /**
   * Yêu cầu gửi lại email xác thực
   */
  async resendVerificationEmail(
    data: ResendVerificationEmailRequest
  ): Promise<ApiResponse<{ message?: string }>> {
    const response = await apiClient.post<ApiResponse<{ message?: string }>>(
      '/auth/resend-verification-email',
      data
    )
    return response.data
  },

  /**
   * Làm mới Access Token qua HttpOnly Refresh Cookie và CSRF Header
   */
  async refreshToken(tokens?: RefreshTokenRequest): Promise<ApiResponse<AuthResponseData>> {
    return refreshSessionToken(tokens)
  },

  /**
   * Đăng xuất, thu hồi Refresh Token trong DB và xóa HttpOnly Cookie
   */
  async logout(): Promise<ApiResponse<boolean>> {
    const csrfToken = await ensureCsrfToken()
    const response = await apiClient.post<ApiResponse<boolean>>(
      '/auth/logout',
      {},
      {
        headers: csrfToken ? { 'X-CSRF-Token': csrfToken } : undefined,
      }
    )
    await persistAndroidSession()
    return response.data
  },

  /**
   * Lấy thông tin hồ sơ của người dùng hiện tại đang đăng nhập
   */
  async getProfile(): Promise<ApiResponse<UserProfile>> {
    const response = await apiClient.get<ApiResponse<UserProfile>>('/auth/profile')
    return response.data
  },

  /**
   * Cập nhật thông tin hồ sơ cá nhân (họ tên, nghề nghiệp, số điện thoại)
   */
  async updateProfile(data: UpdateProfileRequest): Promise<ApiResponse<UserProfile>> {
    const response = await apiClient.put<ApiResponse<UserProfile>>('/auth/profile', data)
    return response.data
  },

  /**
   * Yêu cầu đặt lại mật khẩu qua email
   */
  async forgotPassword(data: ForgotPasswordRequest): Promise<ApiResponse<ForgotPasswordResponseData>> {
    const response = await apiClient.post<ApiResponse<ForgotPasswordResponseData>>(
      '/auth/forgot-password',
      data
    )
    return response.data
  },

  /**
   * Đặt lại mật khẩu mới với mã xác thực (Token)
   */
  async resetPassword(data: ResetPasswordRequest): Promise<ApiResponse<boolean>> {
    const response = await apiClient.post<ApiResponse<boolean>>(
      '/auth/reset-password',
      data
    )
    return response.data
  },

  /**
   * Đổi mật khẩu cho người dùng hiện hành (yêu cầu Authorization Bearer Token)
   */
  async changePassword(data: ChangePasswordRequest): Promise<ApiResponse<boolean>> {
    const response = await apiClient.post<ApiResponse<boolean>>(
      '/auth/change-password',
      data
    )
    return response.data
  },
}
