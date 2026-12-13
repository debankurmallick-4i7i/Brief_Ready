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

## The trust rule (stage 4, `shared/verify.ts`)

An item can be `confirmed` only if:

1. its quote is found in the original text (case, whitespace and curly quotes ignored), and
2. its claim contains no number and no technical term (form, email, database, login, payment ...) that is absent from the quote.

Otherwise it is demoted to `unclear` with `demotedReason`, and becomes a question. The UI shows the reason.

## Fallback

`shared/fallback.ts` makes Confirmed items whose claim IS the client's sentence, so nothing can be invented. Vague terms and the checklist still run, so the user gets Unclear items, Missing decisions and ranked questions.

## Known limits (be honest about these in the submission)

- The technical-term list in `verify.ts` is a heuristic; it catches added nouns and numbers, not every paraphrase that changes meaning.
- Rate limiting is in-memory, so it resets on a cold start. It protects the free quota but is not abuse-proof.
- The project-type guess is keyword-based.
- Fallback sentence-level Confirmed items bypass the claim/hedge-word verifier (1 of 21 fallback Confirmed items in the 20-request gold set contained hedge words).
- The vague-term list is English-only, so non-English/mixed-language terms like `"jaldi"` are missed in fallback mode.

## Added in the semifinal build

- **Start page, style catalog and effects** (`src/components/StartPage.tsx`, `StyleCatalog.tsx`, `StyleMock.tsx`, `fx/`). These are interface only.
- **`api/styles.ts` and `shared/styleIdeas.ts`:** suggest UI looks for the request. A local bank is used when no AI key is set.
- **`api/questions.ts` and `shared/questionIdeas.ts`:** suggest example answers for each client question. A local bank is used when no AI key is set.
- **`shared/ai.ts` and `shared/openai.ts`:** provider choice. OpenAI is tried first for text analysis, then Gemini.

**Trust boundary.** Style ideas and answer options are suggestions the person can pick or edit. They do not pass through `verify.ts` and are never written into the brief as client-confirmed requirements by the AI. A picked answer becomes Confirmed only when the person applies it (`applyAnswer`), and the brief marks it as a client answer entered by the user.

**Questions.** `prioritise()` now ranks only follow-ups tied to the client's own words. The general checklist of Missing decisions stays visible in the Review tab, but Missing decisions no longer become questions.

**Cost note.** Each analysis can use up to three AI calls (analyze, questions, styles), and every call counts against `DAILY_AI_CALL_CAP`.
