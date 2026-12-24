import React from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '@/context/useAuth'
import { LoadingState } from './LoadingState'
import { ROUTES } from '@/routes/route-paths'

interface AdminRouteProps {
  children: React.ReactNode
}

/**
 * Bảo vệ tuyến đường chỉ cho phép người dùng có vai trò Admin truy cập.
 * Chưa đăng nhập -> về /login; đã đăng nhập nhưng thiếu vai trò -> về trang chủ.
 * Lưu ý: đây là lớp phòng thủ thứ nhất ở UI; ApiGateway còn chặn AdminOnly ở tầng API.
 */
export const AdminRoute: React.FC<AdminRouteProps> = ({ children }) => {
  const { user, isAuthenticated, isLoading } = useAuth()
  const location = useLocation()

  if (isLoading) {
    return <LoadingState message="Đang xác thực quyền quản trị..." fullScreen />
  }

  if (!isAuthenticated) {
    return <Navigate to={ROUTES.LOGIN} state={{ from: location }} replace />
  }

  const isAdmin = (user?.roles ?? []).some((role) => role.toLowerCase() === 'admin')
  if (!isAdmin) {
    return <Navigate to={ROUTES.HOME} replace />
  }

  return <>{children}</>
}
