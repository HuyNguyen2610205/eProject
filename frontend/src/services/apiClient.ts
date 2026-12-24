import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios'
import i18n from '@/i18n'
import { tokenStorage } from '@/services/session/tokenStorage'
import { persistAndroidSession } from '@/services/session/androidSession'
import { ApiResponse } from '@/types/api'
import { AuthResponseData, RefreshTokenRequest } from '@/types/auth'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api'

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
})

let refreshPromise: Promise<ApiResponse<AuthResponseData>> | null = null
type CsrfState = { csrfToken?: string; hasRefreshCookie?: boolean }
let csrfFetchPromise: Promise<CsrfState | null> | null = null

// Single-flight refresh token helper: chống trùng lặp khi React StrictMode mount 2 lần hoặc nhiều request gặp 401 đồng thời
export async function refreshSessionToken(
  tokens?: RefreshTokenRequest
): Promise<ApiResponse<AuthResponseData>> {
  const hasExplicitTokens = Boolean(tokens && Object.keys(tokens).length > 0)
  if (!hasExplicitTokens && refreshPromise) {
    return refreshPromise
  }

  const runRefresh = async (): Promise<ApiResponse<AuthResponseData>> => {
    const existing = tokenStorage.getCsrfToken()
    const state = existing ? null : await fetchCsrfState()
    // The server can check the HttpOnly cookie without exposing it to JavaScript.
    if (!hasExplicitTokens && state?.hasRefreshCookie === false) {
      throw new Error('No refresh session')
    }
    const csrfToken = existing ?? state?.csrfToken
    const headers: Record<string, string> = { 'Content-Type': 'application/json' }
    if (csrfToken) {
      headers['X-CSRF-Token'] = csrfToken
    }

    const response = await axios.post<ApiResponse<AuthResponseData>>(
      `${API_BASE_URL}/auth/refresh-token`,
      tokens ?? {},
      {
        withCredentials: true,
        headers,
      }
    )

    if (response.data?.success && response.data.data) {
      await persistAndroidSession()
      tokenStorage.setAccessToken(response.data.data.accessToken)
      if (response.data.data.csrfToken) {
        tokenStorage.setCsrfToken(response.data.data.csrfToken)
      }
      return response.data
    }

    throw new Error(response.data?.message || i18n.t('common:authMessages.refreshTokenFailed'))
  }

  if (hasExplicitTokens) {
    return runRefresh()
  }

  refreshPromise = runRefresh().finally(() => {
    refreshPromise = null
  })
  return refreshPromise
}

// Lấy hoặc khởi tạo CSRF token từ Backend (double-submit signed cookie + header)
export async function ensureCsrfToken(forceRefresh = false): Promise<string | null> {
  const existing = tokenStorage.getCsrfToken()
  if (existing && !forceRefresh) {
    return existing
  }

  return (await fetchCsrfState())?.csrfToken ?? null
}

function fetchCsrfState(): Promise<CsrfState | null> {
  if (csrfFetchPromise) {
    return csrfFetchPromise
  }

  csrfFetchPromise = axios
    .get<ApiResponse<CsrfState>>(`${API_BASE_URL}/auth/csrf-token`, {
      withCredentials: true,
    })
    .then((res) => {
      const token = res.data?.data?.csrfToken ?? null
      if (token) {
        tokenStorage.setCsrfToken(token)
      }
      return res.data?.data ?? null
    })
    .catch(() => null)
    .finally(() => {
      csrfFetchPromise = null
    })

  return csrfFetchPromise
}

// Event bus cho phiên làm việc hết hạn
type SessionExpiredHandler = () => void
let onSessionExpiredCallback: SessionExpiredHandler | null = null

export const setOnSessionExpiredCallback = (callback: SessionExpiredHandler) => {
  onSessionExpiredCallback = callback
}

// Request Interceptor: đính kèm Access Token (in-memory) & CSRF Token cho các endpoint auth dùng cookie
apiClient.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const token = tokenStorage.getAccessToken()
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`
    }
    const csrf = tokenStorage.getCsrfToken()
    if (csrf && config.headers) {
      config.headers['X-CSRF-Token'] = csrf
    }
    return config
  },
  (error) => Promise.reject(error)
)

// Response Interceptor: tự động refresh token qua HttpOnly Cookie khi gặp 401
apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as InternalAxiosRequestConfig & { _retry?: boolean }

    if (!originalRequest || !error.response || error.response.status !== 401) {
      return Promise.reject(error)
    }

    const url = originalRequest.url || ''
    if (
      url.includes('/auth/login') ||
      url.includes('/auth/refresh-token') ||
      url.includes('/auth/register') ||
      url.includes('/auth/csrf-token')
    ) {
      return Promise.reject(error)
    }

    if (originalRequest._retry) {
      return Promise.reject(error)
    }

    originalRequest._retry = true

    try {
      const data = await refreshSessionToken()
      const newAccessToken = data.data?.accessToken
      if (!newAccessToken) {
        throw new Error(i18n.t('common:authMessages.refreshTokenFailed'))
      }

      if (originalRequest.headers) {
        originalRequest.headers.Authorization = `Bearer ${newAccessToken}`
      }

      return apiClient(originalRequest)
    } catch (refreshError) {
      tokenStorage.clearTokens()
      onSessionExpiredCallback?.()
      return Promise.reject(refreshError)
    }
  }
)
