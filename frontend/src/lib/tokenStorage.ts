const LEGACY_ACCESS_TOKEN_KEY = 'eproject_access_token'
const LEGACY_REFRESH_TOKEN_KEY = 'eproject_refresh_token'

// Access Token và CSRF Token chỉ lưu trong bộ nhớ (in-memory), không lưu trong localStorage/sessionStorage.
// Refresh Token được Backend quản lý qua HttpOnly Cookie.
let memoryAccessToken: string | null = null
let memoryCsrfToken: string | null = null

export const tokenStorage = {
  getAccessToken(): string | null {
    return memoryAccessToken
  },

  setAccessToken(accessToken: string | null): void {
    memoryAccessToken = accessToken
  },

  getCsrfToken(): string | null {
    return memoryCsrfToken
  },

  setCsrfToken(csrfToken: string | null): void {
    memoryCsrfToken = csrfToken
  },

  clearTokens(): void {
    memoryAccessToken = null
    memoryCsrfToken = null
    // Dọn sạch các key legacy nếu từng được lưu ở phiên bản trước
    try {
      localStorage.removeItem(LEGACY_ACCESS_TOKEN_KEY)
      localStorage.removeItem(LEGACY_REFRESH_TOKEN_KEY)
    } catch {
      // Ignore storage errors in restricted contexts
    }
  },
}
