# Component Dependency Trees for Key Pages

This document maps out the component tree and dependencies for the key pages in the application. Use this tree as the candidate set of `--context-file` arguments when designing or reproducing pages.

---

## `/` (Home Page)
- **Entry**: `frontend/src/pages/HomePage.tsx`
- **Layout**: `frontend/src/layouts/PublicLayout.tsx`
- **Dependencies**:
  - `frontend/src/layouts/PublicLayout.tsx`
    - `frontend/src/components/common/AppHeader.tsx`
      - `frontend/src/components/common/LanguageSwitcher.tsx`
      - `frontend/src/hooks/useAuth.ts`
  - `frontend/src/components/home/HeroSection.tsx`
  - `frontend/src/components/home/AboutSection.tsx`
  - `frontend/src/components/home/CausesSection.tsx`
    - `frontend/src/components/causes/CampaignCard.tsx`
      - `frontend/src/utils/charityCalculations.ts`
  - `frontend/src/components/home/ImpactStatistics.tsx`
  - `frontend/src/components/home/CommunityTestimonialsSection.tsx`
  - `frontend/src/components/home/CallToActionSection.tsx`
  - `frontend/src/components/home/FooterSection.tsx`
  - `frontend/src/hooks/queries.ts`

---

## `/campaigns` (Campaigns Listing Page)
- **Entry**: `frontend/src/pages/CampaignsPage.tsx`
- **Layout**: `frontend/src/layouts/PublicLayout.tsx`
- **Dependencies**:
  - `frontend/src/layouts/PublicLayout.tsx`
    - `frontend/src/components/common/AppHeader.tsx`
  - `frontend/src/components/causes/CampaignCard.tsx`
    - `frontend/src/utils/charityCalculations.ts`
  - `frontend/src/components/causes/StoryDetailModal.tsx`
  - `frontend/src/context/DonationModalContext.tsx`
  - `frontend/src/routes/route-paths.ts`

---

## `/campaigns/:idOrSlug` (Campaign Details Page)
- **Entry**: `frontend/src/pages/CampaignDetailsPage.tsx`
- **Layout**: `frontend/src/layouts/PublicLayout.tsx`
- **Dependencies**:
  - `frontend/src/layouts/PublicLayout.tsx`
    - `frontend/src/components/common/AppHeader.tsx`
  - `frontend/src/components/home/FooterSection.tsx`
  - `frontend/src/components/ui/button.tsx`
  - `frontend/src/components/ui/card.tsx`
  - `frontend/src/components/ui/badge.tsx`
  - `frontend/src/utils/charityCalculations.ts`
  - `frontend/src/utils/format.ts`

---

## `/donate` (Donation Flow Page)
- **Entry**: `frontend/src/pages/DonatePage.tsx`
- **Layout**: `frontend/src/layouts/PublicLayout.tsx`
- **Dependencies**:
  - `frontend/src/layouts/PublicLayout.tsx`
    - `frontend/src/components/common/AppHeader.tsx`
  - `frontend/src/components/home/FooterSection.tsx`
  - `frontend/src/context/DonationModalContext.tsx`
  - `frontend/src/services/donationService.ts`
  - `frontend/src/utils/format.ts`
  - `frontend/src/utils/charityCalculations.ts`

---

## `/admin` (Admin Dashboard)
- **Entry**: `frontend/src/pages/admin/AdminDashboardPage.tsx`
- **Layout**: `frontend/src/layouts/AdminLayout.tsx`
- **Dependencies**:
  - `frontend/src/layouts/AdminLayout.tsx`
    - `frontend/src/hooks/useAuth.ts`
    - `frontend/src/routes/route-paths.ts`
  - `frontend/src/hooks/queries.ts`
  - `frontend/src/utils/format.ts`

---

## `/admin/campaigns/new` & `/:id` (Campaign Editor)
- **Entry**: `frontend/src/pages/admin/AdminCampaignEditorPage.tsx`
- **Layout**: `frontend/src/layouts/AdminLayout.tsx`
- **Dependencies**:
  - `frontend/src/layouts/AdminLayout.tsx`
  - `frontend/src/components/ui/button.tsx`
  - `frontend/src/components/ui/input.tsx`
  - `frontend/src/services/contentService.ts`
  - `frontend/src/routes/route-paths.ts`

---

## `/admin/donations` (Donor Management)
- **Entry**: `frontend/src/pages/admin/AdminDonationsPage.tsx`
- **Layout**: `frontend/src/layouts/AdminLayout.tsx`
- **Dependencies**:
  - `frontend/src/layouts/AdminLayout.tsx`
  - `frontend/src/hooks/queries.ts`
  - `frontend/src/utils/format.ts`

---

## `/admin/users` (Volunteer Management)
- **Entry**: `frontend/src/pages/admin/AdminUsersPage.tsx`
- **Layout**: `frontend/src/layouts/AdminLayout.tsx`
- **Dependencies**:
  - `frontend/src/layouts/AdminLayout.tsx`
  - `frontend/src/hooks/queries.ts`
