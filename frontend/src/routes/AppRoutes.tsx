import { lazy, Suspense, useEffect, type ReactNode } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { ROUTES } from './route-paths'
import { PublicLayout, AuthLayout, AppLayout, AdminLayout } from '@/layouts'
import { ProtectedRoute, GuestRoute, AdminRoute, LoadingState, ScrollToTop } from '@/components/common'

// Lazy loading cho tất cả các trang
const HomePage = lazy(() => import('@/pages/HomePage').then((m) => ({ default: m.HomePage })))
const CampaignsPage = lazy(() => import('@/pages/CampaignsPage').then((m) => ({ default: m.CampaignsPage })))
const CampaignDetailsPage = lazy(() => import('@/pages/CampaignDetailsPage').then((m) => ({ default: m.CampaignDetailsPage })))
const DonatePage = lazy(() => import('@/pages/DonatePage').then((m) => ({ default: m.DonatePage })))
const AboutPage = lazy(() => import('@/pages/AboutPage').then((m) => ({ default: m.AboutPage })))
const AboutCmsPage = lazy(() => import('@/pages/AboutCmsPage').then((m) => ({ default: m.AboutCmsPage })))
const TransparencyPage = lazy(() => import('@/pages/TransparencyPage').then((m) => ({ default: m.TransparencyPage })))
const DonationTrackPage = lazy(() => import('@/pages/DonationTrackPage').then((m) => ({ default: m.DonationTrackPage })))
const ProgrammesPage = lazy(() => import('@/pages/ProgrammesPage').then((m) => ({ default: m.ProgrammesPage })))
const PartnersPage = lazy(() => import('@/pages/PartnersPage').then((m) => ({ default: m.PartnersPage })))
const ContactPage = lazy(() => import('@/pages/ContactPage').then((m) => ({ default: m.ContactPage })))
const LoginPage = lazy(() => import('@/pages/LoginPage').then((m) => ({ default: m.LoginPage })))
const RegisterPage = lazy(() => import('@/pages/RegisterPage').then((m) => ({ default: m.RegisterPage })))
const ForgotPasswordPage = lazy(() => import('@/pages/ForgotPasswordPage').then((m) => ({ default: m.ForgotPasswordPage })))
const ResetPasswordPage = lazy(() => import('@/pages/ResetPasswordPage').then((m) => ({ default: m.ResetPasswordPage })))
const VerifyEmailPage = lazy(() => import('@/pages/VerifyEmailPage').then((m) => ({ default: m.VerifyEmailPage })))
const ProfilePage = lazy(() => import('@/pages/ProfilePage').then((m) => ({ default: m.ProfilePage })))
const PhilanthropistHubPage = lazy(() => import('@/pages/PhilanthropistHubPage').then((m) => ({ default: m.PhilanthropistHubPage })))
const PhilanthropistRegisterPage = lazy(() => import('@/pages/PhilanthropistRegisterPage').then((m) => ({ default: m.PhilanthropistRegisterPage })))
const NotFoundPage = lazy(() => import('@/pages/NotFoundPage').then((m) => ({ default: m.NotFoundPage })))
const ErrorPage = lazy(() => import('@/pages/ErrorPage').then((m) => ({ default: m.ErrorPage })))

