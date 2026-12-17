<div align="center">

<img src="https://capsule-render.vercel.app/api?type=waving&color=gradient&customColorList=6,11,20&height=180&section=header&text=BriefReady&fontSize=62&fontColor=ffffff&animation=fadeIn&fontAlignY=38" alt="BriefReady" width="100%" />

<a href="https://briefready-henna-one.vercel.app">
  <img src="https://readme-typing-svg.demolab.com?font=Fira+Code&weight=600&size=22&pause=1200&color=4F46E5&center=true&vCenter=true&width=760&lines=Clear+requirements%2C+before+the+first+line+of+code.;English%2C+Bengali+and+Hindi.;The+AI+proposes.+Code+verifies." alt="Clear requirements, before the first line of code. English, Bengali and Hindi. The AI proposes, code verifies." />
</a>

<br/>

[![Live app](https://img.shields.io/badge/Live_app-open-4F46E5?style=for-the-badge&logo=vercel&logoColor=white)](https://briefready-henna-one.vercel.app)
[![CI](https://img.shields.io/github/actions/workflow/status/debankurmallick-4i7i/Brief_Ready/ci.yml?branch=main&style=for-the-badge&label=CI&logo=githubactions&logoColor=white)](https://github.com/debankurmallick-4i7i/Brief_Ready/actions)
![Tests](https://img.shields.io/badge/tests-189_passing-16A34A?style=for-the-badge&logo=vitest&logoColor=white)
![License](https://img.shields.io/badge/license-MIT-64748B?style=for-the-badge)

**Built by Team Dry Run for the TryHackingMe Hackathon**

[What it does](#what-it-does) · [Features](#features) · [How it works](#how-it-works) · [Results](#measured-results) · [Run it](#run-it-locally) · [Team](#team)

</div>

---

## What it does

Client messages are often vague: *"Build a modern website for my bakery as soon as possible."* The developer then loses days asking again and again, or guesses and redoes the work.

BriefReady shows what the client **actually said**, what is **unclear**, what is **missing**, and **what to ask**. Then it writes an editable project brief.

> **The AI proposes. Code verifies.**
> Every quote is checked against the original message. A claim that adds detail, or flips "do not need a login" into "login required", is demoted to *Unclear*. Only what the client said becomes a confirmed requirement.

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
| 🌗 | **Comfortable UI** | Dark and light themes that follow your device, an animated 3D background in dark mode, and reload-safe sessions |
| 🛟 | **Works with AI off** | Rule-based review if the key, quota or network fails |

## How it works

```mermaid
flowchart LR
  A[Client message<br/>text, voice or screenshot] --> B[Guard and segment]
  B --> C[Rules]
  C --> D{AI proposes}
  D -->|valid reply| E[Code verifies]
  D -->|error or no key| F[Rule-based fallback]
  E --> G[Checklist]
  F --> G
  G --> H[Ranked questions]
  H -->|answers or client link| I[Editable brief]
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
| Automated tests | 46 | 189 |
| AI accuracy | Not measured | Measured, see below |

## Measured results

26 test requests, 17 December 2026. Recall means how many of the expected items were found.

| Metric | With Gemini | Rules only |
|---|---|---|
| Confirmed quotes found in the original | 100% (57/57) | 100% (40/40) |
| Confirmed items failing the claim check | 0 of 57 | 0 of 40 |
| Vague terms caught | 100% (31/31)* | 96.8% (30/31) |
| Missing decisions caught | 94.2% (129/137) | 97.8% (134/137) |
| Requests completed | 26/26 | 26/26 |

\* A term counts when it appears inside an item marked Unclear. This is one run on a small set we wrote ourselves, using `gemini-3.5-flash-lite`; results can vary between runs.

Details: [AI results](docs/ai-results.md) · [rules results](docs/gold-results.md) · [reality check](docs/reality-results.md) · [accessibility audit](docs/accessibility.md)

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
| `npx tsx scripts/run-gold.ts` | Rules benchmark |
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

- Bengali and Hindi word lists still need review by native speakers.
- Verification is rule-based and cannot catch every change of meaning.
- Effort estimates are rough guides, not quotes.
- Voice input is not available in every browser, and you must choose the language.
- Rate limiting is in memory and resets when the server restarts.

## Team

**Dry Run**

| Member | Role |
|---|---|
| **Debankur Mallick** (team lead) | evidence and interviews, gold set, prompt and schema, verifier, resolver, prioritiser |
| **Abhibrata Mukhopadhyay** ([@abhibrata2008](https://github.com/abhibrata2008)) | front end, interface design, QA, AI provider integration |

## License

[MIT](LICENSE)

<div align="center">
<img src="https://capsule-render.vercel.app/api?type=waving&color=gradient&customColorList=6,11,20&height=100&section=footer" width="100%" alt="" />
</div>