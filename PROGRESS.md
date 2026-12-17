# BriefReady Hackathon Progress Plan

- **Branch:** `fix/demo-bugs` (local-only; never push/merge without user request)
- **Last verified gate:** `tsc --noEmit`, 29 test files / 208 offline tests, `run-eval.ts`, `vite build` pass.

## Tiers & Status
- [x] **P0.3 Multilingual lexicon** (`shared/lexicon.ts`): shared data-driven table (`en`, `bn`, `hi`, Banglish, Hinglish) + NFC/digit normalization + sentence lang detection.
- [x] **P0.1 Meaning-delta verification** (`shared/support.ts`, `shared/verify.ts`, `shared/gemini.ts`): batched cached semantic Layer 1 judge + mandatory Layer 2 invariant veto guards.
- [x] **P0.2 Certainty-aware extraction + decision states** (`shared/types.ts`, `shared/fallback.ts`, `shared/resolve.ts`, `shared/prioritise.ts`, `shared/pipeline.ts`): tentative/future/estimate/excluded kept out of Confirmed; topic gating; `MAX_DISPLAYED_QUESTIONS = 7`.
- [x] **P0.4 Trust UI & Demo loader** (`shared/trustReport.ts`, `src/components/TrustReportPanel.tsx`, `src/components/ReviewPanel.tsx`, `src/components/RequestInput.tsx`): quote/source/AI wording/status traces, "Rules-only mode (AI unavailable)" badge, and "Load demo conversation".
- [x] **P0 Gate:** `npm run typecheck`, `npm test` (27 files / 201 tests), `npm run build` passed.
- [x] **P1.1 Statement ledger & supersession** (`shared/ledger.ts`, `shared/pipeline.ts`, `shared/fallback.ts`): replacement, extension, exclusion, tentative non-supersession & conflicts.
- [x] **P1.2 Hand-crafted Dev/Frozen Eval** (`tests/eval/*.json`, `tests/eval/frozen.sha256`, `scripts/run-eval.ts`, `tests/eval.test.ts`, `docs/eval-results.md`): 22 dev + 24 hashed frozen cases.
- [x] **Hackathon Docs + Final Gate**: `README.md` (problem, 30s flow, demo, honest metrics & limits), `DEMO.md` (2–3 min demo script), final validation.
- [ ] **P2 Optional polish**: not started (quota preserved; deferred).

## Known Issues / Limitations
- Offline-only semantic verification rejects 3/4 zero-overlap/cross-script paraphrases on `frozen.json` (`frz-p10`, `frz-p11`, `frz-p12`) by design to keep unsafe FP at 0.
- `frozen.json` thread misses: `frz-t10` (`pages` on `6-page`) and `frz-t02` (`/tuition/` confirmed).
- Live Gemini eval requires `GEMINI_API_KEY` in `.env.local` (not run during offline gate).

## Resume Commands
- Typecheck & offline tests: `npm run typecheck; if ($?) { npm test }`
- Offline eval: `npx tsx scripts/run-eval.ts`
- Production build & dev server: `npm run build` / `npm run dev`
