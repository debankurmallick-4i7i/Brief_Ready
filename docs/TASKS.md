# Round 2 plan: who builds what, and when

Round 2 opens Thu 10 Dec 10:00 IST and closes **Sun 13 Dec 10:00 IST**. Plan to submit by **Sat night**, and treat Sunday morning as spare time only.

## State of the skeleton

Working now: the whole pipeline (`shared/`), the serverless endpoint, the React screens, 15 passing tests, a production build. In AI-off mode the full workflow already runs.

Not yet done: a live URL, a real Gemini key and prompt tuning, the 20-request gold set, the evidence numbers, the updated PDF.

## Debankur (team lead): pipeline, AI, evidence

- [ ] Get a free Gemini API key; set `GEMINI_API_KEY` locally and on Vercel
- [ ] Run the real model on 10 requests; fix `prompt.ts` and `schema.ts` where replies are wrong
- [ ] Grow `tests/gold/requests.json` to 20 requests (write expected results BEFORE running the tool)
- [ ] Add the 3 prompt-injection requests to the gold set and check them
- [ ] Tune the vague-term list and the per-type checklists in `rules.ts` / `checklists.ts`
- [ ] Gap audit (20 requests), survey (15 people), 3 interviews; put the real numbers in the PDF
- [ ] Write the submission text (`ROUND2_SUBMISSION.md`)

## Abhibrata: interface, QA, deploy, docs

- [ ] Create the GitHub repository (public) and push this folder
- [ ] Deploy to Vercel; test the link in a private window on a phone
- [ ] Improve the layout on a phone width (the review and brief stack in one column)
- [ ] Keyboard and screen-reader pass; run Axe and Lighthouse; fix what they flag
- [ ] Error and empty states (server down, rate limit, request too long)
- [ ] Score the gold set **blind** (he does not write the prompt)
- [ ] Update the Round 1 PDF into the Round 2 PDF (screenshots, real numbers, changes made)

## Suggested schedule

| When | Goal |
|---|---|
| Thu | Repo on GitHub, deployed URL working in fallback mode, key added, first real AI run |
| Fri | Prompt tuned on the gold set, mobile layout, accessibility, rate limit tested |
| Sat | Evidence numbers in, updated PDF, every link tested in a private window, **submit** |
| Sun (until 10:00) | Buffer only. Do not start new features |

## Cut order if time runs short

1. Click-to-highlight polish and the clarification email
2. Per-section copy buttons (keep "Copy whole brief")
3. Never cut: the verifier, the fallback, the checklists, edit and copy, the public link

## Definition of done for Round 2

A stranger opens the link, pastes a vague request with no help, and gets a draft brief with confirmed / unclear / missing, the original quoted, a deliverables checklist and questions. They can edit it and copy it.
