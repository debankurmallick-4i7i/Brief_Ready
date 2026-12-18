<div align="center">

<img src="https://capsule-render.vercel.app/api?type=waving&color=gradient&customColorList=6,11,20&height=180&section=header&text=BriefReady&fontSize=62&fontColor=ffffff&animation=fadeIn&fontAlignY=38" alt="BriefReady" width="100%" />

<a href="https://briefready-henna-one.vercel.app">
  <img src="https://readme-typing-svg.demolab.com?font=Fira+Code&weight=600&size=22&pause=1200&color=4F46E5&center=true&vCenter=true&width=760&lines=Clear+requirements%2C+before+the+first+line+of+code.;English%2C+Bengali+and+Hindi.;The+AI+proposes.+Code+verifies." alt="Clear requirements, before the first line of code. English, Bengali and Hindi. The AI proposes, code verifies." />
</a>

<br/>

[![Live app](https://img.shields.io/badge/Live_app-open-4F46E5?style=for-the-badge&logo=vercel&logoColor=white)](https://briefready-henna-one.vercel.app)
[![CI](https://img.shields.io/github/actions/workflow/status/debankurmallick-4i7i/Brief_Ready/ci.yml?branch=main&style=for-the-badge&label=CI&logo=githubactions&logoColor=white)](https://github.com/debankurmallick-4i7i/Brief_Ready/actions)
![Tests](https://img.shields.io/badge/tests-209_passing-16A34A?style=for-the-badge&logo=vitest&logoColor=white)
![Accessibility](https://img.shields.io/badge/axe_audits-24%2F24_clean-16A34A?style=for-the-badge)
![License](https://img.shields.io/badge/license-MIT-64748B?style=for-the-badge)

**Built by Team Dry Run**

[What it does](#what-it-does) · [What is unique](#what-makes-briefready-unique) · [30-second how it works](#how-it-works-30-second-overview) · [Try the demo](#try-the-demo) · [Results](#measured-results) · [Run it](#run-it-locally) · [Known limits](#known-limits) · [Team](#team)

</div>

---

## What it does

Freelancers and small-agency developers lose days — or rebuild whole features — when they misread messy, multilingual client messages written in English, Bengali, Hindi, Banglish, or Hinglish (*"20k should be fine"*, *"online payment lagbe na"*, *"actually make it WhatsApp instead"*). BriefReady turns unstructured client threads into an auditable project brief separated into **Confirmed**, **Unclear**, **Excluded**, **Superseded**, **Missing decisions**, and **Ranked client questions**, plus a client-voice draft email.

> **Core principle: AI understands the client's intent; deterministic verification protects the result.**
> Every confirmed requirement must be grounded in an exact quote from the client's text and survive invariant guards (polarity/negation, certainty/modality, actor/responsibility, numbers/currency/dates, and scope). AI cannot promote guesses, estimates, deferred ideas, or flipped negations into *Confirmed*.

## What makes BriefReady unique

Most brief generators let the model write the brief. BriefReady's engine does the opposite: the model may only *point at* the client's words, and code decides what is allowed to become a requirement. This verification-first design was created and built by **Team Dry Run**.

| What | Why it matters | Where it lives |
|---|---|---|
| **Quote-or-nothing rule** | A *Confirmed* item must carry an exact quote from the client's message, matched across Unicode and Indic scripts | `shared/quote.ts`, `shared/verify.ts` |
| **Invariant guards** | Code vetoes a flipped negation, a hedge turned into a promise, a swapped actor, a changed number or currency (`20k = ২০ হাজার = 20 hazar`) and a narrowed scope | `shared/verify.ts` |
| **Statement ledger** | Reads the thread in order, so *"email"* followed by *"actually WhatsApp"* is resolved as a replacement, *"+iPhone"* as an extension and *"COD only"* as an exclusion | `shared/` (P1.1) |
| **Banglish and Hinglish lexicon** | Handles *"lagbe na"* and *"hazar"* style wording, not just clean English, Bengali or Hindi | `shared/` (P0) |
| **Frozen, hash-pinned test set** | 24 cases fixed by SHA-256 ([`f225f6463ce8`](tests/eval/frozen.sha256)) and never tuned against. Its 3 misses are published, because safety (0 unsafe confirmations) ranks above paraphrase recall | `tests/eval/`, `docs/eval-results.md` |
| **Trust report** | Every brief shows how many quotes were verified and which claims were demoted | `src/components/TrustReportPanel.tsx` |

## Blog

The BriefReady blog lives at `/blog/` on the live site (source file: `public/blog/index.html`), linked directly from the **Blog** button in the app header.

- Designed and built by **Team Dry Run**
- Source repository: [BriefReady Blog](https://github.com/abhibrata2008/briefready-blog)

## Try the demo

1. Run `npm run dev` and open `http://localhost:5173` (works with **no API key** in rules-only mode, or with `GEMINI_API_KEY`).
2. Click **"Load demo conversation"** on the start screen to load a hand-written multilingual thread (English + Banglish + Bengali).
3. Step through **Style → About you → Questions → Review → Brief** — see the full 2–3 minute walkthrough in [`DEMO.md`](DEMO.md).

## How to use

### 1. Paste the client's request

Copy the client's message, email, or notes into the box. You can also click Load demo conversation, pick an example, or use the Voice button. Then click Next.

![The Request page with a demo client message in the box and a Next button below it.](public/guide/step-1-request.png)

### 2. Pick a visual style (optional)

Open a style to see a live preview. Click Use style to add it to your brief, or click Skip to go on without one. You can also add reference images and notes at the bottom of the page.

![The Style page with a grid of visual style cards such as Soft glass, Dark tech and Minimal editorial.](public/guide/step-2-style.png)

### 3. Tell us about you (optional)

Add your name for the sign-off, how the developer should reach you, and the tone you want: Friendly or Formal. Click Continue to run the review, or click Skip to go on without these details.

![The About you page with fields for name, email, contact method, phone number and writing tone.](public/guide/step-3-about.png)

### 4. Answer the questions one at a time

BriefReady asks the open questions one by one. Pick a suggested answer, or write the client's exact words in the box. Click Next for the next question. You can also create a client link, send it to your client, and paste the reply link back here.

![The Questions tab with one question, an answer box and a Next button.](public/guide/step-4-questions.png)

### 5. Review what is clear and what is not

Every item is marked Confirmed, Unclear, or Missing. Click an item to see the client's own words on the left. Answer an item in place to move it to Confirmed, then open the Brief tab when you are done.

![The Review tab with the client's words highlighted on the left and a Confirmed item on the right.](public/guide/step-5-review.png)

### 6. Copy, send, or download the brief

Edit the Written brief if you need to. Then copy it, send it with WhatsApp, Gmail, or your email app, download it as a .md file, or print it as PDF. Your chosen visual style is shown below the brief.

![The Brief tab with an editable written brief and buttons to copy, share, download and print it.](public/guide/step-6-brief.png)

## Tech stack

<p align="center">
  <img src="https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-7-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript 7" />
  <img src="https://img.shields.io/badge/Vite-8-646CFF?style=for-the-badge&logo=vite&logoColor=white" alt="Vite 8" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white" alt="Tailwind CSS 4" />
  <img src="https://img.shields.io/badge/Vercel-Serverless-000000?style=for-the-badge&logo=vercel&logoColor=white" alt="Vercel" />
  <br/>
  <img src="https://img.shields.io/badge/Google_Gemini-default-8E75B2?style=for-the-badge&logo=googlegemini&logoColor=white" alt="Google Gemini" />
  <img src="https://img.shields.io/badge/OpenAI-optional-412991?style=for-the-badge&logo=openai&logoColor=white" alt="OpenAI" />
  <img src="https://img.shields.io/badge/Zod-4-3E67B1?style=for-the-badge&logo=zod&logoColor=white" alt="Zod 4" />
  <img src="https://img.shields.io/badge/Vitest-5-6E9F18?style=for-the-badge&logo=vitest&logoColor=white" alt="Vitest 5" />
  <img src="https://img.shields.io/badge/Web_Speech-API-F59E0B?style=for-the-badge" alt="Web Speech API" />
</p>

## Features

| | Feature | What you get |
|---|---|---|
| 🔍 | **Verified review** | Confirmed, Unclear and Missing items. Click a quote to highlight it in the message |
| ❓ | **Ranked questions** | Up to 7 follow-ups with example answers, ordered by impact |
| 🌏 | **Three languages** | English, Bengali, Hindi and mixed text, quoted in the original script |
| 🎙️ | **Voice input** | Dictate in any of the three; it keeps listening through pauses |
| 🔗 | **Client link** | The client answers on their phone and sends a reply link back. No database |
| ⚖️ | **Reality check** | Compares budget and deadline with rough effort, always labelled as an estimate |
| 🧾 | **Trust report** | Verified quotes and demoted claims, counted for each brief |
| 🖼️ | **Screenshot input** | Upload up to 3 chat screenshots; they are transcribed, then analysed |
| 🎨 | **Style catalog** | 16 visual style previews to pick from |
| 📤 | **Share and export** | Copy, WhatsApp, Gmail, Markdown and PDF |
| 🌗 | **Comfortable UI** | Dark by default with a light option, an animated 3D background in dark mode, and reload-safe sessions |
| 🛟 | **Works with AI off** | Rule-based review if the key, quota or network fails |

## How it works (30-second overview)

1. **AI (or rule fallback) understands:** proposes extracted items, paraphrases, and semantic `(quote, claim)` checks across English, Bengali, Hindi, Banglish, and Hinglish.
2. **Deterministic guards protect:** Layer 2 invariants veto polarity flips, modality strengthening (*"maybe / 20k should be fine"* -> firm), actor swaps, changed numbers/currencies (`20k = ২০ হাজার = 20 hazar`), and scope narrowing; the ordered statement ledger resolves replacements (`email -> WhatsApp`), extensions (`Android -> +iPhone`), and exclusions (`online payment -> COD only`).
3. **Template + Trust Report:** renders only verified items into the brief and records every kept/demoted item in the Trust Report.

```mermaid
flowchart LR
  A[Client message<br/>text, voice or screenshot] --> B[Guard and segment]
  B --> C[Rules & Lexicon]
  C --> D{AI proposes}
  D -->|valid reply| E[Layer 2 Invariant Guards]
  D -->|error or no key| F[Rules-only Fallback]
  E --> G[Ledger & Checklist]
  F --> G
  G --> H[Ranked questions & Reality check]
  H -->|answers or client link| I[Editable brief & Trust report]
```

More detail is in [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## Then and now

| Area | First version | Now |
|---|---|---|
| Languages | English rules only | English, Bengali, Hindi, mixed |
| Input | Text, screenshots | Also voice |
| Getting answers | Copy questions by hand | Client link |
| Verification | Added details and hedge words | Also negation and contradictions, with a trust report |
| Planning | None | Budget and deadline reality check |
| Export | Copy and share | Also Markdown and PDF |
| Design | Single light look | Dark and light, 3D background |
| Automated tests | 46 | 209 (29 files) |
| AI accuracy | Not measured | Measured, see below |
| Evaluation | 20-request smoke set | 26-request smoke set plus 46 hand-written dev and frozen cases |
| Accessibility | Not audited | 24 real-browser axe audits, 0 violations (25 violation groups found and fixed) |

## Measured results

### Latest verification run

Re-run from a clean install of `main` (commit `65c6f94`) after the blog, SEO and How to use changes were merged:

| Check | Result |
|---|---|
| `npm run typecheck` | 0 errors |
| `npm run build` | Passes, 167 modules, built in about 0.5 s |
| `npm test` | **29 test files, 209 tests, 209 passed, 0 failed** |
| Offline eval, `dev.json` | 22 cases, 0 false positives, 0 false negatives |
| Offline eval, `frozen.json` | 24 cases, 0 false positives, 3 conservative misses |
| Rules-only smoke set (26 requests) | 26/26 complete, 38/38 confirmed quotes found in the original, 0 failed the claim check |
| Accessibility (real Chrome + axe, WCAG 2.x A and AA) | 24/24 audits clean in light and dark, 0 px horizontal overflow at 360 px |
| Reality check set | 0 invented budgets, 0 invented dates |
| Largest production chunks | `react-vendor` 218 kB (68 kB gzip), app `index` 60 kB (18 kB gzip) |

**What the 209 tests cover**

| Area | Tests | Files |
|---|---:|---|
| Verification, trust and highlighting | 44 | `verify`, `quote`, `p0-trust`, `p1-ledger`, `trust-report`, `logic-upgrades`, `highlight` |
| Reality check and effort estimates | 34 | `reality-check`, `effort-table` |
| Interface, voice, theme, session and accessibility | 37 | `ui-helpers`, `ui-polish`, `speech`, `theme`, `session`, `background3d`, `accessibility` |
| Pipeline, fallback and evaluation | 31 | `pipeline`, `resilience`, `eval`, `ai-eval` |
| Written brief, summary and export | 28 | `written-brief`, `summary-format`, `export` |
| Languages and numbers | 19 | `lang-rules`, `lang-segment`, `i18n-output`, `rupees` |
| Client link | 8 | `clarify-link` |
| AI provider | 8 | `gemini` |

**What the re-run found**

- The committed rules-only numbers were out of date. The smoke set now confirms **38** items (previously recorded as 40). Two requests changed: `g03` and `g09`. It still shows 0 unverified quotes and 0 failed claim checks, and the result is the same when the clock is pinned to the earlier date, so it does not depend on today's date.
- The reality-check estimates moved for two requests because they are built from the confirmed items. `g03` went from 26–57 h (*conflict*) to 12–29 h (*tight*), and `g09` now shows 0–0 h and *cannot tell*. A "0–0 h" label for an Android app is worth a look, because "no estimate" would read better. Budgets and dates are still never invented.
- The 3 offline misses on `frozen.json` are all honest paraphrases that need Gemini to confirm: `frz-p10`, `frz-p11`, `frz-p12`. One irrelevant question ("pages") still leaks on `frz-t10`.
- On `dev.json`, 2 expected confirmed patterns were missed (`dev-t03`: portfolio, 4 pages). Nothing unsafe was confirmed.
- The Gemini column below was measured on 2026-12-17 and needs an API key, so it was not re-run.

### Offline Deterministic Evaluation (P1.2, CI-safe, no API key)

Evaluated via `npx tsx scripts/run-eval.ts` (full details and explicit misses in [`docs/eval-results.md`](docs/eval-results.md)):

| Dataset | Cases | Pair Precision / Recall | Unsupported Confirmed (FP) | Honest Paraphrases Rejected Offline (FN) | Prohibited Confirmed (Thread FP) | Ledger Resolved | Duplicate Questions |
|---|---:|---:|---:|---:|---:|---:|---:|
| **`dev.json`** *(internal dev set, not blind)* | 22 | 100.0% / 100.0% | 0 | 0 | 0 | 4/4 | 0 |
| **`frozen.json`** *(hashed [`f225f6463ce8`](tests/eval/frozen.sha256), never tuned)* | 24 | 100.0% / 25.0% | 0 | 3 | 0 | 3/3 | 0 |

> **Caveats:**
> - Offline rules-only mode requires lexical/script overlap or explicit lexicon invariants when Gemini semantic verification is off, so cross-script / zero-overlap paraphrases are conservatively demoted to *Unclear* (`3` conservative FNs on `frozen.json`: `frz-p10`, `frz-p11`, `frz-p12`, plus `1` missed question suppression `pages` on `frz-t10` and `1` missed confirmed match on `frz-t02`). Safety (`0` unsafe FP) outranks offline paraphrase recall.
> - Legacy [`tests/gold/requests.json`](tests/gold/requests.json) (and the earlier 60-pair / 10-message baseline) are **AI-generated, unreviewed development smoke tests** kept unchanged for regression checks; numbers below reflect those smoke runs on `gemini-3.5-flash-lite` (results vary across live runs):

| Smoke-test metric (`tests/gold/requests.json`, 26 requests) | With Gemini | Rules only |
|---|---|---|
| Confirmed quotes found in the original | 100% (57/57) | 100% (38/38) |
| Confirmed items failing the claim check | 0 of 57 | 0 of 38 |
| Vague terms caught | 100% (31/31)* | 96.8% (30/31) |
| Missing decisions caught | 94.2% (129/137) | 97.8% (134/137) |
| Requests completed | 26/26 | 26/26 |

Details: [Offline dev/frozen eval](docs/eval-results.md) · [AI smoke results](docs/ai-results.md) · [rules smoke results](docs/gold-results.md) · [reality check](docs/reality-results.md) · [accessibility audit](docs/accessibility.md)

## Run it locally

```bash
npm ci
cp .env.example .env.local   # add GEMINI_API_KEY to turn the AI on
npm run dev                  # http://localhost:5173
```

Without a key, the app runs in rule-based mode.

| Variable | What it does |
|---|---|
| `AI_PROVIDER` | `gemini` (default) or `openai` |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | Gemini key and optional model |
| `OPENAI_API_KEY`, `OPENAI_MODEL` | Used when `AI_PROVIDER=openai` |
| `DAILY_AI_CALL_CAP` | Daily AI call limit per server instance (default 300) |

| Command | What it does |
|---|---|
| `npm test` | Run the tests |
| `npm run typecheck` | TypeScript check |
| `npm run build` | Production build |
| `npx tsx scripts/run-eval.ts` | Offline dev/frozen evaluation (`docs/eval-results.md`) |
| `npx tsx scripts/run-gold.ts` | Legacy rules smoke benchmark |
| `npx tsx scripts/run-ai-gold.ts` | AI benchmark (needs a key) |

## Project structure

```text
api/       serverless endpoints (analyze, questions, styles, transcribe, write-brief)
shared/    verification, languages, reality check, client link, export
src/       React interface
scripts/   benchmarks and accessibility audits
tests/     Vitest tests and the gold set
docs/      architecture and measured results
```

## Privacy and security

- **No database.** We do not store or log request text.
- **In your browser:** your work stays in the tab (`sessionStorage`); theme choices stay in `localStorage`.
- **AI provider:** with AI on, text, screenshots and any "About you" contact details you add are sent to Google Gemini or OpenAI.
- **Voice:** the browser's speech service processes the audio (Google, in Chrome).
- **Client links:** the content sits after `#` in the URL and is removed from analytics events. Anyone with the link can read it, and its checksum detects damage, not deliberate edits.
- **Keys** stay on the server. Requests are length-limited and rate-limited.

## Known limits

- Offline semantic Layer 1 is off when no API key is present, so zero-overlap cross-script paraphrases stay conservatively marked *Unclear* (`3/4` on `frozen.json` offline pairs) rather than risking unsafe promotion.
- Bengali, Hindi, Banglish, and Hinglish lexicons need native speaker review for regional variations.
- Hyphenated page counts (e.g. `6-page`) can still miss the `pages` checklist suppression pattern (`frz-t10`).
- Effort estimates are rough guides, not binding quotes.
- Voice input depends on browser Web Speech API support; rate limiting is in-memory per serverless instance.

## License

[MIT](LICENSE)

## Team

**Team Dry Run**, built for the TryHackingMe Hackathon.

| Member | Role | What they worked on |
|---|---|---|
| **Debankur Mallick** ([GitHub](https://github.com/debankurmallick-4i7i)) | Team lead<br/>Verification engine, testing and bug fixing | Verification engine and Trust report<br/>Bengali, Hindi, Banglish and Hinglish support<br/>209 automated tests, gold set and dev/frozen evaluation<br/>Accessibility audit, performance and bug fixes<br/>Reality check, client link, voice input, written brief and export |
| **Abhibrata Mukhopadhyay** ([GitHub](https://github.com/abhibrata2008)) | Front end, interface design and blog | Blog page<br/>Start page and style catalog<br/>Answer-options endpoints and dev API plugin<br/>OpenAI provider integration<br/>In-app How to use guide and build fix |

<div align="center">
<img src="https://capsule-render.vercel.app/api?type=waving&color=gradient&customColorList=6,11,20&height=100&section=footer" width="100%" alt="" />
</div>