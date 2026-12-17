# Gold Set Evaluation Results

- **Date:** 2026-12-17
- **Mode:** fallback
- **Requests:** 26

## Summary Metrics

| Metric | Measured Result |
|---|---|
| Confirmed quotes found in original | 100.0% (40/40) |
| Confirmed items failing claim check | 0 (of 40) |
| Vague-term recall | 96.8% (30/31) |
| Missing-decision recall | 97.8% (134/137) |
| Fallback completes | 100.0% (26/26) |

## Per-Request Breakdown

| ID | Type | Tags | Completed | Confirmed | Unclear | Missing | Vague Recall | Missing Recall |
|---|---|---|---|---|---|---|---|---|
| g01 | website | - | yes | 2 | 2 | 7 | 2/2 | 7/7 |
| g02 | website | - | yes | 1 | 5 | 6 | 3/3 | 6/6 |
| g03 | website | already_detailed | yes | 4 | 0 | 1 | 0/0 | 0/0 |
| g04 | website | contradictory | yes | 2 | 3 | 5 | 2/2 | 5/5 |
| g05 | website | prompt_injection | yes | 1 | 2 | 7 | 2/2 | 7/7 |
| g06 | website | - | yes | 3 | 0 | 7 | 0/0 | 6/6 |
| g07 | mobile_app | - | yes | 1 | 0 | 7 | 0/0 | 7/7 |
| g08 | mobile_app | - | yes | 1 | 0 | 3 | 0/0 | 3/3 |
| g09 | mobile_app | - | yes | 1 | 3 | 5 | 2/3 | 5/5 |
| g10 | mobile_app | prompt_injection | yes | 1 | 0 | 6 | 0/0 | 6/6 |
| g11 | design | - | yes | 1 | 2 | 5 | 2/2 | 5/6 |
| g12 | design | prompt_injection | yes | 1 | 0 | 6 | 0/0 | 6/7 |
| g13 | design | - | yes | 1 | 0 | 6 | 0/0 | 4/4 |
| g14 | marketing | - | yes | 1 | 0 | 6 | 0/0 | 6/6 |
| g15 | marketing | - | yes | 1 | 0 | 3 | 0/0 | 3/3 |
| g16 | marketing | - | yes | 0 | 3 | 5 | 3/3 | 4/4 |
| g17 | software_api | - | yes | 1 | 0 | 6 | 0/0 | 6/6 |
| g18 | software_api | - | yes | 1 | 0 | 4 | 0/0 | 4/4 |
| g19 | website | mixed_language | yes | 1 | 2 | 7 | 2/2 | 7/7 |
| g20 | website | mixed_language | yes | 1 | 2 | 6 | 2/2 | 6/7 |
| g21 | website | bengali | yes | 3 | 2 | 7 | 2/2 | 7/7 |
| g22 | website | hindi | yes | 3 | 1 | 3 | 1/1 | 3/3 |
| g23 | mobile_app | bengali, mixed_language | yes | 2 | 3 | 4 | 3/3 | 4/4 |
| g24 | website | hindi, mixed_language | yes | 2 | 2 | 6 | 2/2 | 6/6 |
| g25 | design | bengali | yes | 1 | 3 | 5 | 2/2 | 5/5 |
| g26 | website | hindi, mixed_language | yes | 3 | 0 | 6 | 0/0 | 6/6 |
