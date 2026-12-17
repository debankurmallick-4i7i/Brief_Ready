# BriefReady Evaluation Report (Offline Deterministic Suite)

Generated: 2026-12-17

> **Methodology & Caveats:**
> - Legacy `tests/gold/requests.json` (and the earlier 60-pair / 10-message baseline) are **AI-generated, unreviewed development smoke tests** kept unchanged for regression checks.
> - `dev.json` is an internal development set (not blind or independent).
> - `frozen.json` is hashed (`tests/eval/frozen.sha256`) and never tuned against; its misses are reported honestly below.
> - Offline rules-only mode deliberately requires either lexical/script overlap or semantic Layer 1 confirmation, so cross-script / zero-overlap true paraphrases stay conservative (demoted to Unclear) when Gemini is offline — preserving 0% unsafe promotion over paraphrase recall.

## Dataset: `dev` (v1.0.0)
- **Mode:** `offline_rules` (deterministic CI-safe, no network / no API key)
- **SHA-256 (cases):** `41329412951edeec577b62ea8ede780194690f340cbdda3ac7129ca03d1b8bde`
- **Cases:** 22 (12 pairs, 10 threads)

### Pair Verification
| Metric | Value |
|---|---|
| TP / TN / FP / FN | 4 / 8 / 0 / 0 |
| Pair Precision / Recall | 100.0% / 100.0% |
| Unsupported claims incorrectly Confirmed (FP) | 0 |
| Honest paraphrases rejected offline (FN) | 0 |

### Thread Extraction & Ledger
| Metric | Value |
|---|---|
| Expected Confirmed patterns matched | 13/15 (86.7%) |
| Prohibited / tentative leaked to Confirmed (FP) | 0 |
| Excluded / Superseded / Unclear matched | 3/3 / 2/2 / 5/5 |
| Contradiction / supersession / extension resolved | 4/4 |
| Irrelevant / already-answered question leaks | 0 |
| Duplicate questions | 0 |

### Per-Language Breakdown
| Language | Passed / Total | Pair FP | Pair FN | Thread Prohibited Confirmed |
|---|---:|---:|---:|---:|
| en | 13/14 | 0 | 0 | 0 |
| banglish | 2/2 | 0 | 0 | 0 |
| hinglish | 1/1 | 0 | 0 | 0 |
| bn | 3/3 | 0 | 0 | 0 |
| hi | 2/2 | 0 | 0 | 0 |

### Explicit False Positives
- None (0 false positives).

### Honest Misses / Offline Rejections
- **dev-t03** (thread): Missed expected Confirmed pattern /portfolio/
- **dev-t03** (thread): Missed expected Confirmed pattern /4 pages/

## Dataset: `frozen` (v1.0.0)
- **Mode:** `offline_rules` (deterministic CI-safe, no network / no API key)
- **SHA-256 (cases):** `f225f6463ce804e4a10882ce33230b538cd89608691d7e58c72edaac7562078f`
- **Cases:** 24 (14 pairs, 10 threads)

### Pair Verification
| Metric | Value |
|---|---|
| TP / TN / FP / FN | 1 / 10 / 0 / 3 |
| Pair Precision / Recall | 100.0% / 25.0% |
| Unsupported claims incorrectly Confirmed (FP) | 0 |
| Honest paraphrases rejected offline (FN) | 3 |

### Thread Extraction & Ledger
| Metric | Value |
|---|---|
| Expected Confirmed patterns matched | 15/16 (93.8%) |
| Prohibited / tentative leaked to Confirmed (FP) | 0 |
| Excluded / Superseded / Unclear matched | 3/3 / 1/1 / 3/3 |
| Contradiction / supersession / extension resolved | 3/3 |
| Irrelevant / already-answered question leaks | 1 |
| Duplicate questions | 0 |

### Per-Language Breakdown
| Language | Passed / Total | Pair FP | Pair FN | Thread Prohibited Confirmed |
|---|---:|---:|---:|---:|
| en | 13/15 | 0 | 1 | 0 |
| hi | 2/2 | 0 | 0 | 0 |
| hinglish | 1/3 | 0 | 1 | 0 |
| bn | 1/2 | 0 | 1 | 0 |
| banglish | 1/1 | 0 | 0 | 0 |
| mixed | 1/1 | 0 | 0 | 0 |

### Explicit False Positives
- **frz-t10** (thread): Asked forbidden/answered/irrelevant question "pages"

### Honest Misses / Offline Rejections
- **frz-p10** (pair): Honest zero_overlap_paraphrase rejected (The claim introduces entity "mobile_phone", which the quote does not contain.): "Users should be able to send questions from a mobile phone."
- **frz-p11** (pair): Honest faithful_num_equiv rejected (Contains hedge word "around", so it is not settled.): "Need a salon app with budget around 15,000."
- **frz-p12** (pair): Honest faithful_num_equiv rejected (The claim mentions "shop", which the client's words do not.): "Website budget for our shop is 15000."
- **frz-t02** (thread): Missed expected Confirmed pattern /tuition/
