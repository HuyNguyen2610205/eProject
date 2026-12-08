import React, { useCallback, useEffect, useState } from 'react'
import i18n from '@/i18n'
import { authService } from '@/services/authService'
import { setOnSessionExpiredCallback } from '@/services/apiClient'
import { tokenStorage } from '@/lib/tokenStorage'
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

  // Khôi phục hồ sơ người dùng từ backend
  const refreshProfile = useCallback(async () => {
    try {
      const response = await authService.getProfile()
      if (response.success && response.data) {
        const profile = response.data
        const uid = profile.userId || (profile as unknown as { id?: string }).id || ''
        setUser({
          ...profile,
          userId: uid,
          id: uid,
          email: profile.email,
          fullName: profile.fullName,
          phoneNumber: profile.phoneNumber ?? null,
          avatarUrl: profile.avatarUrl ?? null,
          occupation: profile.occupation ?? null,
          emailConfirmed: Boolean(profile.emailConfirmed),
          roles: profile.roles || [],
          permissions: profile.permissions || [],
          createdAt: profile.createdAt ? String(profile.createdAt) : undefined,
          updatedAt: profile.updatedAt ? String(profile.updatedAt) : undefined,
        })
        setIsAuthenticated(true)
      } else {
        throw new Error(response.message || i18n.t('common:authMessages.fetchProfileFailed'))
      }
    } catch {
      tokenStorage.clearTokens()
      setUser(null)
      setIsAuthenticated(false)
    }
  }, [])

  // Đăng nhập
  const login = useCallback(
    async (credentials: LoginCredentials) => {
      tokenStorage.clearTokens()
      setUser(null)
      setIsAuthenticated(false)

      const response = await authService.login(credentials)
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

      try {
        const profileRes = await authService.getProfile()
        if (profileRes.success && profileRes.data) {
          const profile = profileRes.data
          const uid = profile.userId || (profile as unknown as { id?: string }).id || userId
          setUser({
            ...profile,
            userId: uid,
            id: uid,
            email: profile.email,
            fullName: profile.fullName,
            phoneNumber: profile.phoneNumber ?? null,
            avatarUrl: profile.avatarUrl ?? null,
            occupation: profile.occupation ?? null,
            emailConfirmed: Boolean(profile.emailConfirmed),
            roles: profile.roles || [],
            permissions: profile.permissions || [],
            createdAt: profile.createdAt ? String(profile.createdAt) : undefined,
            updatedAt: profile.updatedAt ? String(profile.updatedAt) : undefined,
          })
        }
      } catch (err) {
        console.warn('Lỗi tải thông tin chi tiết hồ sơ sau khi đăng nhập:', err)
      }
    },
    []
  )

  // Đăng ký tài khoản mới (không tự động lưu token hay đăng nhập ngầm)
  const register = useCallback(
    async (credentials: RegisterCredentials) => {
      tokenStorage.clearTokens()
      setUser(null)
      setIsAuthenticated(false)

      const response = await authService.register(credentials)
      if (response && response.success === false) {
        throw new Error(response.message || i18n.t('common:authMessages.registerFailed'))
      }
    },
    []
  )

  // Đăng xuất
  const logout = useCallback(async () => {
    try {
      await authService.logout()
    } catch (error) {
      console.warn('Lỗi thu hồi token phía backend khi đăng xuất:', error)
    } finally {
      tokenStorage.clearTokens()
      setUser(null)
      setIsAuthenticated(false)
    }
  }, [])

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
        if (mounted) {
          tokenStorage.clearTokens()
          setUser(null)
          setIsAuthenticated(false)
        }
      } finally {
        if (mounted) {
          setIsLoading(false)
        }
      }
    }

    setOnSessionExpiredCallback(() => {
      setUser(null)
      setIsAuthenticated(false)
    })

    void initAuth()

    return () => {
      mounted = false
    }
  }, [refreshProfile])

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
