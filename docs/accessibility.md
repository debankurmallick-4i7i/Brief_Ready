# Accessibility & Mobile Audit

- **Date:** 2026-12-17
- **Branches:** `feature/quality` (`jsdom` baseline) -> `docs/readme` (real Chromium Playwright audit)
- **Tooling:**
  - `playwright-core` + `@axe-core/playwright` running real Google Chrome (`scripts/run-playwright-axe.ts`, WCAG 2.0/2.1 A & AA tags including `color-contrast`) across every desktop (`1366×768`) and mobile (`360×844`) screen in both **Light** and **Dark** themes (`24` full browser audits).
  - `axe-core` + `jsdom` (`scripts/run-axe.ts`, `tests/accessibility.test.ts`) for fast regression testing in CI/Vitest.

---

## Before (Baseline Audits)

### 1. Real Chromium Playwright + `axe-core` Before Fixes (`24` runs, `25` violation groups)

| Screen (Viewport) | Light Violations | Dark Violations | Findings |
|---|---:|---:|---|
| `Intro` (`desktop`) | 0 | 0 | — |
| `RequestInput` (`desktop`) | **1 (serious)** | **1 (serious)** | `label-content-name-mismatch`: `MicButton` (`Voice` vs `aria-label="Dictate client request"`) and Hindi example button (`हिन्दी` vs `aria-label="Fill a Hindi example request"`). |
| `StyleCatalog+Attachments` (`desktop`) | **2 (serious)** | **2 (serious)** | `color-contrast`: `"Best match"` badge (`#ffffff` on `#009966` / `bg-emerald-600`, `3.65:1` < `4.5:1`); `label-content-name-mismatch` on `MicButton`. |
| `AboutYou` (`desktop`) | 0 | 0 | — (tested with `Phone or WhatsApp` selected). |
| `QuestionsPanel` (`desktop`) | **3 (critical, serious)** | **2 (critical, serious)** | `aria-required-children` (**critical**): `role="tablist"` wrapped `<select aria-label="Output language">` and `<p>`; Light `color-contrast` (**serious**): `#71717b` on `#f4f4f5` (`4.39:1`) on sidebar `<p>`; `label-content-name-mismatch` on `MicButton`. |
| `Review+Original+Reality+Trust` (`desktop`) | **2 (critical, serious)** | **1 (critical)** | `aria-required-children` on `role="tablist"`; Light `color-contrast` (`4.39:1`) on sidebar `<p>`. |
| `BriefEditor+Trust` (`desktop`) | **2 (critical, serious)** | **1 (critical)** | `aria-required-children` on `role="tablist"`; Light `color-contrast` (`4.39:1`) on sidebar `<p>`. |
| `BriefEditor+Trust (360px)` (`mobile`) | **1 (critical)** | **1 (critical)** | `aria-required-children` on `role="tablist"`. (`0px` horizontal overflow). |
| `Review+Original+Reality+Trust (360px)` (`mobile`) | **1 (critical)** | **1 (critical)** | `aria-required-children` on `role="tablist"`. (`0px` horizontal overflow). |
| `QuestionsPanel (360px)` (`mobile`) | **2 (critical, serious)** | **2 (critical, serious)** | `aria-required-children` on `role="tablist"`; `label-content-name-mismatch` on `MicButton`. (`0px` horizontal overflow). |
| `ClarifyClientPage (360px)` (`mobile`) | 0 | 0 | — (`0px` horizontal overflow). |
| `ClarifyClientPage` (`desktop`) | 0 | 0 | — |

### 2. Earlier `jsdom` Baseline Fix (`feature/quality`)

- `StyleCatalog+Attachments`: **1 (critical)** `label` violation (`#image-upload` lacked `aria-label`).

---

## Fixes Applied

1. **`src/App.tsx` (Critical `aria-required-children` + Light contrast):**
   - Moved `<div role="tablist" aria-label="Brief sections" aria-orientation="vertical">` so it wraps **only** the three `<button role="tab">` elements, placing the Output language `<label>/<select>` and disclaimer `<p>` as sibling elements in the sticky sidebar wrapper.
   - Upgraded sidebar disclaimer `<p>` from `text-zinc-500` (`4.39:1` on `#f4f4f5`) to `text-zinc-600` (`#52525b`, `>= 7.0:1`).
   - Added keyboard `"Skip to main content"` link targeting `#main-content`.
