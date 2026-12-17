# BriefReady

**Team:** Dry Run

BriefReady turns messy client requests (English, Bengali, Hindi, or mixed-language text) into a verified, first-person project brief. Every requirement marked **Confirmed** is anchored to a verbatim quote in the client's original message or an explicit client clarification answer—never guessed, translated into new facts, or invented.

## Core Principles

- **Trust rule ("AI proposes, code verifies, a template writes"):** Every AI-extracted item must match an exact slice of the client's original input (`quote` + `[start, end]` offsets via Unicode NFC normalisation). Claims that add unverified numbers/tools, flip negations (`"do not need login"` -> `"login required"`), or contradict another item are demoted to **Unclear** or flagged.
- **Zero server storage:** Request bodies and client answers are never saved to a database.
- **AI-off resilient:** If no API key is set, quota runs out, or the network drops, rule-based extraction + template brief generation still complete cleanly.
- **No Zod in the browser:** All client-side validation is hand-written; Zod stays strictly on serverless `api/` endpoints.

## Key Features

- **Multilingual Requests & Verified Quotes:** Supports English (`en`), Bengali (`bn`), Hindi (`hi`), and mixed-script text with Unicode offset mapping (`shared/quote.ts`), script detection (`shared/lang.ts`), sentence segmentation on `।`/`॥`/punctuation (`shared/segment.ts`), grapheme-safe highlights (`shared/highlight.ts`), negation & contradiction checks (`shared/verify.ts`), and an Output language selector (`en` / `bn` / `hi`).
- **Trust Report (`TrustReportPanel`):** Displays verified counts per brief—total items, verified quotes, AI claims demoted with reasons, and invented details removed (or an explicit notice when running in rule-only mode).
- **Reality Check (Rule-Based):** Parses budgets (`₹`, `Rs`, `INR`, `$`, `€`, `k`, `lakh`, `crore`, Bengali/Devanagari digits, number words) and deadlines (`shared/realityCheck.ts`), compares against pattern-matched effort ranges (`shared/effortTable.ts`, always labelled **Estimate, not a requirement**), and supports optional in-memory developer hourly rate and weekly hours.
- **Stateless Client Clarification Links:** Encodes open questions into a URL `#c=...` hash fragment (`shared/clarifyLink.ts`) with deflate-raw compression + base64url + a corruption-check checksum. Clients answer in a mobile-friendly view and return a reply link that merges idempotently via `applyAnswer()` (`source: 'client_answer'`).
- **Style & Context Steps:** Lazy-loaded visual style catalog (16 style previews + image reference upload), Indian Rupee (`₹`) default question suggestions (preserving client-stated currencies verbatim), and an **About You** step for sign-off and preferred contact method.
- **Written Brief & Export:** Editable first-person brief with one-click **Copy**, **WhatsApp**, **Open in Gmail**, `mailto:`, **Regenerate**, **Download `.md`**, **Print / PDF** (`@media print` with Bengali & Hindi font support; optional Reality Check estimates only when ticked), and a collapsible structured summary.
- **Voice Input (`MicButton`):** Optional Web Speech API dictation (`en-IN`, `bn-IN`, `hi-IN`) with continuous restart across pauses and automatic hiding on unsupported browsers (such as Firefox).
- **Dark / Light Theme & Tab Persistence:** Follows `prefers-color-scheme` by default with a header toggle remembered in `localStorage`, an optional dark-mode 3D wireframe canvas (`prefers-reduced-motion` aware), and `sessionStorage` draft recovery across page reloads.

## AI Configuration

Google Gemini is the default AI provider (`gemini-3.5-flash-lite` via `GEMINI_MODEL`). OpenAI remains available via `AI_PROVIDER=openai`.

Create `.env.local` (never committed to git) for local API testing:

```env
AI_PROVIDER=gemini
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-3.5-flash-lite

# Optional fallback provider
# OPENAI_API_KEY=your_openai_api_key_here
# OPENAI_MODEL=gpt-5-mini
```

When no key is present, the local dev API plugin and serverless handlers transparently use the deterministic rule-based fallback.

## Getting Started

```bash
npm ci
npm run dev
```

Open `http://localhost:5173/`.

