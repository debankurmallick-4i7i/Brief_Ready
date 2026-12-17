# BriefReady — 2–3 Minute Hackathon Demo Script

Follow this walkthrough live (with `GEMINI_API_KEY` set or completely offline in **Rules-only mode**).

## 0:00 – 0:30 | Start Screen & One-Click Multilingual Demo
1. Open the app (`npm run dev` → `http://localhost:5173`).
2. Point out the calm developer-tool layout and theme toggle, then click **"Load demo conversation"** in the request box header.
3. Show the loaded thread mixing **English, Banglish, and Bengali** with real-world messiness:
   - `"People should be able to buy tickets from their mobile."` (paraphrase check)
   - `"Maybe we can add a blog later."` (deferred / future scope)
   - `"20k should be fine."` (approximate estimate, not an approved cap)
   - `"Customers can contact us via email. Actually, make it WhatsApp instead."` (ordered supersession)
   - `"Build for Android only. Also add iPhone support."` (additive extension)
   - `"Amader site e online payment lagbe na, COD only."` (Banglish exclusion + Cash on Delivery)

## 0:30 – 1:15 | Style → About You → Questions (No Redundant Questions)
1. Click **Next**, pick a visual style (or skip), fill **About you** (e.g. your name & WhatsApp preference), and continue to **Questions**.
2. Notice what **BriefReady does NOT ask**:
   - No redundant **Budget** question (`20k` was captured as an estimate to confirm).
   - No redundant **Platforms** question (`Android` + `iPhone` were merged cleanly).
3. Pick or skip one remaining open question, then switch to **Review**.

## 1:15 – 2:15 | Review & Trust Report (The Core Principle Live)
1. Point out the **"Rules-only mode (AI unavailable)"** badge when running offline (or live Gemini verification with **AI on**).
2. In **Confirmed**, click a quote to highlight the **exact substring in the original message**:
   - **WhatsApp** and **COD only** are Confirmed; **`email`** and **online payment** are **Superseded / Excluded** (never simultaneously Confirmed).
   - **`blog later`** and **`20k should be fine`** stay out of Confirmed (*Unclear / Estimate*), with `"Maybe"` / `"should be fine"` flagged instead of turned into firm promises.
3. Open the **Trust Report** panel:
   - Every Confirmed requirement shows **Quote + Source + AI/Rule wording + Support status + Reason/Caveat**.
   - Show the verified count, demoted claim count, and invariant guards (*polarity, certainty/modality, actor, numbers/currency, scope*).

## 2:15 – 2:45 | Client Clarification Link & Exported Brief
1. Switch to **Brief**: show the editable client-voice brief, **WhatsApp / Gmail / Copy** actions, and **Markdown / Print PDF** export.
2. Mention the stateless **`#c=` client clarification link** on the Questions tab: clients answer open questions on their phone with **zero database writes**.
