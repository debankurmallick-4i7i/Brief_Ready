# BriefReady

**Clear requirements, before the first line of code.**

Paste a vague client message. BriefReady shows what the client actually said, what is unclear, what is missing, and the questions to ask, then gives you an editable, copyable brief.

> **The AI proposes. Code verifies. A template writes the brief.**
> The model may only point at the client's own words. Every quote is checked against the original text, and any claim that adds detail the client never gave is demoted to *Unclear*. Only what the client said becomes a requirement.

Built by **Team Dry Run** for the TryHackingMe Hackathon (Round 2: The Build).

- Live app: https://briefready-henna-one.vercel.app
- Round 1 plan (PDF): `<paste link>`

## The problem

A message like *"Build a modern website for my business as soon as possible. I need customers to be able to contact me."* feels clear to the client. To the builder it leaves out the page count, the content, the deadline in days and the definition of done. The gap stays hidden until the work is half finished, and then the cost is rework and unpaid time.

Three separate failures hide in it, and BriefReady treats each one differently:

| Failure | Example | What BriefReady does |
|---|---|---|
| Vague wording | "modern", "ASAP" | Quotes the words, marks them **Unclear**, asks what they mean |
| Missing decisions | no page count, no deadline | Marks them **Missing** from a checklist for the project type, and never fills them in |
| Silent invention | "contact me" becomes "contact form with email" | A verifier in code demotes any claim that adds detail |

## How it works

```
paste request
   -> 0 Guard      length cap, strip control chars, personal-data warning
   -> 1 Segment    sentences with character offsets
   -> 2 Rules      vague-term list, project-type guess
   -> 3 AI         ONE call, structured JSON output (optional; skipped if it fails or has no key)
   -> 4 Verify     quote must exist; claim may not add numbers or technical terms
   -> 5 Resolve    per-project-type checklist: covered / unclear / missing
   -> 6 Prioritise rank questions by impact, keep the top 7
   -> 7 Render     template builds the brief from verified items only
```

If the AI errors, times out or returns invalid JSON twice, the app falls back to a rule-based review. If the server cannot be reached at all, the same pipeline runs in the browser. Nothing is stored server-side.

