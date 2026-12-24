import React, { useCallback, useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { ErrorState } from '@/components/common/ErrorState'
import i18n from '@/i18n'
import { authService } from '@/services/authService'
import { setOnSessionExpiredCallback } from '@/services/apiClient'
import { tokenStorage } from '@/services/session/tokenStorage'
import { UserProfile } from '@/types/user'
import { LoginCredentials, RegisterCredentials } from '@/types/auth'
import { AuthContext } from './auth-context-def'

export type { AuthContextType } from './auth-context-def'

interface AuthProviderProps {
  children: React.ReactNode
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [user, setUser] = useState<UserProfile | null>(null)
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false)
  const [isLoading, setIsLoading] = useState<boolean>(true)

  const queryClient = useQueryClient()
  const session = useRef(0)
  const pendingLogin = useRef<AbortController | null>(null)
  const [profileUnavailable, setProfileUnavailable] = useState(false)
  const [attempt, setAttempt] = useState(0)

  const resetSession = useCallback(() => {
    session.current += 1
    pendingLogin.current?.abort()
    pendingLogin.current = null
    tokenStorage.clearTokens()
    queryClient.removeQueries({ predicate: (q) => q.meta?.accountScoped === true })
    toast.dismiss()
    setUser(null)
    setIsAuthenticated(false)
  }, [queryClient])

  // Khôi phục hồ sơ người dùng từ backend
  const refreshProfile = useCallback(async () => {
    const current = session.current
    const response = await authService.getProfile()
    if (current !== session.current) return
    if (!response.success || !response.data) {
      throw new Error(response.message || i18n.t('common:authMessages.fetchProfileFailed'))
    }
    const profile = response.data
    const userId = profile.userId || profile.id
    if (!userId) throw new Error(i18n.t('common:authMessages.fetchProfileFailed'))
    setUser({
      ...profile,
      userId,
      id: userId,
      roles: profile.roles || [],
      permissions: profile.permissions || [],
    })
    setIsAuthenticated(true)
  }, [])

  // Đăng nhập
  const login = useCallback(
    async (credentials: LoginCredentials): Promise<void | false> => {
      resetSession()
      const current = session.current
      const controller = new AbortController()
      pendingLogin.current = controller
      let response
      try {
        response = await authService.login(credentials, controller.signal)
      } catch (error) {
        if (controller.signal.aborted) return false
        throw error
      } finally {
        if (pendingLogin.current === controller) pendingLogin.current = null
      }
      if (controller.signal.aborted || current !== session.current) return false
      if (!response.success || !response.data) {
        throw new Error(response.message || i18n.t('common:authMessages.loginFailed'))
      }

      const { accessToken, csrfToken, userId, email, fullName, roles, permissions } = response.data

      // Lưu Access Token và CSRF Token trong memory; Refresh Token được lưu trong HttpOnly Cookie
      tokenStorage.setAccessToken(accessToken)
      if (csrfToken) {
        tokenStorage.setCsrfToken(csrfToken)
      }

      setUser({
        userId,
        id: userId,
        email,
        fullName,
        roles: roles || [],
        permissions: permissions || [],
      })
      setIsAuthenticated(true)

      await refreshProfile().catch(() => {
        // The login response already supplies the identity if the profile service is unavailable.
      })
      if (current !== session.current) return false
    },
    [refreshProfile, resetSession]
  )

  // Đăng ký tài khoản mới (không tự động lưu token hay đăng nhập ngầm)
  const register = useCallback(
    async (credentials: RegisterCredentials) => {
      resetSession()

      const response = await authService.register(credentials)
      if (response && response.success === false) {
        throw new Error(response.message || i18n.t('common:authMessages.registerFailed'))
      }
    },
    [resetSession]
  )

  // Đăng xuất
  const logout = useCallback(async () => {
    pendingLogin.current?.abort()
    const current = ++session.current
    try {
      await authService.logout()
    } catch (error) {
      console.warn('Lỗi thu hồi token phía backend khi đăng xuất:', error)
    } finally {
      if (current === session.current) resetSession()
    }
  }, [resetSession])

  // Cập nhật tức thời thông tin người dùng trong state
  const updateUser = useCallback((updated: Partial<UserProfile>) => {
    setUser((prev) => (prev ? { ...prev, ...updated } : null))
  }, [])

  // Khởi tạo phiên làm việc khi reload trang thông qua silent refresh (HttpOnly Cookie)
  useEffect(() => {
    let mounted = true

    const initAuth = async () => {
      try {
        if (!tokenStorage.getAccessToken()) {
          await authService.refreshToken()
        }
        if (mounted && tokenStorage.getAccessToken()) {
          await refreshProfile()
        } else if (mounted) {
          setUser(null)
          setIsAuthenticated(false)
        }
      } catch {
        if (mounted && tokenStorage.getAccessToken()) {
          setProfileUnavailable(true)
        } else if (mounted) {
          resetSession()
        }
      } finally {
        if (mounted) {
          setIsLoading(false)
        }
      }
    }

    setOnSessionExpiredCallback(resetSession)

    void initAuth()

    return () => {
      mounted = false
      pendingLogin.current?.abort()
    }
  }, [attempt, refreshProfile, resetSession])

  if (profileUnavailable) {
    return <ErrorState fullScreen onRetry={() => {
      setIsLoading(true)
      setProfileUnavailable(false)
      setAttempt(n => n + 1)
    }} />
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated,
        isLoading,
        login,
        register,
        logout,
        refreshProfile,
        updateUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}
