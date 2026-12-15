# House of Reds — Progress (central tracker)

This file is the single source of truth for project status. It lives in the repo root next to `plan.md`.

**How it works**

- Each milestone runs in its **own session**, started with the matching brief in `SESSION_BRIEFS.md`.
- Every session **ends by updating this file** (milestone table, decisions, handoff log) and committing it.
- Read this file first before starting any milestone.

---

## Milestones

| ID | Milestone | Depends on | Status | Session / PR | Notes |
|---|---|---|---|---|---|
| M0 | Foundations: scaffold, CI, empty site on Pages | none | ⬜ Not started | | Ready to start (all decisions locked in) |
| M1 | Data: schemas, import, parity tests | M0 | ⬜ Not started | | Ready once M0 is done |
| M2 | Stats engine | M1 | ⬜ Not started | | |
| M3 | Public site | M2 | ⬜ Not started | | |
| M4 | Admin shell: PAT login, commit engine | M0, M1 schemas | ⬜ Not started | | Can run in parallel with M2/M3 |
| M5 | Admin round workflow | M2, M4 | ⬜ Not started | | |
| M6 | Cutover: round 20 in the new system | M3, M5 | ⬜ Not started | | |
| M7 | Extras | M6 | ⬜ Not started | | Optional, pick as wanted |

Status key: ⬜ Not started · 🟦 In progress · 🟩 Done · 🟥 Blocked

---

## Decisions

All initial questions from `plan.md` are resolved. Future decisions get appended here.

| ID | Question | Decision | Status |
|---|---|---|---|
| D-1 | Privacy (`plan.md` §11) | **Option A:** Public repo (`josemagrinho/house-of-reds`) and public GitHub Pages site; only repo owner can edit. Keep `payments.json` separate so option C can be added later. | ✅ Decided |
| D-2 | Win rate definition | `greens ÷ (greens + reds)` everywhere. | ✅ Decided |
| D-3 | "Total bets" | Show **Total tips = 266** (matches the sheet) and also **Bets = 264** (excludes `no_bet`). | ✅ Decided |
| D-4 | No-bet, late fine and €2 fee rules | Late fine (€5) is triggered when someone misses the submission deadline. Late tips can still be submitted and enter the multiple; if a late tip loses, the player pays the normal loss fine **in addition** to the €5 late fine. The €2 weekly fee **is** still owed on a `no_bet`. | ✅ Decided |
| D-5 | Multiple 1A odds (19.49 vs 17.26) | Keep **19.49** via `multipleOverrides` — the betting site has multiple boosters, so 19.49 is the real odds bet on. Support an optional booster override (`totalOdds` + `reason`) in data and admin UI. | ✅ Decided |
| D-6 | Pending debt vs late fines | Keep separate, and also show a combined total owed per player (and combined bank total on Money page). | ✅ Decided |
| D-7 | Dates | Add round dates (`opensAt`, `closesAt`) and tip kickoff dates (`kickoffAt`) from round 20 onward; `null` for rounds 1–19 (no back-fill). | ✅ Decided |
| D-8 | Admins | Single admin: José Magrinho (`josemagrinho`). | ✅ Decided |
| D-9 | Repository owner/name, custom domain | `josemagrinho/house-of-reds` (no custom domain; GitHub Pages URL `https://josemagrinho.github.io/house-of-reds/`). | ✅ Decided |
| D-10 | UI language | English UI with a translations file (`src/i18n/`); tips, markets, and WhatsApp messages stay in Portuguese. | ✅ Decided |
| D-11 | History | Season 4 only for now. | ✅ Decided |

---

## Handoff log

Newest first. Each session adds an entry using this template.

```
### M? — <title> — <date>
Status: Done / Partly done / Blocked
Branch or PR: <link>
What was built: <3–6 bullets>
Decisions made (and why): <bullets, or "none">
Deviations from plan.md: <bullets, or "none">
Tests: <what runs, what passes>
How to verify: <exact commands or URLs>
Known issues / follow-ups: <bullets>
Next session needs to know: <anything non-obvious>
```

### Setup — Repo & finalized plans — 2026-12-15
Status: Done
Branch or PR: `main` (initial commit)
What was built:
- Reviewed Season 4 workbook (`House_of_Reds___Season_4.xlsx`) and `plan.md` draft v1.
- Finalized `plan.md` (v1.0) with tweaks: `note` and `kickoffAt` fields on tips, explicit `no_bet` + late-fine + booster override rules, documented old-sheet formula bugs for parity tests, live deploy polling in admin, and `workflow_dispatch` on `deploy.yml`.
- Locked in all 11 decisions (D-1 through D-11) in `PROGRESS.md` and updated `SESSION_BRIEFS.md`.
- Configured GitHub CLI (`gh`) and pushed initial planning docs to `https://github.com/josemagrinho/house-of-reds`.
Decisions made (and why): D-1 through D-11 (see table above).
Deviations from plan.md: none.
Tests: N/A (docs-only setup).
How to verify: Check `plan.md`, `PROGRESS.md`, and `SESSION_BRIEFS.md` on `https://github.com/josemagrinho/house-of-reds`.
Known issues / follow-ups:
- Keep `House_of_Reds___Season_4.xlsx` handy for M1 import.
Next session needs to know:
- Ready to start **M0 — Foundations** immediately. Vite base path must be `"/house-of-reds/"`.
