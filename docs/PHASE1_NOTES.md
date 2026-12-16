# Phase 1 Notes (Round 3)

## Branch & Baseline

- **Starting branch:** `feature/writing_style`
- **Phase 1 branch:** `feature/round3`
- **Date:** 2026-12-16
- **Baseline tests:** 70 passed (6 test files)
- **Baseline entry chunk:** `dist/assets/index-DiyPOztE.js` (`39.33 kB` raw / `12.98 kB` gzip)
- **Baseline gold set (`tests/gold/requests.json`, 20 requests, fallback mode):**
  - Confirmed quotes found in original: `100.0% (21/21)`
  - Confirmed items failing claim check: `1 (of 21)`
  - Vague-term recall: `95.2% (20/21)`
  - Missing-decision recall: `97.2% (103/106)`
  - Fallback completes: `100.0% (20/20)`

## Bugs / Notes Observed Outside Phase 1 Scope

- Note: Baseline `docs/gold-results.md` shows `1 (of 21)` confirmed items failing claim check on the pre-existing gold set (`g09`, where `"Build an Android app... maybe by next month."` includes `"maybe by next month"` inside the fallback sentence quote).

## Live Gemini Indic Smoke Test (Task 4)

- Script: `scripts/test-indic-gemini.ts` (`npx tsx scripts/test-indic-gemini.ts`)
- Model tested: `gemini-3.5-flash-lite` (key read from `.env.local` via `ensureLocalEnv()`, never logged)
- Requests tested: 3 Bengali (`bn1`–`bn3`) and 3 Hindi (`hi1`–`hi3`), including mixed English technical terms (`Android`, `iOS`, `website`, `WhatsApp`, `UPI`) and Bengali/Devanagari digits (`৫`, `২০,০০০`, `५`, `१५,०००`, `२५,०००`, `१०`).
- Result: **6/6 succeeded in `ai` mode (`Failure count: 0`)** for both `analyze` and `write-brief` (`schema=ok`, `briefVerify=PASS`). All confirmed quotes matched the original text verbatim without translation or demotions.

## End-to-End Stateless Clarification Link Check (Step C6)

- Covered automatically in `tests/clarify-link.test.ts` (`End-to-end clarification link round trip on 3 gold-set requests (C6)`).
- Scenarios verified across 3 gold-set requests (`g01` English, `g21` Bengali, `g24` Hindi mixed):
  1. `analyze` -> `buildView` -> `encodeAskLink` (`#c=...`, `includeOriginal: false`, under token cap).
  2. `decodeClarifyLink` -> client answers Q1 (real answer) + Q2 (non-answer `"not sure"` / `"জানি না"` / `"पता नहीं"`) -> `encodeReplyLink`.
  3. `decodeClarifyLink(..., { expectedAskId })` -> `mergeClarifyReply`: verifies Q1 enters `confirmed` with `source: 'client_answer'`, Q2 stays Unclear/Missing, repeat merge is idempotent (`mergedCount === 0`), and a `vi.stubGlobal('fetch', ...)` spy proves **zero** network/server calls are ever made.

## Reviewer Rating Checklist (Improvement B — Manual Team Rating)

Rate each gold-set request by hand after reviewing `docs/reality-results.md` (do not pre-fill or claim usefulness scores until scored by the team):

| ID | Budget Match Accurate? (Y/N) | Deadline Match Accurate? (Y/N) | Effort Range Reasonable? (1–5) | Suggestions Useful? (1–5) | Reviewer Notes |
|---|---|---|---|---|---|
| g01 | | | | | |
| g02 | | | | | |
| g03 | | | | | |
| g04 | | | | | |
| g05 | | | | | |
| g06 | | | | | |
| g07 | | | | | |
| g08 | | | | | |
| g09 | | | | | |
| g10 | | | | | |
| g11 | | | | | |
| g12 | | | | | |
| g13 | | | | | |
| g14 | | | | | |
| g15 | | | | | |
| g16 | | | | | |
| g17 | | | | | |
| g18 | | | | | |
| g19 | | | | | |
| g20 | | | | | |
| g21 | | | | | |
| g22 | | | | | |
| g23 | | | | | |
| g24 | | | | | |
| g25 | | | | | |
| g26 | | | | | |
