# Architecture

## Principle

The AI is untrusted until verified. The model proposes structured data, deterministic code checks it, and a template renders the brief. A confident but wrong sentence can never become a requirement.

## Where the code runs

`shared/` is plain TypeScript with no browser or Node APIs, so the **same pipeline runs in two places**:

- on the server (`api/analyze.ts`), with the AI call enabled
- in the browser, with no AI, as a fallback when the server cannot be reached

Only `shared/gemini.ts` needs a secret, and it is imported only by `api/analyze.ts`. It makes a single `generateContent` call requesting structured JSON output (`responseMimeType: 'application/json'`), without deprecated sampling parameters (`temperature`, `top_p`, `top_k`).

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
- Fallback sentence-level Confirmed items bypass the claim/hedge-word verifier (2 of 18 fallback Confirmed items in the 20-request gold set contained hedge words).
- The vague-term list is English-only, so non-English/mixed-language terms like `"jaldi"` are missed in fallback mode.
