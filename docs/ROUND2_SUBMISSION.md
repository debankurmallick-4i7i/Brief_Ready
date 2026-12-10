# Round 2 submission: draft answers

Only the team leader (Debankur) submits, once. Fill the `<...>` parts and tick the boxes only when they are TRUE on the live link.

## Links (test each in a private window, signed out)

- Working project: https://briefready-henna-one.vercel.app
- Source repository: https://github.com/debankurmallick-4i7i/Brief_Ready
- Updated project PDF: `<Drive link, "Anyone with the link can view">`

## Completed features

Tick only what was verified in this session (re-verify on the live link after running `vercel --prod`).

- [x] Paste a vague request; the original is shown unchanged beside the review
- [x] Items split into Confirmed / Unclear / Missing, each with the client's exact quote
- [x] Click an item to highlight its phrase in the original (overlapping confirmed + unclear highlights verified locally)
- [x] Vague-term detection (modern, ASAP, simple, easy, nice-looking, hedge words, ...) with a question for each
- [x] Per-project-type checklist (website, mobile app, software/API, design, marketing, general) marks missing decisions
- [x] Ranked question list (top 7, "ask first" and "can wait")
- [x] Answer a question inline; the brief updates with no second AI call (and keeps manual brief edits)
- [x] Draft brief: summary, original request, confirmed requirements, unclear wording, missing decisions, deliverables checklist, definition of done, questions
- [x] Every section editable (with Edited badge and Reset section); copy a section, the questions, or the whole brief
- [x] Verifier in code: unproven quotes, added numbers/tech terms, and hedge words are demoted to Unclear (verified in unit tests; live AI path needs re-test after redeploy)
- [x] Rule-based fallback when the AI fails or the server is unreachable (verified locally and on the deployed link)
- [ ] Privacy note, input size cap, rate limit and daily AI-call cap *(privacy note and 4,000-character cap verified locally; 8/min IP rate limit and daily AI-call cap not tested live in this session)*
- [ ] Automated tests (`npm test`) and CI *(29/29 automated tests pass locally via `npm test`; GitHub Actions CI run not checked in this session)*

## Technology and implementation details

React + Vite + Tailwind CSS front end. One Vercel serverless function (`api/analyze.ts`, TypeScript) that rate-limits, makes a single Google Gemini API call (free tier, structured JSON output via `responseMimeType: 'application/json'`) and runs the pipeline. The pipeline is plain TypeScript in `shared/`, so the same code also runs in the browser as a fallback.

The pipeline has eight stages: guard, segment, rules, AI proposal, verify, resolve, prioritise, render. The AI only returns items with an exact quote and a restated claim, validated with Zod. The verifier checks each quote exists in the original text and that a Confirmed claim adds no number, technical term, or hedge word absent from its quote; otherwise the item is demoted to Unclear. A per-project-type checklist decides which decisions are Missing, and a template (not the AI) writes the brief. State lives in browser memory; the server stores and logs nothing.

Testing: 29 automated tests covering quote matching, the verifier (including hedge words and formatted numbers), the Gemini API client wrapper, UI helpers (overlapping highlights and preserved manual brief edits), the fallback, bad or failing model replies, prompt-injection text, bakery fixes, and the answer loop. Gold set (`tests/gold/requests.json`, 20 requests in fallback mode; see `docs/gold-results.md`): 100.0% (18/18) Confirmed quotes found in original, 2 of 18 Confirmed items failed the hedge/claim check, 95.2% (20/21) vague-term recall, 98.1% (104/106) missing-decision recall, 100.0% (20/20) fallback completion.

## Changes made to the original plan

Edit this to match what really happened. Likely candidates:

- Sentence-level Confirmed items in the fallback (the claim is the client's sentence) so it can never invent.
- `<anything cut or moved, e.g. clarification email draft moved to Round 3>`
- `<anything added that was not in the plan>`
- The model call changed from `<...>` to `<...>` because `<reason>`.
- Free-tier Gemini instead of a paid key (the Round 1 PDF wrongly said "paid call" in two places).

## Three improvements for Round 3

**Check this first.** The Round 1 PDF named three improvements and said they would stay the same across rounds: quote verifier, rule-based fallback, decision checklist. But those three are already part of the Round 2 core. Round 2's brief asks for improvements you will *complete in Round 3* that are "meaningful additions to the product, not merely cosmetic". Two consistent ways to handle it:

1. **Keep the three names, and define the Round 3 work as real upgrades** (safest if the organisers expect the same three). For example: verifier v2 with a second-pass meaning check; checklist v2 learned from the gold-set failures; fallback v2 that also extracts deadlines and numbers. State exactly what is new.
2. **Pick three new ones** and say the Round 1 trio is now the baseline. Candidates that are meaningful:
   - **Meaning-level verifier:** a second, separate check that asks whether each Confirmed claim is entailed by its quote, to catch paraphrase invention the keyword check misses.
   - **Contradiction and conflict detection:** flag statements that disagree ("5 pages" vs "single page", "no budget" vs "premium") and ask which is right.
   - **Whole-thread input:** paste a long chat or email thread, attribute statements to client vs. freelancer, and keep only the client's words as evidence.
   - **Measured accuracy page:** run the gold set in the app and show real precision on Confirmed items and vague-term recall.
   - **Shareable brief:** export to Markdown/PDF and a read-only link the client can open to answer the questions.

Whichever you choose, write each as one sentence plus a measurable "done means ...", and do not claim anything you have not built.

## Honest status line for the PDF

"Plan stage" must become "Working build". Keep the rule from Round 1: show no number you have not counted.
