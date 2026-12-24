import { lazy, Suspense, useEffect, type ReactNode } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '@/context/useAuth'
import { ROUTES } from './route-paths'
import { PublicLayout, AuthLayout, AppLayout, AdminLayout } from '@/app/layouts'
import { ProtectedRoute, GuestRoute, AdminRoute, LoadingState, ScrollToTop } from '@/components/common'

// Lazy loading cho tất cả các trang
const HomePage = lazy(() => import('@/pages/HomePage').then((m) => ({ default: m.HomePage })))
const CampaignsPage = lazy(() => import('@/pages/campaigns/CampaignsPage').then((m) => ({ default: m.CampaignsPage })))
const CampaignDetailsPage = lazy(() => import('@/pages/campaigns/CampaignDetailsPage').then((m) => ({ default: m.CampaignDetailsPage })))
const DonatePage = lazy(() => import('@/pages/DonatePage').then((m) => ({ default: m.DonatePage })))
const PolicyPage = lazy(() => import('@/pages/content/PolicyPage'))
const AboutPage = lazy(() => import('@/pages/content/AboutPage').then((m) => ({ default: m.AboutPage })))
const AboutCmsPage = lazy(() => import('@/pages/content/AboutCmsPage').then((m) => ({ default: m.AboutCmsPage })))
const TransparencyPage = lazy(() => import('@/pages/content/TransparencyPage').then((m) => ({ default: m.TransparencyPage })))
const DonationTrackPage = lazy(() => import('@/pages/DonationTrackPage').then((m) => ({ default: m.DonationTrackPage })))
const ProgrammesPage = lazy(() => import('@/pages/programmes/ProgrammesPage').then((m) => ({ default: m.ProgrammesPage })))
const PartnersPage = lazy(() => import('@/pages/content/PartnersPage').then((m) => ({ default: m.PartnersPage })))
const ContactPage = lazy(() => import('@/pages/content/ContactPage').then((m) => ({ default: m.ContactPage })))
const LoginPage = lazy(() => import('@/pages/auth/LoginPage').then((m) => ({ default: m.LoginPage })))
const RegisterPage = lazy(() => import('@/pages/auth/RegisterPage').then((m) => ({ default: m.RegisterPage })))
const ForgotPasswordPage = lazy(() => import('@/pages/auth/ForgotPasswordPage').then((m) => ({ default: m.ForgotPasswordPage })))
const ResetPasswordPage = lazy(() => import('@/pages/auth/ResetPasswordPage').then((m) => ({ default: m.ResetPasswordPage })))
const VerifyEmailPage = lazy(() => import('@/pages/auth/VerifyEmailPage').then((m) => ({ default: m.VerifyEmailPage })))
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
const AdminCausesPage = lazy(() => import('@/pages/campaigns/AdminCausesPage').then((m) => ({ default: m.AdminCausesPage })))
const AdminCampaignEditorPage = lazy(() => import('@/pages/campaigns/AdminCampaignEditorPage').then((m) => ({ default: m.AdminCampaignEditorPage })))
const AdminProgrammesPage = lazy(() => import('@/pages/programmes/AdminProgrammesPage').then((m) => ({ default: m.AdminProgrammesPage })))
const AdminNgosPage = lazy(() => import('@/pages/content/AdminNgosPage').then((m) => ({ default: m.AdminNgosPage })))
const AdminAboutCmsPage = lazy(() => import('@/pages/content/AdminAboutCmsPage').then((m) => ({ default: m.AdminAboutCmsPage })))
const AdminGalleryPage = lazy(() => import('@/pages/admin/AdminGalleryPage').then((m) => ({ default: m.AdminGalleryPage })))
const AdminPartnersPage = lazy(() => import('@/pages/content/AdminPartnersPage').then((m) => ({ default: m.AdminPartnersPage })))
const AdminQueriesPage = lazy(() => import('@/pages/admin/AdminQueriesPage').then((m) => ({ default: m.AdminQueriesPage })))

const BASE_TITLE = 'Rooted Together'

/** Cập nhật document.title theo tuyến đường và ngôn ngữ hiện tại */
function Titled({ titleKey, children }: { titleKey: string; children: ReactNode }) {
  const { t, i18n } = useTranslation('pages')
  const resolvedTitle = t(`routeTitles.${titleKey}`)
  useEffect(() => {
    document.title = `${resolvedTitle} • ${BASE_TITLE}`
    return () => {
      document.title = BASE_TITLE
    }
  }, [resolvedTitle, i18n.language])
  return <>{children}</>
}

function PhilanthropistRoute() {
  const { user } = useAuth()
  const allowed = user?.roles?.some(role => ['admin', 'philanthropist'].includes(role.toLowerCase()))
  return allowed
    ? <Titled titleKey="philanthropistHub"><PhilanthropistHubPage /></Titled>
    : <Navigate to={ROUTES.PHILANTHROPIST_REGISTER} replace />
}

