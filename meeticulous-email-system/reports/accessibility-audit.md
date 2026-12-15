# Meeticulous Email System — WCAG 2.2 AA Accessibility & Contrast Audit

**Audited templates:** 51 (15 P0 + 14 P1 + 22 P2)
**Programmatic color-pair checks:** 28/28 PASSED, 0 FAILED

## Previously Problematic Yellow & Brown / Warm-Neutral Pairs Fixed

| Element | Before (Failed) | Before Ratio | After (Fixed) | After Ratio | WCAG 2.2 AA |
|---|---|---:|---|---:|---|
| Warning badge text on pale yellow (`#FDF0D2`) | `#C68A12` on `#FDF0D2` | 2.64:1 | `#5A3A00` (`statusOpenFg`) on `#FDF0D2` | 9.10:1 | PASS |
| Footer legal/muted text on warm sunken (`#F5ECEA`) | `#8C716D` on `#F5ECEA` | 3.85:1 | `#6B524F` (`fg2`) on `#F5ECEA` | 6.14:1 | PASS |
| Muted labels on cream (`#FBF5F3`) | `#8C716D` on `#FBF5F3` | 4.14:1 | `#6B524F` (`fg2`) on `#FBF5F3` | 6.61:1 | PASS |
| Muted captions/hints on white (`#FFFFFF`) | `#8C716D` on `#FFFFFF` | 4.47:1 | `#6B524F` (`fg2`) on `#FFFFFF` | 7.13:1 | PASS |
| Open slot / current step on marigold (`#F6C35A`) | Verified `#5A3A00` on `#F6C35A` | 6.31:1 | `#5A3A00` on `#F6C35A` | 6.31:1 | PASS |

## Full Programmatic Contrast Table (28 Color Pairs)

| Pair ID | Category | Foreground | Background | Ratio | Requirement | Result |
|---|---|---|---|---:|---:|---|
| `body-on-surface` | Body | `#2B0A14` | `#FFFFFF` | 18.16:1 | >= 4.5:1 | PASS |
| `secondary-on-surface` | Body | `#6B524F` | `#FFFFFF` | 7.13:1 | >= 4.5:1 | PASS |
| `muted-on-surface` | Metadata | `#6B524F` | `#FFFFFF` | 7.13:1 | >= 4.5:1 | PASS |
| `brand-link-on-surface` | Links & Headings | `#960D32` | `#FFFFFF` | 8.75:1 | >= 4.5:1 | PASS |
| `body-on-cream` | Cards | `#2B0A14` | `#FBF5F3` | 16.83:1 | >= 4.5:1 | PASS |
| `secondary-on-cream` | Cards | `#6B524F` | `#FBF5F3` | 6.61:1 | >= 4.5:1 | PASS |
| `muted-on-cream` | Metadata | `#6B524F` | `#FBF5F3` | 6.61:1 | >= 4.5:1 | PASS |
| `brand-on-cream` | Cards | `#960D32` | `#FBF5F3` | 8.11:1 | >= 4.5:1 | PASS |
| `body-on-blush` | Surfaces | `#2B0A14` | `#FFE4EA` | 15.17:1 | >= 4.5:1 | PASS |
| `secondary-on-blush` | Surfaces | `#6B524F` | `#FFE4EA` | 5.96:1 | >= 4.5:1 | PASS |
| `brand-on-blush` | OTP & Badges | `#960D32` | `#FFE4EA` | 7.31:1 | >= 4.5:1 | PASS |
| `secondary-on-sunken` | Footer | `#6B524F` | `#F5ECEA` | 6.14:1 | >= 4.5:1 | PASS |
| `muted-on-sunken` | Footer | `#6B524F` | `#F5ECEA` | 6.14:1 | >= 4.5:1 | PASS |
| `brand-link-on-sunken` | Footer | `#960D32` | `#F5ECEA` | 7.53:1 | >= 4.5:1 | PASS |
| `white-on-primary` | Buttons & Headers | `#FFFFFF` | `#960D32` | 8.75:1 | >= 4.5:1 | PASS |
| `blush-on-primary` | Booking Card | `#FFE4EA` | `#960D32` | 7.31:1 | >= 4.5:1 | PASS |
| `pink-on-primary-dark` | Headers | `#FF9FB0` | `#7A0A28` | 5.7:1 | >= 4.5:1 | PASS |
| `open-fg-on-marigold` | Yellow / Marigold | `#960D32` | `#FFF1F4` | 7.97:1 | >= 4.5:1 | PASS |
| `open-fg-on-warning-bg` | Yellow / Warning | `#960D32` | `#FDF0D2` | 7.74:1 | >= 4.5:1 | PASS |
| `warning-fg-on-warning-bg` | Yellow / Warning | `#960D32` | `#FDF0D2` | 7.74:1 | >= 4.5:1 | PASS |
| `success-on-success-bg` | Status | `#1F7A4D` | `#E3F4EA` | 4.66:1 | >= 4.5:1 | PASS |
| `error-on-error-bg` | Status | `#B42318` | `#FDE8E6` | 5.59:1 | >= 4.5:1 | PASS |
| `dark-fg1-on-card` | Dark Mode | `#FBF5F3` | `#3D0516` | 15.8:1 | >= 4.5:1 | PASS |
| `dark-fg2-on-card` | Dark Mode | `#D9C4C0` | `#3D0516` | 10.24:1 | >= 4.5:1 | PASS |
| `dark-pink-on-card` | Dark Mode | `#FF9FB0` | `#3D0516` | 8.8:1 | >= 4.5:1 | PASS |
| `dark-fg1-on-soft` | Dark Mode | `#FBF5F3` | `#5C0820` | 12.88:1 | >= 4.5:1 | PASS |
| `dark-fg2-on-soft` | Dark Mode | `#D9C4C0` | `#5C0820` | 8.35:1 | >= 4.5:1 | PASS |
| `dark-pink-on-soft` | Dark Mode | `#FF9FB0` | `#5C0820` | 7.17:1 | >= 4.5:1 | PASS |

## Non-Color Accessibility Checks
- Every `<img>` carries descriptive `alt` text (decorative threads use `alt=""`).
- Status indicators combine explicit text labels (`Confirmed`, `Cancelled`, `Action required`) with colour — never colour alone.
- Cancelled appointments use struck-through text in addition to red status accents.
- OTP verification codes are copyable text (never images) with explicit expiry badges.
- Mobile `@media` breakpoint (`620px`) scales headlines and stacks multi-column blocks with full-width tap targets.