### Common Commands

```bash
npm run typecheck          # Strict TypeScript check
npm test                   # Run Vitest unit & integration suite (26 files, 186 tests)
npm run build              # Production Vite build into dist/
npx tsx scripts/run-gold.ts         # Deterministic rules-only gold set benchmark -> docs/gold-results.md
npx tsx scripts/run-reality-gold.ts # Reality-check gold set run -> docs/reality-results.md
npx tsx scripts/run-ai-gold.ts      # Live Gemini gold-set evaluation (requires GEMINI_API_KEY in .env.local) -> docs/ai-results.md
npx tsx scripts/run-axe.ts          # JSDOM axe-core check across 7 screens x 2 themes -> docs/accessibility.md
npx tsx scripts/run-playwright-axe.ts # Real Chrome Playwright axe-core audit (light + dark, desktop + 360px mobile)
```

## Measured Benchmarks & Accessibility

- **Automated Test Suite (`vitest run`):** `186` passing across `26` test files.
- **Measured Gemini Evaluation (`docs/ai-results.md`, `gemini-3.5-flash-lite`):**
  - Requests evaluated: `26/26` (`26/26` AI succeeded, `0` fallbacks, `0` errors)
  - Confirmed quotes found verbatim: `100.0%` (`57/57`)
  - Claim verification failures: `0/57`
  - Vague-term recall: `100.0%` (`31/31`, matching expected vague terms inside verified AI phrase-level `unclear` quotes via `findQuote`)
  - Missing-decision recall: `94.2%` (`129/137`)
- **Deterministic Rules & Reality Check:** Recorded in [docs/gold-results.md](docs/gold-results.md) and [docs/reality-results.md](docs/reality-results.md).
- **Accessibility (`docs/accessibility.md`):** Real Google Chrome Playwright + `@axe-core/playwright` audit across all screens in light and dark themes (`1366×768` desktop and `360×844` mobile, `24` checks total) passed with `0` WCAG 2.0/2.1 AA violations (including computed `color-contrast`) and `0px` horizontal overflow.

## Privacy & Data Handling

- **Tab Session Storage:** Active draft state (request, analysis, answers, brief, rate/hours) is kept in browser `sessionStorage` so reloads do not re-trigger AI calls and data clears when the tab closes. **New request** asks for confirmation and clears session state.
- **Local Preferences:** Theme choice (`light` / `dark`) and dark-canvas animation toggle are stored in `localStorage`.
- **Voice Dictation:** Supported Chromium browsers send microphone audio to Google's Web Speech service only after an in-session consent prompt.
- **AI Providers:** When server keys are configured, submitted text is sent over HTTPS via `api/` serverless endpoints to Google Gemini (`x-goog-api-key`) or OpenAI (`AI_PROVIDER=openai`). API keys never enter `dist/`.
- **Analytics:** `@vercel/analytics` in `src/main.tsx` configures `beforeSend` to strip `#` and everything after it from `event.url`, keeping stateless `#c=` clarification payloads off analytics logs.

## Known Limits

- Starter Bengali and Hindi vague/cue word lists in `shared/rules.ts` and `shared/checklists.ts` are marked `// NEEDS NATIVE REVIEW` and should be expanded with native speakers.
- Live AI evaluation metrics reflect a single run (`26` gold items) and missing-decision recall (`94.2%`) depends on model variance across runs.
- Automated `axe-core` checks cover static and interactive DOM states in Chrome, while native browser print preview rendering (Bengali/Hindi glyphs), live voice recognition (`SpeechRecognition`), and manual keyboard feel should still be verified directly by a person.

## Project Structure

```text
api/        Vercel serverless endpoints (analyze, questions, styles, transcribe, write-brief, _limit)
docs/       Architecture, Phase 1 notes, accessibility log, and gold/AI/reality evaluation outputs
scripts/    Vite critical CSS & dev API plugins plus gold/AI/reality/axe runners
shared/     Pure analysis, quote verification, Indic i18n, reality check, link codec, and export modules
src/        React 19 + Tailwind CSS 4 UI with lazy-loaded panels and client/developer flows
tests/      Vitest unit, fallback, verification, accessibility, export, and gold-set test suites
```
