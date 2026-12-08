# Extractable Components Catalog

This catalog lists UI components suitable for extraction as reusable `DraftComponent` entities on the Superdesign canvas.

---

## Layout Components

### AppHeader
- **Source**: `frontend/src/components/common/AppHeader.tsx`
- **Category**: `layout`
- **Description**: Main top navigation bar with circular brand badge, links, CTA donate button, language toggle, and authenticated user dropdown.
- **Extractable props**:
  - `activeHref` (string, default: `"/"`)
  - `isAuthenticated` (boolean, default: `false`)
  - `userName` (string, default: `""`)
- **Hardcoded**: Brand name "Rooted Together", logo Leaf icon, navigation items list, dropdown structure, all CSS tokens.

### AdminSidebar
- **Source**: `frontend/src/layouts/AdminLayout.tsx`
- **Category**: `layout`
- **Description**: Deep ink navigation sidebar for the admin portal with grouped management & CMS sections, icons, and logout button.
- **Extractable props**:
  - `activeHref` (string, default: `"/admin"`)
  - `notificationCount` (number, default: `3`)
- **Hardcoded**: Brand header, menu grouping labels ("Management", "Support & CMS"), Lucide icon bindings, ink background styling.

### FooterSection
- **Source**: `frontend/src/components/home/FooterSection.tsx`
- **Category**: `layout`
- **Description**: Four-column dark ink footer featuring mission statement, quick navigation links, contact info, and newsletter signup.
- **Extractable props**:
  - `newsletterEmail` (string, default: `""`)
- **Hardcoded**: Social links (Instagram, Facebook, X), brand tagline, office address, copyright text.

---

## Basic Components

### CampaignCard
- **Source**: `frontend/src/components/causes/CampaignCard.tsx`
- **Category**: `basic`
- **Description**: Fundraising campaign card featuring cover photo, urgency tag, category title, progress bar, funded amount, and direct Donate CTA.
- **Extractable props**:
  - `id` (string)
  - `title` (string)
  - `category` (string)
  - `urgency` (`"normal"` | `"urgent"` | `"critical"`)
  - `raisedAmount` (number)
  - `goalAmount` (number)
  - `coverImage` (string)
- **Hardcoded**: Layout ratio, font classes (`serif`, `font-sans`), rounded-2xl border styling, Details link, Donate button colors.

### Button
- **Source**: `frontend/src/components/ui/button.tsx`
- **Category**: `basic`
- **Description**: Universal action button with variants (default terracotta/forest, outline, ghost, link) and size options.
- **Extractable props**:
  - `variant` (`"default"` | `"destructive"` | `"outline"` | `"secondary"` | `"ghost"` | `"link"`)
  - `size` (`"default"` | `"sm"` | `"lg"` | `"icon"`)
  - `isLoading` (boolean, default: `false`)
  - `disabled` (boolean, default: `false`)
- **Hardcoded**: Border radius, transition curve, focus-visible ring styles.

### Badge
- **Source**: `frontend/src/components/ui/badge.tsx`
- **Category**: `basic`
- **Description**: Small rounded tag for statuses, categories, and tier levels.
- **Extractable props**:
  - `variant` (`"default"` | `"secondary"` | `"destructive"` | `"outline"` | `"success"`)
- **Hardcoded**: Pill border radius, padding, text font size (`text-xs`).

### Card
- **Source**: `frontend/src/components/ui/card.tsx`
- **Category**: `basic`
- **Description**: Flexible content card container with header, title, description, content, and footer regions.
- **Extractable props**:
  - `className` (string)
- **Hardcoded**: Border styling, rounded corners (`rounded-2xl`), shadow.