2. **`src/components/StyleCatalog.tsx` (Serious `color-contrast`):**
   - Changed `"Best match"` badge from `bg-emerald-600` (`#009966`, `3.65:1` with white text) to `bg-emerald-700` (`#047857`, `>= 5.4:1` WCAG AA).
3. **`src/components/MicButton.tsx` (Serious `label-content-name-mismatch`):**
   - Aligned `aria-label` to begin with the exact visible label (`Voice input for ${fieldLabel}` / `Listening · Stop voice input for ${fieldLabel}`).
4. **`src/components/RequestInput.tsx` (Serious `label-content-name-mismatch` & contrast):**
   - Updated Hindi example button `aria-label` to `हिन्दी — fill a Hindi example request` so visible text `हिन्दी` appears inside the accessible name, and darkened `Try:` label (`text-zinc-600`).
5. **`src/components/StyleAttachments.tsx`, `BriefEditor.tsx`, `RealityCheckPanel.tsx`, `ClarifyClientPage.tsx` (Earlier `feature/quality` fixes):**
   - Added `aria-label="Attach up to 3 images (JPG, PNG, WEBP)"` to `#image-upload`, explicit `focus-visible` outlines on `<summary>` disclosures, and upgraded muted metadata labels to `text-zinc-600 dark:text-zinc-400`.

---

## After (Verified Results)

### 1. Real Chromium Playwright + `axe-core` (`24/24` Audits: `0` Violations, `0px` Overflow)

| Screen (Viewport) | Light Violations | Dark Violations | Horizontal Overflow |
|---|---:|---:|---|
| `Intro` (`desktop`) | 0 | 0 | `0px` |
| `RequestInput` (`desktop`) | 0 | 0 | `0px` |
| `StyleCatalog+Attachments` (`desktop`) | 0 | 0 | `0px` |
| `AboutYou` (`desktop`) | 0 | 0 | `0px` |
| `QuestionsPanel` (`desktop`) | 0 | 0 | `0px` |
| `Review+Original+Reality+Trust` (`desktop`) | 0 | 0 | `0px` |
| `BriefEditor+Trust` (`desktop`) | 0 | 0 | `0px` |
| `BriefEditor+Trust (360px)` (`mobile`) | 0 | 0 | `0px` |
| `Review+Original+Reality+Trust (360px)` (`mobile`) | 0 | 0 | `0px` |
| `QuestionsPanel (360px)` (`mobile`) | 0 | 0 | `0px` |
| `ClarifyClientPage (360px)` (`mobile`) | 0 | 0 | `0px` |
| `ClarifyClientPage` (`desktop`) | 0 | 0 | `0px` |

### 2. Surface & Badge Contrast (`>= 4.5:1` WCAG AA)

| Pair | Foreground | Background | Verified >= 4.5:1 |
|---|---|---|---|
| Light body text | `#18181b` | `#f4f4f5` | Yes |
| Light card muted label | `#52525b` | `#ffffff` | Yes |
| Light page/tile muted label | `#52525b` | `#f4f4f5` | Yes |
| Light accent button | `#ffffff` | `#4f46e5` | Yes |
| Best-match badge | `#ffffff` | `#047857` | Yes |
| Dark body text | `#f4f4f5` | `#09090b` | Yes |
| Dark card muted label | `#a1a1aa` | `#151518` | Yes |
| Dark tile muted label | `#a1a1aa` | `#1c1c21` | Yes |
| Dark accent text | `#818cf8` | `#151518` | Yes |

Regression checks: [`tests/accessibility.test.ts`](../tests/accessibility.test.ts) (`jsdom` + contrast math) and [`scripts/run-playwright-axe.ts`](../scripts/run-playwright-axe.ts) (live Chrome Playwright + `@axe-core/playwright`).
