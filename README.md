<div align="center">

<img src="https://capsule-render.vercel.app/api?type=waving&color=gradient&customColorList=6,11,20&height=180&section=header&text=BriefReady&fontSize=62&fontColor=ffffff&animation=fadeIn&fontAlignY=38" alt="BriefReady" width="100%" />

<a href="https://briefready-henna-one.vercel.app">
  <img src="https://readme-typing-svg.demolab.com?font=Fira+Code&weight=600&size=22&pause=1200&color=4F46E5&center=true&vCenter=true&width=760&lines=Clear+requirements%2C+before+the+first+line+of+code.;The+AI+proposes.;Code+verifies.;A+template+writes+the+brief." alt="Typing animation: Clear requirements, before the first line of code. The AI proposes. Code verifies. A template writes the brief." />
</a>

<br/>

[![Live app](https://img.shields.io/badge/Live_app-open-4F46E5?style=for-the-badge&logo=vercel&logoColor=white)](https://briefready-henna-one.vercel.app)
[![CI](https://img.shields.io/github/actions/workflow/status/debankurmallick-4i7i/Brief_Ready/ci.yml?branch=main&style=for-the-badge&label=CI&logo=githubactions&logoColor=white)](https://github.com/debankurmallick-4i7i/Brief_Ready/actions)
![Tests](https://img.shields.io/badge/tests-46_passing-16A34A?style=for-the-badge&logo=vitest&logoColor=white)
![License](https://img.shields.io/badge/license-MIT-64748B?style=for-the-badge)

**Built by Team Dry Run for the TryHackingMe Hackathon**

</div>

---

## What it does

Paste a vague client message. BriefReady shows what the client **actually said**, what is **unclear**, what is **missing**, and the **questions to ask**. Then it gives you an editable, copyable project brief.

> **The AI proposes. Code verifies. A template writes the brief.**
> The model may only point at the client's own words. Every quote is checked against the original text, and any claim that adds detail the client never gave is demoted to *Unclear*. Only what the client said becomes a requirement.

## Tech stack

<p align="center">
  <img src="https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-7-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript 7" />
  <img src="https://img.shields.io/badge/Vite-8-646CFF?style=for-the-badge&logo=vite&logoColor=white" alt="Vite 8" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white" alt="Tailwind CSS 4" />
  <img src="https://img.shields.io/badge/Vercel-Serverless-000000?style=for-the-badge&logo=vercel&logoColor=white" alt="Vercel serverless functions" />
  <br/>
  <img src="https://img.shields.io/badge/OpenAI-API-412991?style=for-the-badge&logo=openai&logoColor=white" alt="OpenAI API" />
  <img src="https://img.shields.io/badge/Google_Gemini-API-8E75B2?style=for-the-badge&logo=googlegemini&logoColor=white" alt="Google Gemini API" />
  <img src="https://img.shields.io/badge/Zod-4-3E67B1?style=for-the-badge&logo=zod&logoColor=white" alt="Zod 4" />
  <img src="https://img.shields.io/badge/Vitest-5-6E9F18?style=for-the-badge&logo=vitest&logoColor=white" alt="Vitest 5" />
  <img src="https://img.shields.io/badge/GitHub_Actions-CI-2088FF?style=for-the-badge&logo=githubactions&logoColor=white" alt="GitHub Actions" />
</p>

## The problem

A message like *"Build a modern website for my business as soon as possible. I need customers to be able to contact me."* feels clear to the client. To the builder it leaves out the page count, the content, the deadline in days and the definition of done. The gap stays hidden until the work is half finished, and then the cost is rework and unpaid time.

Three separate failures hide in it, and BriefReady treats each one differently:

| Failure | Example | What BriefReady does |
|---|---|---|
| Vague wording | "modern", "ASAP" | Quotes the words, marks them **Unclear**, asks what they mean |
| Missing decisions | no page count, no deadline | Marks them **Missing** from a checklist for the project type, and never fills them in |
| Silent invention | "contact me" becomes "contact form with email" | A verifier in code demotes any claim that adds detail |

## Features

- **Start page and request input:** paste a message, or upload screenshots of it (JPG, PNG or WEBP, up to 3 images). Screenshots are transcribed word for word, then analysed like pasted text.
- **Review with evidence:** every item is Confirmed, Unclear or Missing. Confirmed and Unclear items carry the client's exact quote, and clicking one highlights the phrase in the original message.
- **Ranked questions for the client:** follow-ups come from the client's own words, ranked by how much each answer changes scope or cost. Each question offers example answers to pick and edit, from AI or from a local bank.
- **Answer inline:** the brief updates immediately, with no second AI call.
- **Style catalog:** eight built-in UI directions with preview images, plus a Refresh button that suggests new styles for the request.
- **Editable brief:** summary, original request, confirmed requirements, unclear wording, missing decisions, deliverables checklist, definition of done, and questions. Every section is editable, and you can copy a section, the questions, or the whole brief.
- **Works with the AI off:** if the AI fails, times out or has no key, a rule-based review runs instead. If the server cannot be reached, the same pipeline runs in the browser.

## How it works

```mermaid
flowchart LR
  A[Client message] --> B[0 Guard]
  B --> C[1 Segment]
  C --> D[2 Rules]
  D --> E{3 AI proposes}
  E -->|valid reply| F[4 Verify in code]
  E -->|error, timeout or no key| G[Rule-based fallback]
  F --> H[5 Resolve checklist]
  G --> H
  H --> I[6 Prioritise questions]
  I --> J[7 Template writes the brief]
```

| Stage | What happens |
|---|---|
| 0 Guard | length cap, strip control characters, personal-data warning |
| 1 Segment | sentences with character offsets |
| 2 Rules | vague-term list, project-type guess |
| 3 AI | one call, structured JSON output (`gemini` by default, or `openai` via `AI_PROVIDER`). Optional |
| 4 Verify | the quote must exist in the original; a Confirmed claim may not add numbers, technical terms or hedge words |
| 5 Resolve | per-project-type checklist: covered, unclear or missing |
| 6 Prioritise | rank questions by impact, keep the top 7 |
| 7 Render | a template builds the brief from verified items only |

Nothing is stored on the server. More detail is in [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## Measured results

The 20-request gold set ([`tests/gold/requests.json`](tests/gold/requests.json)) was run in **rules-only mode** (no AI). Full table in [`docs/gold-results.md`](docs/gold-results.md).

| Metric | Result |
|---|---|
| Confirmed quotes found in the original | 100.0% (21/21) |
| Confirmed items failing the claim check | 1 of 21 |
| Vague-term recall | 95.2% (20/21) |
| Missing-decision recall | 97.2% (103/106) |
| Review completes | 100.0% (20/20) |

Re-run it with `npx tsx scripts/run-gold.ts`. Automated tests: **46 passing** (`npm test`).

## Run it locally

```bash
npm install
cp .env.example .env.local     # add OPENAI_API_KEY and/or GEMINI_API_KEY to turn the AI on
npm run dev                    # front end plus the api/ functions
```

`npm run dev` also serves the `api/` functions (see `scripts/dev-api-plugin.ts`), so AI mode works without Vercel. With no key, the app still works in rule-based mode.

### Environment variables

| Variable | Needed | What it does |
|---|---|---|
| `AI_PROVIDER` | optional | `gemini` (default) or `openai`. |
| `GEMINI_API_KEY` | optional | Server-side Google Gemini API key for analysis, brief writing, questions, styles, and transcription. |
| `GEMINI_MODEL` | optional | Gemini model override (defaults to `gemini-3.5-flash-lite`). |
| `OPENAI_API_KEY` | optional | Server-side OpenAI API key (used when `AI_PROVIDER=openai`). |
| `OPENAI_MODEL` | optional | OpenAI model override (defaults to `gpt-5-mini`). |
| `DAILY_AI_CALL_CAP` | optional | Best-effort daily limit on AI calls per server instance. Default 300. |

Never commit a key. `.env*` is git-ignored, and keys live only in server environment variables.

### Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Dev server with the `api/` functions |
| `npm test` | Run the tests |
| `npm run typecheck` | TypeScript check |
| `npm run build` | Typecheck and production build |

## API

| Endpoint | Purpose |
|---|---|
| `POST /api/analyze` | rate limit, AI call, runs the pipeline, returns the review and brief |
| `POST /api/transcribe` | screenshots to text, word for word |
| `POST /api/questions` | example answers for the client questions |
| `POST /api/styles` | new UI style ideas for the request |

## Deploy

1. Push this repository to GitHub.
2. On vercel.com choose **Add New > Project** and import the repository. Vercel detects Vite.
3. Under **Settings > Environment Variables** add the keys you have (see the table above).
4. Deploy. After that, every push to `main` deploys to production, and other branches get preview links.

Open the live URL in a private window to check it works without signing in.

## Project structure

```
briefready/
├── README.md
├── package.json
├── index.html
├── vite.config.ts
├── tsconfig.json
├── .env.example              names of the environment variables (no secrets)
├── .github/workflows/ci.yml  typecheck + tests + build on every push
├── api/
│   ├── analyze.ts            serverless endpoint: rate limit, AI call, runs the pipeline
│   ├── transcribe.ts         screenshot to text
│   ├── questions.ts          answer options for the client questions
│   ├── styles.ts             new UI style ideas
│   └── _limit.ts             per-IP rate limit and daily AI-call cap
├── scripts/
│   ├── run-gold.ts           runs the gold set, writes docs/gold-results.md
│   └── dev-api-plugin.ts     serves api/*.ts inside `npm run dev`
├── public/                   favicon, style previews (styles/), backgrounds (bg/)
├── shared/                   pure TypeScript, used by BOTH the server and the browser
│   ├── types.ts  schema.ts  guard.ts  segment.ts  rules.ts  quote.ts
│   ├── verify.ts             stage 4: the trust rule
│   ├── checklists.ts  resolve.ts  prioritise.ts  render.ts  fallback.ts
│   ├── pipeline.ts           analyze(), buildView(), applyAnswer()
│   ├── prompt.ts             the system prompt
│   ├── ai.ts                 provider choice: OpenAI first, Gemini second (server only)
│   ├── openai.ts  gemini.ts  provider calls (server only)
│   ├── questionIdeas.ts      answer options, with a local fallback bank
│   └── styleIdeas.ts         style ideas, with a local fallback bank
├── src/                      React app
│   ├── App.tsx  main.tsx  index.css
│   ├── lib/                  api.ts, images.ts, styleCatalog.ts, effects.ts
│   └── components/           StartPage, RequestInput, QuestionsPanel, ReviewPanel,
│                             OriginalPanel, BriefEditor, StyleCatalog, StyleMock,
│                             StyleAttachments, CopyButton, fx/
├── tests/                    verify, pipeline, gemini, logic-upgrades, ui-helpers, gold/
└── docs/                     ARCHITECTURE.md, gold-results.md
```

## Responsible design

- **Privacy:** pasted text and screenshots are not stored, and request bodies are never logged. The page tells the user that text and images are sent to an AI provider (OpenAI or Google Gemini) before they continue.
- **Security:** API keys live only in server environment variables. Input is size-capped, requests are rate-limited per IP with a daily AI-call cap, output is rendered as escaped text, and the model has no tools or network access.
- **Prompt injection:** the request is delimited data, the reply must fit a strict schema, every quote must come from the input, and nothing the model returns is obeyed as an instruction.
- **Human oversight:** every AI output is a suggestion and is editable. Nothing is sent anywhere automatically.

## Known limits

- The verifier is a keyword check. It catches added numbers, technical terms and hedge words, but not every paraphrase that changes meaning, such as a flipped negation.
- Rate limiting is in memory, so it resets on a cold start. It protects the quota but is not abuse-proof.
- The project-type guess is keyword-based, and the vague-term list is English only.
- The gold set was measured in rules-only mode. The AI path is covered by tests but has no accuracy number yet.
- Each analysis can use up to three AI calls (analyze, questions, styles), and all of them count against the daily cap.

## Team

**Dry Run**

| Member | Role |
|---|---|
| **Debankur Mallick** (team lead) | evidence and interviews, gold set, prompt and schema, verifier, resolver, prioritiser |
| **Abhibrata Mukhopadhyay** ([@abhibrata2008](https://github.com/abhibrata2008)) | front end, interface design, QA, AI provider integration |


## License

MIT