export function AppRoutes() {
  return (
    <Suspense fallback={<LoadingState fullScreen />}>
      <ScrollToTop />
      <Routes>
        {/* 1. Tuyến đường công khai (PublicLayout) */}
        <Route element={<PublicLayout />}>
          <Route path={ROUTES.HOME} element={<HomePage />} />
          <Route path={ROUTES.CAMPAIGNS} element={<Titled titleKey="campaigns"><CampaignsPage /></Titled>} />
          <Route path={ROUTES.CAMPAIGN_DETAILS} element={<Titled titleKey="campaignDetails"><CampaignDetailsPage /></Titled>} />
          <Route path="/causes/:idOrSlug" element={<Titled titleKey="campaignDetails"><CampaignDetailsPage /></Titled>} />
          <Route path="/causes" element={<Navigate to={ROUTES.CAMPAIGNS} replace />} />
          <Route
            path={ROUTES.DONATE}
            element={
              <ProtectedRoute>
                <Titled titleKey="donate">
                  <DonatePage />
                </Titled>
              </ProtectedRoute>
            }
          />
          <Route path={ROUTES.TERMS} element={<Titled titleKey="terms"><PolicyPage kind="terms" /></Titled>} />
          <Route path={ROUTES.PRIVACY} element={<Titled titleKey="privacy"><PolicyPage kind="privacy" /></Titled>} />
          <Route path={ROUTES.ABOUT} element={<Titled titleKey="about"><AboutPage /></Titled>} />
          <Route path={`${ROUTES.ABOUT}/:slug`} element={<Titled titleKey="aboutCms"><AboutCmsPage /></Titled>} />
          <Route path={ROUTES.TRANSPARENCY} element={<Titled titleKey="transparency"><TransparencyPage /></Titled>} />
          <Route path={ROUTES.DONATION_TRACK} element={<Titled titleKey="donationTrack"><DonationTrackPage /></Titled>} />
          <Route path={ROUTES.PROGRAMMES} element={<Titled titleKey="programmes"><ProgrammesPage /></Titled>} />
          <Route path={ROUTES.PARTNERS} element={<Titled titleKey="partners"><PartnersPage /></Titled>} />
          <Route path={ROUTES.CONTACT} element={<Titled titleKey="contact"><ContactPage /></Titled>} />
          <Route path={ROUTES.ERROR} element={<Titled titleKey="error"><ErrorPage /></Titled>} />
          <Route path={ROUTES.NOT_FOUND} element={<Titled titleKey="notFound"><NotFoundPage /></Titled>} />
        </Route>

        {/* 2. Tuyến đường xác thực (AuthLayout) */}
        <Route element={<AuthLayout />}>
          <Route
            path={ROUTES.LOGIN}
            element={
              <GuestRoute>
                <Titled titleKey="login"><LoginPage /></Titled>
              </GuestRoute>
            }
          />
          <Route
            path={ROUTES.REGISTER}
            element={
              <GuestRoute>
                <Titled titleKey="register"><RegisterPage /></Titled>
              </GuestRoute>
            }
          />
          <Route path={ROUTES.FORGOT_PASSWORD} element={<Titled titleKey="forgotPassword"><ForgotPasswordPage /></Titled>} />
          <Route path={ROUTES.RESET_PASSWORD} element={<Titled titleKey="resetPassword"><ResetPasswordPage /></Titled>} />
          <Route path={ROUTES.VERIFY_EMAIL} element={<Titled titleKey="verifyEmail"><VerifyEmailPage /></Titled>} />
        </Route>

        {/* 3. Tuyến đường sau xác thực (AppLayout) */}
        <Route element={<AppLayout />}>
          <Route
            path={ROUTES.PROFILE}
            element={
              <ProtectedRoute>
                <Titled titleKey="profile"><ProfilePage /></Titled>
              </ProtectedRoute>
            }
          />
          <Route
            path={ROUTES.PHILANTHROPIST_HUB}
            element={
              <ProtectedRoute>
                <PhilanthropistRoute />
              </ProtectedRoute>
            }
          />
          <Route
            path={ROUTES.PHILANTHROPIST_REGISTER}
            element={
              <ProtectedRoute>
                <Titled titleKey="philanthropistRegister"><PhilanthropistRegisterPage /></Titled>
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
          <Route path={ROUTES.ADMIN_DASHBOARD} element={<Titled titleKey="adminDashboard"><AdminDashboardPage /></Titled>} />
          <Route path={ROUTES.ADMIN_PHILANTHROPIST_REQUESTS} element={<Titled titleKey="adminPhilanthropistRequests"><AdminPhilanthropistRequestsPage /></Titled>} />
          <Route path={ROUTES.ADMIN_USERS} element={<Titled titleKey="adminUsers"><AdminUsersPage /></Titled>} />
          <Route path="/admin/volunteers" element={<Navigate to={ROUTES.ADMIN_USERS} replace />} />
          <Route path={ROUTES.ADMIN_DONATIONS} element={<Titled titleKey="adminDonations"><AdminDonationsPage /></Titled>} />
          <Route path={ROUTES.ADMIN_CAMPAIGNS} element={<Titled titleKey="adminCampaigns"><AdminCausesPage /></Titled>} />
          <Route path="/admin/campaigns/new" element={<Titled titleKey="adminCampaignNew"><AdminCampaignEditorPage /></Titled>} />
          <Route path="/admin/campaigns/:id" element={<Titled titleKey="adminCampaignEdit"><AdminCampaignEditorPage /></Titled>} />
          <Route path="/admin/causes" element={<Navigate to={ROUTES.ADMIN_CAMPAIGNS} replace />} />
          <Route path={ROUTES.ADMIN_PROGRAMMES} element={<Titled titleKey="adminProgrammes"><AdminProgrammesPage /></Titled>} />
          <Route path={ROUTES.ADMIN_NGOS} element={<Titled titleKey="adminNgos"><AdminNgosPage /></Titled>} />
          <Route path={ROUTES.ADMIN_ABOUT} element={<Titled titleKey="adminAbout"><AdminAboutCmsPage /></Titled>} />
          <Route path={ROUTES.ADMIN_GALLERY} element={<Titled titleKey="adminGallery"><AdminGalleryPage /></Titled>} />
          <Route path={ROUTES.ADMIN_PARTNERS} element={<Titled titleKey="adminPartners"><AdminPartnersPage /></Titled>} />
          <Route path={ROUTES.ADMIN_QUERIES} element={<Titled titleKey="adminQueries"><AdminQueriesPage /></Titled>} />
        </Route>
      </Routes>
    </Suspense>
  )
}