More detail is in [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## Features

See [`docs/ROUND2_SUBMISSION.md`](docs/ROUND2_SUBMISSION.md) for the tracked list. In short:

- Paste a request; the original wording stays visible and unchanged
- Confirmed / Unclear / Missing review with exact quotes as evidence
- Click an item to highlight its phrase in the original
- Answer a question inline; the brief updates with no second AI call
- Draft brief with: summary, original request, confirmed requirements, unclear wording, missing decisions, deliverables checklist, definition of done, questions for the client
- Every section is editable; copy a section, the questions, or the whole brief
- Rule-based fallback, so it works with the AI off

## Tech stack

React, Vite, Tailwind CSS (front end) · Vercel serverless functions in TypeScript (`api/analyze.ts`, `transcribe.ts`, `questions.ts`, `styles.ts`) · OpenAI and Google Gemini APIs (text analysis tries OpenAI first, image transcription tries Gemini first) · Zod (validates every model reply) · Vitest (tests) · GitHub Actions (CI).

## Run it locally

```bash
npm install
cp .env.example .env           # add OPENAI_API_KEY and/or GEMINI_API_KEY to turn the AI on
npm run dev                    # front end plus the api/ functions (AI mode)
```

`npm run dev` also serves `/api/analyze` and `/api/transcribe` (see `scripts/dev-api-plugin.ts`), so AI mode works without Vercel. Text analysis tries OpenAI first and Gemini second. Image transcription tries Gemini first and OpenAI second. With no key the app still works in rule-based mode.

### Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Vite dev server |
| `npm test` | Run the tests |
| `npm run typecheck` | TypeScript check |
| `npm run build` | Typecheck and production build |

## Deploy (free)

1. Push this repository to GitHub (public, so the judges can open it).
2. On vercel.com choose **Add New > Project** and import the repository. Vercel detects Vite.
3. Under **Settings > Environment Variables** add `GEMINI_API_KEY` (and optionally `GEMINI_MODEL`, `DAILY_AI_CALL_CAP`). Get a free key from Google AI Studio.
4. Deploy, then open the URL in a **private window** and run the example from a different device. If you can use it without signing in, so can a judge.

Never commit the key. `.env*` is git-ignored.

## Project structure

```
briefready/
├── README.md                 this file
├── package.json
├── index.html
├── vite.config.ts
├── tsconfig.json
├── .env.example              names of the environment variables (no secrets)
├── .gitignore
├── LICENSE
├── .github/workflows/ci.yml  typecheck + tests + build on every push
├── api/
│   ├── analyze.ts            serverless endpoint: rate limit, AI call, runs the pipeline
│   ├── transcribe.ts         screenshot to text (verbatim transcription)
│   ├── questions.ts          answer options for the client questions (AI, or local bank)
│   ├── styles.ts             new UI style ideas for the request (AI, or local bank)
│   └── _limit.ts             per-IP rate limit and daily AI-call cap
├── scripts/
│   ├── run-gold.ts           runs the gold set and writes docs/gold-results.md
│   └── dev-api-plugin.ts     serves api/*.ts inside `npm run dev`
├── public/                   favicon, style preview images (styles/), backgrounds (bg/)
├── shared/                   pure TypeScript, used by BOTH the server and the browser
│   ├── types.ts              Item, Decision, Brief, AnalysisState, View
│   ├── schema.ts             Zod schema the AI reply must match
│   ├── guard.ts              stage 0: length cap, sanitise, personal-data warning
│   ├── segment.ts            stage 1: sentences with offsets
│   ├── rules.ts              stage 2: vague-term list, project-type guess
│   ├── prompt.ts             the system prompt
│   ├── ai.ts                 picks the provider: OpenAI first, Gemini second (server only)
│   ├── openai.ts             OpenAI calls (server only)
│   ├── gemini.ts             Gemini calls (server only)
│   ├── questionIdeas.ts      answer options for questions, with a local fallback bank
│   ├── styleIdeas.ts         UI style ideas, with a local fallback bank
│   ├── quote.ts              find a quote in the original text, return offsets
│   ├── verify.ts             stage 4: the trust rule (quote exists, claim adds nothing)
│   ├── checklists.ts         decisions per project type, with weights
│   ├── resolve.ts            stage 5: covered / unclear / missing
│   ├── prioritise.ts         stage 6: rank and cap the questions
│   ├── render.ts             stage 7: template that builds the brief
│   ├── fallback.ts           rule-based items for when the AI is off
│   └── pipeline.ts           analyze(), buildView(), applyAnswer()
├── src/                      React app
│   ├── main.tsx
│   ├── App.tsx
│   ├── index.css
│   ├── lib/api.ts            calls the server; falls back to the browser pipeline
│   ├── lib/styleCatalog.ts   style catalog data
│   ├── lib/effects.ts        pointer and scroll effects
│   └── components/
│       ├── StartPage.tsx     first screen
│       ├── RequestInput.tsx  paste box, privacy note, example
│       ├── QuestionsPanel.tsx questions for the client, with answer options
│       ├── StyleCatalog.tsx  pick or refresh UI styles
│       ├── StyleMock.tsx     small preview of a style
│       ├── StyleAttachments.tsx design reference images
│       ├── fx/               hero, scroll and transition effects
│       ├── OriginalPanel.tsx the unchanged message with highlighted evidence
│       ├── ReviewPanel.tsx   Confirmed / Unclear / Missing + answer boxes
│       ├── BriefEditor.tsx   editable brief sections + copy buttons
│       └── CopyButton.tsx
├── tests/
│   ├── verify.test.ts        verifier and quote matching
│   ├── pipeline.test.ts      fallback, bad model replies, answers, injection text
│   └── gold/requests.json    the gold set (grow this to 20 requests)
└── docs/
    ├── ARCHITECTURE.md
    ├── TASKS.md              who builds what, and the hour-by-hour plan
    └── ROUND2_SUBMISSION.md  draft answers for every Round 2 submission field
```

## Responsible design

- **Privacy:** pasted text is not stored and request bodies are never logged. The page names the third-party AI provider before the user clicks Analyse.
- **Security:** the API key lives only in server environment variables. Input is size-capped, requests are rate-limited per IP with a daily AI-call cap, output is rendered as escaped text, and the model has no tools or network access.
- **Prompt injection:** the request is delimited data, the reply must fit a strict schema, every quote must come from the input, and nothing the model returns is obeyed as an instruction.
- **Human oversight:** every AI output is a suggestion and is editable. Nothing is sent anywhere automatically.
- **Limits:** the AI can miss items or misread context, and the page says so.

## Status

Working build (Round 2):
- **Verified:** full 8-stage pipeline (`shared/`), React UI with overlapping highlights and preserved manual brief edits, 46 passing automated tests (`npm test`), production Vite build (`npm run build`), and 20-request fallback gold-set metrics in [`docs/gold-results.md`](docs/gold-results.md).
- **Still pending / manual:** re-deploy (`vercel --prod`) with the latest changes, re-test live AI responses in a private window (our single automated check on the live URL fell back after ~24s, though the owner verified live AI earlier), test the rate limit and daily cap live, and finish the Round 2 PDF.

See [`docs/TASKS.md`](docs/TASKS.md) and [`docs/ROUND2_SUBMISSION.md`](docs/ROUND2_SUBMISSION.md) for details.

## Team

**Dry Run** · Debankur Mallick (team lead) · Abhibrata Mukhopadhyay (task manager)

## License

MIT