// Các trang khu vực Quản trị
const AdminDashboardPage = lazy(() => import('@/pages/admin/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage })))
const AdminPhilanthropistRequestsPage = lazy(() => import('@/pages/admin/AdminPhilanthropistRequestsPage').then((m) => ({ default: m.AdminPhilanthropistRequestsPage })))
const AdminUsersPage = lazy(() => import('@/pages/admin/AdminUsersPage').then((m) => ({ default: m.AdminUsersPage })))
const AdminDonationsPage = lazy(() => import('@/pages/admin/AdminDonationsPage').then((m) => ({ default: m.AdminDonationsPage })))
const AdminCausesPage = lazy(() => import('@/pages/admin/AdminCausesPage').then((m) => ({ default: m.AdminCausesPage })))
const AdminCampaignEditorPage = lazy(() => import('@/pages/admin/AdminCampaignEditorPage').then((m) => ({ default: m.AdminCampaignEditorPage })))
const AdminProgrammesPage = lazy(() => import('@/pages/admin/AdminProgrammesPage').then((m) => ({ default: m.AdminProgrammesPage })))
const AdminNgosPage = lazy(() => import('@/pages/admin/AdminNgosPage').then((m) => ({ default: m.AdminNgosPage })))
const AdminAboutCmsPage = lazy(() => import('@/pages/admin/AdminAboutCmsPage').then((m) => ({ default: m.AdminAboutCmsPage })))
const AdminGalleryPage = lazy(() => import('@/pages/admin/AdminGalleryPage').then((m) => ({ default: m.AdminGalleryPage })))
const AdminPartnersPage = lazy(() => import('@/pages/admin/AdminPartnersPage').then((m) => ({ default: m.AdminPartnersPage })))
const AdminQueriesPage = lazy(() => import('@/pages/admin/AdminQueriesPage').then((m) => ({ default: m.AdminQueriesPage })))

const BASE_TITLE = 'Rooted Together'

/** Cập nhật document.title theo tuyến đường (hiển thị trên tab & lịch sử trình duyệt) */
function Titled({ title, children }: { title: string; children: ReactNode }) {
  useEffect(() => {
    document.title = `${title} • ${BASE_TITLE}`
    return () => {
      document.title = BASE_TITLE
    }
  }, [title])
  return <>{children}</>
}

export function AppRoutes() {
  return (
    <Suspense fallback={<LoadingState fullScreen />}>
      <ScrollToTop />
      <Routes>
        {/* 1. Tuyến đường công khai (PublicLayout) */}
        <Route element={<PublicLayout />}>
          <Route path={ROUTES.HOME} element={<HomePage />} />
          <Route path={ROUTES.CAMPAIGNS} element={<Titled title="Chiến Dịch • Campaigns"><CampaignsPage /></Titled>} />
          <Route path={ROUTES.CAMPAIGN_DETAILS} element={<Titled title="Chi Tiết Chiến Dịch • Campaign Details"><CampaignDetailsPage /></Titled>} />
          <Route path="/causes/:idOrSlug" element={<Titled title="Chi Tiết Chiến Dịch • Campaign Details"><CampaignDetailsPage /></Titled>} />
          <Route path="/causes" element={<Navigate to={ROUTES.CAMPAIGNS} replace />} />
          <Route
            path={ROUTES.DONATE}
            element={
              <ProtectedRoute>
                <Titled title="Ủng Hộ">
                  <DonatePage />
                </Titled>
              </ProtectedRoute>
            }
          />
          <Route path={ROUTES.ABOUT} element={<Titled title="Về Chúng Tôi"><AboutPage /></Titled>} />
          <Route path={`${ROUTES.ABOUT}/:slug`} element={<Titled title="Nội Dung"><AboutCmsPage /></Titled>} />
          <Route path={ROUTES.TRANSPARENCY} element={<Titled title="Minh Bạch"><TransparencyPage /></Titled>} />
          <Route path={ROUTES.DONATION_TRACK} element={<Titled title="Tra Cứu Quyên Góp"><DonationTrackPage /></Titled>} />
          <Route path={ROUTES.PROGRAMMES} element={<Titled title="Chương Trình"><ProgrammesPage /></Titled>} />
          <Route path={ROUTES.PARTNERS} element={<Titled title="Đối Tác"><PartnersPage /></Titled>} />
          <Route path={ROUTES.CONTACT} element={<Titled title="Liên Hệ"><ContactPage /></Titled>} />
          <Route path={ROUTES.ERROR} element={<Titled title="Lỗi"><ErrorPage /></Titled>} />
          <Route path={ROUTES.NOT_FOUND} element={<Titled title="Không Tìm Thấy Trang"><NotFoundPage /></Titled>} />
        </Route>

        {/* 2. Tuyến đường xác thực (AuthLayout) */}
        <Route element={<AuthLayout />}>
          <Route
            path={ROUTES.LOGIN}
            element={
              <GuestRoute>
                <Titled title="Đăng Nhập"><LoginPage /></Titled>
              </GuestRoute>
            }
          />
          <Route
            path={ROUTES.REGISTER}
            element={
              <GuestRoute>
                <Titled title="Đăng Ký"><RegisterPage /></Titled>
              </GuestRoute>
            }
          />
          <Route path={ROUTES.FORGOT_PASSWORD} element={<Titled title="Quên Mật Khẩu"><ForgotPasswordPage /></Titled>} />
          <Route path={ROUTES.RESET_PASSWORD} element={<Titled title="Đặt Lại Mật Khẩu"><ResetPasswordPage /></Titled>} />
          <Route path={ROUTES.VERIFY_EMAIL} element={<Titled title="Xác Thực Email"><VerifyEmailPage /></Titled>} />
        </Route>

        {/* 3. Tuyến đường sau xác thực (AppLayout) */}
        <Route element={<AppLayout />}>
          <Route
            path={ROUTES.PROFILE}
            element={
              <ProtectedRoute>
                <Titled title="Hồ Sơ Cá Nhân"><ProfilePage /></Titled>
              </ProtectedRoute>
            }
          />
          <Route
            path={ROUTES.PHILANTHROPIST_HUB}
            element={
              <ProtectedRoute>
                <Titled title="Không Gian Nhà Từ Thiện"><PhilanthropistHubPage /></Titled>
              </ProtectedRoute>
            }
          />
          <Route
            path={ROUTES.PHILANTHROPIST_REGISTER}
            element={
              <ProtectedRoute>
                <Titled title="Đăng Ký Nhà Từ Thiện"><PhilanthropistRegisterPage /></Titled>
              </ProtectedRoute>
            }
          />
        </Route>

        {/* 4. Tuyến đường Quản trị (AdminLayout + guard vai trò Admin) */}
        <Route
          element={
            <AdminRoute>
              <AdminLayout />
            </AdminRoute>
          }
        >
          <Route path={ROUTES.ADMIN_DASHBOARD} element={<Titled title="Quản trị • Tổng quan"><AdminDashboardPage /></Titled>} />
          <Route path={ROUTES.ADMIN_PHILANTHROPIST_REQUESTS} element={<Titled title="Quản trị • Thẩm định Nhà từ thiện"><AdminPhilanthropistRequestsPage /></Titled>} />
          <Route path={ROUTES.ADMIN_USERS} element={<Titled title="Quản trị • Tình nguyện viên"><AdminUsersPage /></Titled>} />
          <Route path="/admin/volunteers" element={<Navigate to={ROUTES.ADMIN_USERS} replace />} />
          <Route path={ROUTES.ADMIN_DONATIONS} element={<Titled title="Quản trị • Quyên góp"><AdminDonationsPage /></Titled>} />
          <Route path={ROUTES.ADMIN_CAMPAIGNS} element={<Titled title="Quản trị • Chiến dịch"><AdminCausesPage /></Titled>} />
          <Route path="/admin/campaigns/new" element={<Titled title="Quản trị • Tạo chiến dịch mới"><AdminCampaignEditorPage /></Titled>} />
          <Route path="/admin/campaigns/:id" element={<Titled title="Quản trị • Chỉnh sửa chiến dịch"><AdminCampaignEditorPage /></Titled>} />
          <Route path="/admin/causes" element={<Navigate to={ROUTES.ADMIN_CAMPAIGNS} replace />} />
          <Route path={ROUTES.ADMIN_PROGRAMMES} element={<Titled title="Quản trị • Chương trình"><AdminProgrammesPage /></Titled>} />
          <Route path={ROUTES.ADMIN_NGOS} element={<Titled title="Quản trị • Tổ chức NGO"><AdminNgosPage /></Titled>} />
          <Route path={ROUTES.ADMIN_ABOUT} element={<Titled title="Quản trị • Nội dung About"><AdminAboutCmsPage /></Titled>} />
          <Route path={ROUTES.ADMIN_GALLERY} element={<Titled title="Quản trị • Thư viện"><AdminGalleryPage /></Titled>} />
          <Route path={ROUTES.ADMIN_PARTNERS} element={<Titled title="Quản trị • Đối tác"><AdminPartnersPage /></Titled>} />
          <Route path={ROUTES.ADMIN_QUERIES} element={<Titled title="Quản trị • Hỗ trợ"><AdminQueriesPage /></Titled>} />
        </Route>
      </Routes>
    </Suspense>
  )
}
