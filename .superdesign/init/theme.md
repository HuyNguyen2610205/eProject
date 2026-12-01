# Design System & Theme Tokens

## Part 1 — Compact Token Summary

### Color Palette

#### Rooted Together Brand Colors (Primary public & admin theme)
- `forest`: `#2D7B56` (Primary accent, brand green, buttons, progress fills, badges)
- `leaf`: `#4A9B6F` (Secondary green, subtle highlights, hover states)
- `cream`: `#F5F3F0` (Default warm page background, card surfaces)
- `earth`: `#D4A574` (Warm golden-sand accent, urgent tags, logo badge background, scrollbars)
- `ink`: `#18352A` (Deep dark forest/slate text, footer background, admin sidebar)
- `sage`: `#E3EEE7` (Soft pale green for borders, secondary badges, selection highlights)

#### HarvestHope / Material 3 Tokens (Editorial & Action Palette)
- `primary`: `#9F3C16` (Terracotta)
- `primary-container`: `#BF542C`
- `primary-fixed`: `#FFDBCF`
- `on-primary`: `#FFFFFF`
- `secondary`: `#3A674F` (Forest Green)
- `secondary-container`: `#BCEECF`
- `tertiary`: `#7F5300` (Honey Gold)
- `background`: `#F5FBF3` (Light organic cream/white)
- `surface`: `#F5FBF3`
- `surface-container-low`: `#EFF5ED`
- `on-background`: `#171D18`
- `outline`: `#8A726A`
- `outline-variant`: `#DEC0B7`

#### Dark Mode Tokens
- `background`: `#111612` (Deep Charcoal Green)
- `surface`: `#1A231E` / `#171D18`
- `foreground`: `#ECF2EA`
- `border`: `#2C362F` / `#3A453C`
- `muted`: `#1B221C`

### Typography Scale & Font Families
- **Serif (Headings & Display)**: `"Playfair Display"`, `"Merriweather"`, `Georgia`, `serif`
- **Sans (Body, UI, Data, Navigation)**: `"DM Sans"`, `"Plus Jakarta Sans"`, `system-ui`, `-apple-system`, `sans-serif`
- Font utilities: `.serif`, `.font-serif`, `.font-dm-sans`, `.font-sans`

### Border Radii & Framing
- `rounded-md`: `6px`
- `rounded-lg`: `8px`
- `rounded-xl`: `12px` (Cards, form controls, primary buttons)
- `rounded-2xl`: `16px` (Campaign cards, content cards, feature containers)
- `rounded-3xl`: `24px` (Emergency callouts, modal shells)
- `rounded-full`: `9999px` (Pill badges, category filters, circular avatars, CTA buttons)

### Shadows & Depth
- `shadow-xs`: `0 1px 2px 0 rgba(0, 0, 0, 0.05)`
- `shadow-sm`: `0 1px 3px 0 rgba(0, 0, 0, 0.1), 0 1px 2px -1px rgba(0, 0, 0, 0.1)`
- `shadow-md`: `0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -2px rgba(0, 0, 0, 0.1)`
- `shadow-xl`: `0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1)`

---

## Part 2 — Raw Source Dumps

### `frontend/src/styles/index.css`
```css
@import "tailwindcss";

@theme {
  --color-primary: #9F3C16;
  --color-primary-container: #BF542C;
  --color-primary-fixed: #FFDBCF;
  --color-primary-fixed-dim: #FFB59C;
  --color-on-primary: #FFFFFF;
  --color-on-primary-fixed: #390C00;
  --color-on-primary-fixed-variant: #822801;

  --color-secondary: #3A674F;
  --color-secondary-container: #BCEECF;
  --color-secondary-fixed: #BCEECF;
  --color-secondary-fixed-dim: #A1D1B4;
  --color-on-secondary: #FFFFFF;
  --color-on-secondary-fixed: #002112;
  --color-on-secondary-fixed-variant: #224F39;

  --color-tertiary: #7F5300;
  --color-tertiary-container: #9F6900;
  --color-tertiary-fixed: #FFDDB3;
  --color-tertiary-fixed-dim: #FEBA54;
  --color-on-tertiary: #FFFFFF;
  --color-on-tertiary-fixed: #291800;

  --color-background: #F5FBF3;
  --color-surface: #F5FBF3;
  --color-surface-dim: #D6DCD4;
  --color-surface-variant: #DEE4DC;
  --color-surface-container-low: #EFF5ED;
  --color-surface-container: #EAF0E7;
  --color-surface-container-high: #E4EAE2;
  --color-surface-container-highest: #DEE4DC;
  --color-surface-container-lowest: #FFFFFF;

  --color-on-background: #171D18;
  --color-on-surface: #171D18;
  --color-on-surface-variant: #57423B;
  --color-outline: #8A726A;
  --color-outline-variant: #DEC0B7;

  --color-inverse-surface: #2C322D;
  --color-inverse-on-surface: #ECF2EA;
  --color-inverse-primary: #FFB59C;

  /* Rooted Together Design System Colors */
  --color-forest: #2D7B56;
  --color-leaf: #4A9B6F;
  --color-cream: #F5F3F0;
  --color-earth: #D4A574;
  --color-ink: #18352A;
  --color-sage: #E3EEE7;

  /* Font Families: Playfair Display for Serifs & DM Sans for Clean Modern Body */
  --font-serif: "Playfair Display", "Merriweather", Georgia, Cambria, serif;
  --font-sans: "DM Sans", "Plus Jakarta Sans", system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  --font-playfair: "Playfair Display", Georgia, serif;
  --font-dm-sans: "DM Sans", system-ui, sans-serif;
  --font-merriweather: "Playfair Display", "Merriweather", Georgia, serif;
  --font-plus-jakarta: "DM Sans", "Plus Jakarta Sans", system-ui, sans-serif;
  --font-poppins: "Playfair Display", Georgia, serif;
  --font-inter: "DM Sans", system-ui, sans-serif;
  --font-cinzel: "Playfair Display", Georgia, serif;
  --font-headline: "Playfair Display", Georgia, serif;
  --font-body: "DM Sans", system-ui, sans-serif;
}

:root {
  --background: #F5FBF3;
  --foreground: #171D18;
  --muted: #EFF5ED;
  --muted-foreground: #57423B;
  --border: #DEC0B7;
  --card: #FFFFFF;
  --card-foreground: #171D18;
  --radius: 0.5rem;

  /* HarvestHope Editorial Palette */
  --harvest-terracotta: #9F3C16;
  --harvest-terracotta-dark: #822801;
  --harvest-forest: #3A674F;
  --harvest-forest-dark: #224F39;
  --harvest-gold: #7F5300;
  --harvest-sage: #BCEECF;
  --harvest-linen: #EFF5ED;
  --harvest-ink: #171D18;
}

@media (prefers-color-scheme: dark) {
  :root {
    --background: #111612;
    --foreground: #ECF2EA;
    --muted: #1B221C;
    --muted-foreground: #A1B0A4;
    --border: #3A453C;
    --card: #171D18;
    --card-foreground: #ECF2EA;
  }
}
```
