# Routes & Navigation Structure

This document outlines all routes, layout wrappers, and page components.

## Route Mapping Table

| URL Path | Component File | Layout | Description |
|---|---|---|---|
| `/` | `src/pages/HomePage.tsx` | `PublicLayout` | Landing page featuring Hero banner, Impact Statistics, About Story, Causes grid, Programmes, Transparency metrics, and Testimonials. |
| `/campaigns` | `src/pages/CampaignsPage.tsx` | `PublicLayout` | Sector filter bar, campaign search, and responsive grid of active fundraising causes with progress bars and direct donate actions. |
| `/campaigns/:idOrSlug` | `src/pages/CampaignDetailsPage.tsx` | `PublicLayout` | In-depth cause narrative, organizer background, live financial breakdown, donors ledger, and sticky donation widget. |
| `/donate` | `src/pages/DonatePage.tsx` | `PublicLayout` | Step-by-step donation flow (amount selection, frequency, personal details, payment method, success confirmation with confetti). |
| `/about` | `src/pages/AboutPage.tsx` | `PublicLayout` | Mission, leadership council, organizational values, and historical milestones. |
| `/transparency` | `src/pages/TransparencyPage.tsx` | `PublicLayout` | Financial disclosures, audited annual reports, fund distribution breakdowns, and governance audits. |
| `/programmes` | `src/pages/ProgrammesPage.tsx` | `PublicLayout` | Ongoing social and environmental initiatives, field updates, and community action steps. |
| `/partners` | `src/pages/PartnersPage.tsx` | `PublicLayout` | Corporate, NGO, and government partners backing grassroots initiatives. |
| `/contact` | `src/pages/ContactPage.tsx` | `PublicLayout` | Inquiries form, field office addresses, and volunteer coordination desk. |
| `/login` | `src/pages/LoginPage.tsx` | `AuthLayout` | Member/admin login with email and password credentials. |
| `/register` | `src/pages/RegisterPage.tsx` | `AuthLayout` | Community member registration form. |
| `/profile` | `src/pages/ProfilePage.tsx` | `AppLayout` | Authenticated user profile, donation history, and badge achievements. |
| `/admin` | `src/pages/admin/AdminDashboardPage.tsx` | `AdminLayout` | High-level KPI metrics cards (total raised, donor counts, active campaigns, volunteers), live donation feed, and urgent campaigns overview. |
| `/admin/campaigns` | `src/pages/admin/AdminCausesPage.tsx` | `AdminLayout` | Campaign management table with filter by status, quick edits, goal metrics, and delete action. |
| `/admin/campaigns/new` | `src/pages/admin/AdminCampaignEditorPage.tsx` | `AdminLayout` | Campaign authoring tool with rich story editor, category picker, target funds, milestones, and cover upload. |
| `/admin/campaigns/:id` | `src/pages/admin/AdminCampaignEditorPage.tsx` | `AdminLayout` | Campaign modification tool for adjusting fund limits, story updates, and status toggles. |
| `/admin/donations` | `src/pages/admin/AdminDonationsPage.tsx` | `AdminLayout` | Detailed ledger of all financial transactions, donor tiers (Gold, Silver, Bronze), receipts, and export capabilities. |
| `/admin/users` | `src/pages/admin/AdminUsersPage.tsx` | `AdminLayout` | Volunteer directory, skills matching, active volunteer roster, and contact info. |
| `/admin/queries` | `src/pages/admin/AdminQueriesPage.tsx` | `AdminLayout` | User helpdesk tickets, contact form submissions, and message resolution center. |

---

## Router Configuration Source

### `frontend/src/routes/route-paths.ts`
```ts
export const ROUTES = {
  HOME: '/',
  CAMPAIGNS: '/campaigns',
  CAMPAIGN_DETAILS: '/campaigns/:idOrSlug',
  CAUSES: '/campaigns',
  CAUSE_DETAILS: '/causes/:idOrSlug',
  DONATE: '/donate',
  ABOUT: '/about',
  TRANSPARENCY: '/transparency',
  PROGRAMMES: '/programmes',
  PARTNERS: '/partners',
  CONTACT: '/contact',
  LOGIN: '/login',
  REGISTER: '/register',
  FORGOT_PASSWORD: '/forgot-password',
  RESET_PASSWORD: '/reset-password',
  VERIFY_EMAIL: '/verify-email',
  PROFILE: '/profile',
  ERROR: '/error',
  NOT_FOUND: '*',

  // Admin Portal
  ADMIN: '/admin',
  ADMIN_DASHBOARD: '/admin',
  ADMIN_USERS: '/admin/users',
  ADMIN_VOLUNTEERS: '/admin/volunteers',
  ADMIN_DONATIONS: '/admin/donations',
  ADMIN_CAMPAIGNS: '/admin/campaigns',
  ADMIN_CAMPAIGN_CREATE: '/admin/campaigns/new',
  ADMIN_CAMPAIGN_EDIT: '/admin/campaigns/:id',
  ADMIN_CAUSES: '/admin/campaigns',
  ADMIN_PROGRAMMES: '/admin/programmes',
  ADMIN_NGOS: '/admin/ngos',
  ADMIN_ABOUT: '/admin/about',
  ADMIN_GALLERY: '/admin/gallery',
  ADMIN_PARTNERS: '/admin/partners',
  ADMIN_QUERIES: '/admin/queries',
} as const
```
