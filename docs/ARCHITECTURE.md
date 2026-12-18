# Architecture

## Principle

The AI is untrusted until verified. The model proposes structured data, deterministic code checks it, and a template renders the brief. A confident but wrong sentence can never become a requirement.

## Where the code runs

`shared/` is plain TypeScript with no browser or Node APIs, so the **same pipeline runs in two places**:

- on the server (`api/analyze.ts`), with the AI call enabled
- in the browser, with no AI, as a fallback when the server cannot be reached

Only the server files `shared/ai.ts`, `shared/openai.ts` and `shared/gemini.ts` read API keys, and they are imported only by `api/*.ts`. Text analysis makes a single call (OpenAI first, Gemini second) requesting structured JSON output. Image transcription tries Gemini first, then OpenAI.

## Data model

- `AnalysisState` is the only thing stored (in React state). It holds the original text, project type, and a list of verified `Item`s.
- `View` is always **derived** from the state by `buildView()`: confirmed, unclear, missing, ranked questions and the brief.
- Answering a question calls `applyAnswer()`, which changes the state, and the view is recomputed. No second AI call.

## The trust rule (stage 4, `shared/verify.ts` and `shared/briefVerify.ts`)

Verification now runs in two layers before any item can stay `confirmed`:

1. `shared/verify.ts`: the quote must exist verbatim in the original text (case, whitespace, Unicode normalisation, and curly quotes ignored), and the claim may not introduce numbers or technical terms absent from the quote.
2. Invariant guards (`shared/briefVerify.ts` and invariant checks): enforce polarity/negation, modality/hedging, actor, numbers/currency/dates, and scope preservation so flipped, strengthened, or unverified claims are demoted to `unclear` with `demotedReason`.

Supporting modules around verification and scope:

- `shared/ledger.ts`: resolves ordered replacements, extensions, and exclusions across statements.
- `shared/trustReport.ts`: records kept and demoted items with reasons for each brief.
- `shared/clarifyLink.ts`: encodes client clarification links in the URL `#` fragment with a non-cryptographic checksum that detects damage, not deliberate edits; anyone with the link can read it.
- `shared/realityCheck.ts`: runs a rule-based budget and deadline check against confirmed scope only.

## Fallback

`shared/fallback.ts` makes Confirmed items whose claim IS the client's sentence, so nothing can be invented. Vague terms and the checklist still run, so the user gets Unclear items, Missing decisions and ranked questions.

## Known limits (be honest about these in the submission)

- Rate limiting is in-memory, so it resets on a cold start; it protects quota rather than preventing abuse.
- The project-type guess is keyword-based.
- Offline frozen evaluation recall is 25% (100% precision, 0 unsafe confirmations) because rules-only mode conservatively prefers `Unclear` over a wrong `Confirmed`: 3 honest paraphrases are rejected offline, and one irrelevant/answered `pages` question leaks in `frz-t10`.

## Added in the semifinal build

- **Start page, style catalog and effects** (`src/components/StartPage.tsx`, `StyleCatalog.tsx`, `StyleMock.tsx`, `fx/`). These are interface only.
- **`api/styles.ts` and `shared/styleIdeas.ts`:** suggest UI looks for the request. A local bank is used when no AI key is set.
- **`api/questions.ts` and `shared/questionIdeas.ts`:** suggest example answers for each client question. A local bank is used when no AI key is set.
- **`shared/ai.ts` and `shared/openai.ts`:** provider choice. OpenAI is tried first for text analysis, then Gemini.

**Trust boundary.** Style ideas and answer options are suggestions the person can pick or edit. They do not pass through `verify.ts` and are never written into the brief as client-confirmed requirements by the AI. A picked answer becomes Confirmed only when the person applies it (`applyAnswer`), and the brief marks it as a client answer entered by the user.

**Questions.** `prioritise()` now ranks only follow-ups tied to the client's own words. The general checklist of Missing decisions stays visible in the Review tab, but Missing decisions no longer become questions.

**Cost note.** Each analysis can use up to three AI calls (analyze, questions, styles), and every call counts against `DAILY_AI_CALL_CAP`.
