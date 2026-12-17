# BriefReady Hackathon Progress Plan

- **Branch:** `fix/demo-bugs` (local-only; never push/merge without user request)
- **Last verified P1.2 gate:** 29 test files / 208 offline tests passing; dev (22) & frozen (24) evals verified (`0` unsafe pair FP, `0` prohibited confirmed).

## Tiers & Status
- [x] **P0.3 Multilingual lexicon** (`shared/lexicon.ts`): shared data-driven table (`en`, `bn`, `hi`, Banglish, Hinglish) + NFC/digit normalization + sentence lang detection.
- [x] **P0.1 Meaning-delta verification** (`shared/support.ts`, `shared/verify.ts`, `shared/gemini.ts`): batched cached semantic Layer 1 judge + mandatory Layer 2 invariant veto guards (`polarity`, `certainty_modality`, `actor_responsibility`, `numbers_currency_dates`, `scope_quantifiers`, `unsupported_entities`).
- [x] **P0.2 Certainty-aware extraction + decision states** (`shared/types.ts`, `shared/fallback.ts`, `shared/resolve.ts`, `shared/prioritise.ts`, `shared/pipeline.ts`): tentative/future/estimate/excluded kept out of Confirmed; topic gating/suppression; `whyAsked`; `MAX_DISPLAYED_QUESTIONS = 7`.
- [x] **P0.4 Trust UI & Demo loader** (`shared/trustReport.ts`, `src/components/TrustReportPanel.tsx`, `src/components/ReviewPanel.tsx`, `src/components/RequestInput.tsx`): quote/source/AI wording/status traces, "Rules-only mode (AI unavailable)" badge, and one-click multilingual "Load demo conversation" button.
- [x] **P0 Gate:** `npm run typecheck`, `npm test` (27 files / 201 tests), `npm run build` passed.
- [x] **P1.1 Statement ledger & supersession** (`shared/ledger.ts`, `shared/pipeline.ts`, `shared/fallback.ts`): replacement (`email -> WhatsApp`), extension (`Android -> +iPhone`), exclusion (`online payment -> COD only`), tentative non-supersession & firm contradictions.
- [x] **P1.2 Hand-crafted Dev/Frozen Eval** (`tests/eval/*.json`, `tests/eval/frozen.sha256`, `scripts/run-eval.ts`, `tests/eval.test.ts`, `docs/eval-results.md`): 22 dev + 24 hashed frozen cases, honest metrics & per-language breakdown.
- [ ] **Hackathon Docs + Final Gate**: `README.md` top section, `DEMO.md`, full validation (`typecheck`, `test`, `run-eval`, `build`).
- [ ] **P2 Optional polish**: extra adversarial cases + per-language breakdown.

## Resume Commands
- Typecheck & offline tests: `npm run typecheck; if ($?) { npm test }`
- Production build: `npm run build`
- Dev server: `npm run dev`
