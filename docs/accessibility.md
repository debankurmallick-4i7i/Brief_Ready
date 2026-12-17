# Accessibility & Mobile Audit

- **Date:** 2026-12-17
- **Branch:** `feature/quality`
- **Tooling:** `axe-core` + `jsdom` (`scripts/run-axe.ts`, `tests/accessibility.test.ts`), WCAG 2.1 AA mathematical hex contrast verification, and static responsive layout review (`360px+`).
- **Scope note:** Automated `axe-core` structural/ARIA/label audits ran across 7 screens × 2 themes (`14` full DOM renders). Note that `jsdom` does not compute pixel-rendered layout or CSS `color-contrast`, so contrast was verified mathematically against the exact light/dark surface palette tokens; interactive Chrome DevTools width inspection (`360px–1920px`) was not run automatically because Chrome remote debugging (`DevToolsActivePort`) was unavailable on the test machine.

---

## Before (Baseline Audit)

### 1. `axe-core` results across screens

| Screen | Light violations | Dark violations | Issue details |
|---|---:|---:|---|
| `RequestInput` | 0 | 0 | — |
| `StyleCatalog+Attachments` | **1 (critical)** | **1 (critical)** | `label`: hidden file `<input id="image-upload" type="file" className="sr-only">` lacked an accessible label (`<label>` or `aria-label`). |
| `AboutYou` | 0 | 0 | — |
| `QuestionsPanel` | 0 | 0 | — |
| `Review+Original+Reality+Trust` | 0 | 0 | — |
| `BriefEditor+Trust` | 0 | 0 | — |
| `ClarifyClientPage` | 0 | 0 | — |

### 2. Additional manual audit findings (Keyboard, Focus, Contrast, Mobile)

1. **Contrast on muted labels (`#71717a` / `text-zinc-500` on tinted surfaces):**
   - `#71717a` on `#F4F4F5` (light tile/step chip): `~4.37:1` (below `4.5:1` WCAG AA).
   - `#71717a` on `#1C1C21` (dark inner tile): `~3.55:1` (below `4.5:1` WCAG AA).
2. **Keyboard skip link & disclosure `<summary>` focus:**
   - No skip-to-main-content link above header navigation.
   - Collapsible `<summary>` elements (`BriefEditor`, `RealityCheckPanel`, `ClarifyClientPage`) relied on default browser focus rings without explicit `focus-visible` indigo outlines.
3. **360px mobile layout audit:**
   - Header (`New request`, `Animation on`, `Dark/Light`), 6-step bar (`grid-cols-3`), Written Brief share toolbar, and Review cards wrap cleanly (`flex-wrap`, `min-w-0`, `[overflow-wrap:anywhere]`) without fixed wide pixel widths.

---

## Fixes Applied

1. **`src/components/StyleAttachments.tsx`:** Added `aria-label="Attach up to 3 images (JPG, PNG, WEBP)"` to `#image-upload` to eliminate the critical missing-label violation.
2. **`src/App.tsx`:** Added keyboard-only `"Skip to main content"` link targeting `#main-content` (`<main id="main-content">`).
3. **`src/components/BriefEditor.tsx`, `src/components/RealityCheckPanel.tsx`, `src/components/ClarifyClientPage.tsx`:** Added explicit `focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:focus-visible:outline-indigo-400` on every `<summary>` disclosure element.
4. **WCAG AA muted text contrast:** Upgraded `text-zinc-500` on card/tile metadata, counters, and step chips to `text-zinc-600` (`#52525b`) in light mode and `dark:text-zinc-400` (`#a1a1aa`) in dark mode across `App.tsx`, `StyleAttachments.tsx`, `OriginalPanel.tsx`, `RealityCheckPanel.tsx`, `TrustReportPanel.tsx`, and `BriefEditor.tsx`.

---

## After (Verified Results)

### 1. `axe-core` results across screens

| Screen | Light violations | Dark violations |
|---|---:|---:|
| `RequestInput` | 0 | 0 |
| `StyleCatalog+Attachments` | 0 | 0 |
| `AboutYou` | 0 | 0 |
| `QuestionsPanel` | 0 | 0 |
| `Review+Original+Reality+Trust` | 0 | 0 |
| `BriefEditor+Trust` | 0 | 0 |
| `ClarifyClientPage` | 0 | 0 |

### 2. Verified Surface & Text Contrast Ratios (`>= 4.5:1` WCAG AA)

| Pair | Foreground | Background | Verified >= 4.5:1 |
|---|---|---|---|
| Light body text | `#18181b` | `#f4f4f5` | Yes |
| Light card muted label | `#52525b` | `#ffffff` | Yes |
| Light tile muted label | `#52525b` | `#fafafa` | Yes |
| Light accent button | `#ffffff` | `#4f46e5` | Yes |
| Dark body text | `#f4f4f5` | `#09090b` | Yes |
| Dark card muted label | `#a1a1aa` | `#151518` | Yes |
| Dark tile muted label | `#a1a1aa` | `#1c1c21` | Yes |
| Dark accent text | `#818cf8` | `#151518` | Yes |

Regression checks are enforced in [`tests/accessibility.test.ts`](../tests/accessibility.test.ts).
