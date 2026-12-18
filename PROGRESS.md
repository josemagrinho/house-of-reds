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
| M0 | Foundations: scaffold, CI, empty site on Pages | none | 🟩 Done | `main` | Scaffold, placeholder shell, CI & Pages deploy live |
| M1 | Data: schemas, import, parity tests | M0 | 🟩 Done | `main` | Zod schemas, validator, Season 4 data & parity tests |
| M2 | Stats engine | M1 | 🟩 Done | `main` | Pure `src/domain` rules + stats engine, CLI, unit & parity tests |
| M3 | Public site | M2 | 🟩 Done | `main` | Data bundles, TanStack Query/Table, Recharts, all §9 public pages |
| M4 | Admin shell: PAT login, commit engine | M0, M1 schemas | 🟩 Done | `main` | PAT login, Octokit client, atomic Git Data commit engine, diff/conflict UI, alias demo |
| M5 | Admin round workflow | M2, M4 | 🟩 Done | `main` | Full round lifecycle screens, seeded draw, WhatsApp messages, tip entry, settle, money, master data |
| M6 | Cutover: round 20 in the new system | M3, M5 | 🟦 In progress | `main` | README/admin runbook done; awaiting real Round 20 & Sheet archive |
| M7 | Extras | M6 | 🟦 In progress | `main` | Bankroll/form/streaks charts + optional matchResult/SofaScore URL |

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

### M6 (prep) + M7 (Charts & Match Links) — 2026-12-18
Status: Partly done (M6 awaiting real Round 20 + Sheet archive; M7 first slice done)
Branch or PR: `main`
What was built:
- **M6 prep:** Updated `README.md` with the complete step-by-step Admin Round Runbook and Round 20 cutover checklist (and added `pnpm stats` to local commands).
- **M7 Charts (bankroll, form, streaks):**
  - Added `computePlayerFormAndStreaks` (last 5 form, current & longest green/red streaks, cumulative win rate over rounds) and `computeGlobalTrendSeries` (round & cumulative bankroll + win rate) in `src/domain/stats.ts`.
  - Added `FormPills` and `StreakBadge` to the Classification table (`Dashboard`, `Players`) and Player Detail KPIs + Cumulative Win Rate Recharts line chart.
  - Upgraded `MultiplesPage` bankroll chart to a `ComposedChart` (round profit bars + cumulative bankroll curve) and added a Group Cumulative Win Rate Over Rounds chart to `StatsPage`.
- **M7 Match results & SofaScore link:**
  - Added optional, backward-compatible `matchUrl` (validated URL) and `matchResult` (e.g. `2-1`) fields to `ActiveTipSchema` (`schema/round.ts`), editable in Admin `TipEntryScreen` and `SettleScreen`, and displayed as a score badge + clickable link on `MultipleCard`.
Decisions made (and why):
- Kept `matchUrl` and `matchResult` optional on tips so all 266 Season 4 tips remain valid without back-filling. SofaScore does not offer an unblocked public API (Cloudflare-protected), so automated SofaScore scraping was intentionally avoided.
Deviations from plan.md: none.
Tests: `pnpm test` passes all 55 tests (`tests/domain.test.ts`, `tests/schema.test.ts`, `tests/parity.test.ts`, `tests/admin.test.ts`, `tests/workflow.test.ts`, `tests/routes.test.tsx`). `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm validate`, and `pnpm build` all pass.
How to verify:
- Local: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm validate && pnpm test && pnpm build`
- Live: check Classification form/streaks on `/#/`, player form/streaks/win-rate chart on `/#/players/jose-magrinho`, bankroll chart on `/#/multiples`, group win-rate trend on `/#/stats`, and Score / SofaScore URL inputs in `/#/admin`.
Known issues / follow-ups:
- Complete M6 once real **Round 20** is run, settled, paid, and visible on the site, and the Google Sheet is set to read-only.
- For automated match scores later, integrate an official football API (e.g. `football-data.org` or `API-Football`) via GitHub Actions rather than scraping SofaScore.
Next session needs to know:
- Ready for real Round 20 entry in `/#/admin` (M6 completion) and any remaining M7 extras.

### M5 — Admin round workflow — 2026-12-18
Status: Done
Branch or PR: `main`
What was built:
- Implemented pure round lifecycle and admin workflow helpers (`src/admin/workflow.ts`, `src/admin/drafts.ts`): deterministic seeded Fisher-Yates A/B draw (`runSeededDraw`), Portuguese WhatsApp message generators (`formatRoundOpenMessage` and `formatDebtMessage` / "Livro do Judeu" per `plan.md` §8.5), lifecycle transitions (`createNextRound`, `redrawRound`, `closeRound`, `settleRound`, `reopenRound` with mandatory reason), one-tap `markAllPaidForPlayer`, and `localStorage` per-round draft persistence.
- Built shared `AdminCommitBar` (`src/admin/components/AdminCommitBar.tsx`) reused across all admin editing screens for live M1 validation (errors + duplicate-match warnings), collapsible `DiffPreview`, editable commit message, conflict handling, and live deploy polling.
- Built all mobile-first admin screens from `plan.md` §8.2 and wired them into `src/pages/AdminPage.tsx`:
  - `RoundSetupScreen`: create next round + seeded draw, redraw (locked once tips exist), close entry, and reopen settled rounds with mandatory reason recorded in the commit message.
  - `MessagesScreen`: one-tap copy for both Portuguese WhatsApp templates.
  - `TipEntryScreen`: 14 player cards grouped by draw (A/B), competition/teams/market/period/selection/odds/kickoffAt/note, `no_bet` & `lateFine` toggles, optional multiple booster overrides (D-5), read-only locking on settled rounds, and automatic `localStorage` drafts.
  - `SettleScreen`: tap-friendly `Won` / `Lost` / `Push` controls with live Multiple A/B outcomes (including booster badge) and loss fines preview.
  - `MoneyAdminScreen`: live group/combined bank KPIs, individual payment checkboxes, and one-tap "Mark all paid" per player (works on settled rounds too).
  - `MasterDataScreen`: add/edit players, teams, competitions, markets, manage aliases, and atomically merge duplicate teams (rewriting historical round references).
- Added end-to-end Round 20 lifecycle and workflow tests in `tests/workflow.test.ts` verifying every transition, seeded draw, Portuguese WhatsApp messages, and full M1 validation of a simulated Round 20.
Decisions made (and why): none (followed D-1 through D-11).
Deviations from plan.md: none.
Tests: `pnpm test` passes all 54 tests (3 in `tests/workflow.test.ts`, 9 in `tests/admin.test.ts`, 18 in `tests/routes.test.tsx`, 7 in `tests/domain.test.ts`, 8 in `tests/parity.test.ts`, 9 in `tests/schema.test.ts`). `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm validate`, and `pnpm build` all pass.
How to verify:
- Local: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm validate && pnpm test && pnpm build`
- Live: open `https://josemagrinho.github.io/house-of-reds/#/admin`, sign in with your fine-grained PAT, and walk through the 6 workflow tabs (`Round & Draw`, `Messages`, `Tip Entry`, `Settle`, `Money`, `Master Data`).
Known issues / follow-ups:
- Production bundle is ~1,199 kB; lazy-loading `/#/admin` and chart pages is a good quick polish in M6/M7.
- Ready for **M6 — Cutover**: dry run, run real Round 20 in the new system, polish README/admin docs, and archive the Google Sheet.
Next session needs to know:
- Ready to start **M6 — Cutover** (`SESSION_BRIEFS.md` M6).

### M4 — Admin shell — 2026-12-18
Status: Done
Branch or PR: `main`
What was built:
- Installed `@octokit/rest` and implemented token storage (`src/admin/auth.ts`: `localStorage` when "Remember me" is checked, else `sessionStorage`, never written to the repo).
- Implemented browser GitHub client (`src/admin/github.ts`): `verifyToken` (verifies authenticated user and `permissions.push === true` on `josemagrinho/house-of-reds`), `readDatasetFromRepo` (reads latest `data/**/*.json` from `main` via Git Tree/Blob APIs), and `pollDeployStatus` (polls `deploy.yml` for the commit SHA with graceful fallback when `Actions: Read` is not granted).
- Implemented browser-side M1 schema + invariant validator (`src/admin/validation.ts`), line-level diff preview (`src/admin/diff.ts`), and single-commit Git Data API engine (`src/admin/commitEngine.ts`: validates before saving, creates blobs → tree → commit → `updateRef(force: false)`, auto-retries on non-overlapping `main` moves, and returns a structured conflict when edited files overlap).
- Built the `/#/admin` UI (`src/pages/AdminPage.tsx`, `AliasDemoEditor.tsx`, `DiffPreview.tsx`, `ConflictBanner.tsx`, `PublishStatusBanner.tsx`) with PAT login, reload/sign-out controls, live M1 validation feedback, diff preview, conflict screen, live `"Saved — publishing… → Live ✓"` deploy banner, and the Player Alias demo editor proving the end-to-end save path.
- Added 9 mocked GitHub API tests in `tests/admin.test.ts` covering push permission checks, deploy polling fallback, diff preview, M1 validation blocking, atomic commit, non-overlapping auto-retry, and overlapping conflict handling.
Decisions made (and why): none (followed D-1 through D-11).
Deviations from plan.md: none.
Tests: `pnpm test` passes all 51 tests (9 in `tests/admin.test.ts`, 18 in `tests/routes.test.tsx`, 7 in `tests/domain.test.ts`, 8 in `tests/parity.test.ts`, 9 in `tests/schema.test.ts`). `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm validate`, and `pnpm build` all pass.
How to verify:
- Local: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm validate && pnpm test && pnpm build`
- Live: open `https://josemagrinho.github.io/house-of-reds/#/admin`, paste a fine-grained PAT (`Contents: Read and write`, optional `Actions: Read`), add/remove a player alias, review the diff, commit, and watch the deploy status turn `Live ✓`.
Known issues / follow-ups:
- Round workflow screens (setup, seeded draw, WhatsApp messages, tip entry, close/settle, Money one-tap ledger, full master-data editor) are next in **M5 — Admin round workflow**.
- Consider lazy-loading `/#/admin` and chart pages in a later pass to reduce the initial bundle size (~1,157 kB).
Next session needs to know:
- Ready to start **M5 — Admin round workflow** (`plan.md` §8.2, §8.4, §8.5).
- `src/admin/` already provides `verifyToken`, `readDatasetFromRepo`, `validateRepoFiles`, `computeFileDiffs`, `commitRepoChanges`, `DiffPreview`, `ConflictBanner`, and `PublishStatusBanner` for all M5 screens to reuse directly.

### M3 — Public site — 2026-12-15
Status: Done
Branch or PR: `main`
What was built:
- Implemented `scripts/build-data.ts` generating two static bundles under `public/data/` (`dataset.json` with master + seasons + rounds and `payments.json` kept separate per D-1 / `plan.md` §11), gitignored `public/data/`, and added `predev` script so local dev always builds fresh data bundles.
- Built runtime data loader in `src/data/` (`fetchDataset`, `useDataset`, `PreloadedDatasetProvider`) backed by `@tanstack/react-query` respecting Vite `BASE_URL`.
- Built reusable UI primitives (`DataTable` on `@tanstack/react-table` v8 with sorting/search/horizontal scroll, `StatCard`, `StatusBadge`, `BoostBadge`, `MultipleCard`, `BreakdownColumns`, `PageState`, `src/lib/format.ts`) and expanded `src/i18n/en.ts` (D-10).
- Built every public page from `plan.md` §9: Dashboard (`/#/`), Players (`/#/players`, `/#/players/:slug`), Clubs (`/#/clubs`, `/#/clubs/:slug`), Tips Explorer (`/#/tips` with multi-criteria filters), Multiples (`/#/multiples` with booster badges & Recharts cumulative profit curve), Rounds (`/#/rounds`, `/#/rounds/:n`), Overall Stats (`/#/stats` with Recharts odds-range bar chart + Market/Competition/Odds Range tables), and Money (`/#/money` with group bank, combined bank, separate + combined debt, and itemized open balances).
- Updated `tests/routes.test.tsx` to render all routes against the real Season 4 dataset and verify key numbers (`€585.30`, `€590.30`, `Boosted`, `19.49`, `Sporting CP`, `9H / 8A`, `José Magrinho`, `55.6%`).
Decisions made (and why):
- Pinned `@tanstack/react-table` to `^8.21.3` (stable v8 API) instead of v9.
Deviations from plan.md: none.
Tests: `pnpm test` passes all 42 tests (18 in `tests/routes.test.tsx`, 7 in `tests/domain.test.ts`, 8 in `tests/parity.test.ts`, 9 in `tests/schema.test.ts`). `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm validate`, and `pnpm build` all pass.
How to verify:
- Local: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm validate && pnpm test && pnpm build`
- Live: `https://josemagrinho.github.io/house-of-reds/` (all public routes in `plan.md` §9).
Known issues / follow-ups:
- Production JS chunk is ~1,020 kB (mostly Recharts); route-level lazy loading can split it in a later pass if desired.
- `/#/admin` remains a placeholder until **M4 — Admin shell** and **M5 — Admin round workflow**.
- §7.4 extras (form, streaks, implied win rate, player × club matrix) remain deferred to M7.
Next session needs to know:
- Ready to start **M4 — Admin shell** (`/#/admin`, PAT login, Octokit client, atomic Git Data API commit engine, conflict handling, deploy polling).
- `public/data/` is generated at build/dev time by `scripts/build-data.ts` and is gitignored; source of truth remains `data/`.

### M2 — Stats engine — 2026-12-15
Status: Done
Branch or PR: `main`
What was built:
- Implemented pure derived-value rules in `src/domain/rules.ts` (`roundCents`, `calcWinRate`, `calcTipLossFine`, `calcMultipleOutcome` with booster override and `push`/`no_bet` handling, `calcPlayerMoney`, `calcMoneySummary` with separate + combined debt and group bank).
- Implemented pure master-data indexer and display helper in `src/domain/loader.ts` (`indexMasterData`, `getSeasonDataset`, `formatTipLabel`).
- Implemented all `plan.md` §7.1–§7.3 stats in `src/domain/stats.ts` (`computeGlobalStats`, `computeLeaderboard`, `computeClubBreakdown`, `computeMarketBreakdown`, `computeCompetitionBreakdown`, `computeOddsRangeBreakdown`, `computeRoundBreakdown`, `computePlayerStats`), exported via `src/domain/index.ts`. Zero React/DOM/Node dependencies.
- Added `scripts/stats.ts` (`pnpm stats`, `--player <slug>`, `--round <n>`, `--club <slug>`, `--season <id>`) for spot-checking Season 4 numbers from the terminal.
- Added hand-made fixture unit tests in `tests/domain.test.ts` covering every §6.6 rule and §7.1–§7.3 stat, and updated `tests/parity.test.ts` so all Season 4 parity checks run directly through `src/domain`.
Decisions made (and why): none (followed D-1 through D-11).
Deviations from plan.md: none.
Tests: `pnpm test` passes all 41 tests (7 in `tests/domain.test.ts`, 8 in `tests/parity.test.ts`, 9 in `tests/schema.test.ts`, 17 in `tests/routes.test.tsx`). `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm validate`, `pnpm stats --player jose-magrinho`, and `pnpm build` all pass.
How to verify:
- Local: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm validate && pnpm test && pnpm build`
- CLI spot-checks: `pnpm stats`, `pnpm stats --player jose-magrinho`, `pnpm stats --round 1`, `pnpm stats --club sporting-cp`
Known issues / follow-ups:
- `scripts/build-data.ts` and `src/data/` runtime fetchers are next in **M3 — Public site**.
- §7.4 extras (form, streaks, cumulative bankroll/win-rate curves, implied win rate, player × club matrix) are intentionally deferred per M2 scope.
Next session needs to know:
- Ready to start **M3 — Public site** (`scripts/build-data.ts`, `src/data/`, public pages in `plan.md` §9) or **M4 — Admin shell** in parallel.
- All stats and money calculations are pure functions in `src/domain` and accept `Dataset` / `SeasonDataset` directly.

### M1 — Data — 2026-12-15
Status: Done
Branch or PR: `main`
What was built:
- Added Zod v4 schemas (`schema/common.ts`, `schema/master.ts`, `schema/season.ts`, `schema/round.ts`, `schema/payments.ts`, `schema/index.ts`) covering all master files, season config, rounds (including `note`, `kickoffAt`, `no_bet`, `lateFines`, `multipleOverrides`), and payments.
- Implemented cross-file invariant checker (`schema/invariants.ts`) and CLI validator (`scripts/validate.ts`, `pnpm validate`) checking uniqueness, foreign keys, `home !== away`, `odds >= 1.01`, draw/tip alignment, settled-round completeness, market period/selection validity, payment-to-owed-item integrity, and duplicate-match soft warnings.
- Implemented `scripts/import-xlsx.ts` using `exceljs` to import `House_of_Reds___Season_4.xlsx` with explicit competition mapping, team deduplication/alias/casing cleanup, lossless tip string splitting (`market`/`period`/`selection`), column M notes, inferred `no_bet` multiples, Multiple 1A booster override (`19.49`), late fines, and filtered payments (ignoring 152 spurious `Fine Paid = TRUE` cells on non-lost rows).
- Generated and committed Season 4 JSON dataset under `data/master/*.json` and `data/seasons/s4/` (14 players, 202 teams, 30 competitions, 24 markets, 19 rounds, 266 tips, 3 late fines, 324 payments) after user approval of the import report.
- Added unit tests for schemas/invariants (`tests/schema.test.ts`) and full Season 4 parity tests (`tests/parity.test.ts`) verifying every `plan.md` §12 benchmark target.
Decisions made (and why): none (followed D-1 through D-11).
Deviations from plan.md: none.
Tests: `pnpm test` passes all 34 tests (9 in `tests/schema.test.ts`, 8 in `tests/parity.test.ts`, 17 in `tests/routes.test.tsx`). `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm validate`, and `pnpm build` all pass with 0 errors and 0 warnings.
How to verify:
- Local: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm validate && pnpm test && pnpm build`
- Re-run import: `pnpm exec tsx scripts/import-xlsx.ts <path-to-House_of_Reds___Season_4.xlsx>`
Known issues / follow-ups:
- `scripts/build-data.ts` remains a placeholder until M3 (public site data bundle).
- `src/domain` stats engine is next (M2); `tests/parity.test.ts` currently uses inline calculations for M1 data verification and can be complemented or expanded by M2 domain tests.
Next session needs to know:
- Ready to start **M2 — Stats engine** (`src/domain/`, `plan.md` §7 & §12) or **M4 — Admin shell** in parallel.
- `schema/` exports all Zod schemas, TypeScript types, `isActiveTip`, and `validateDataset`; `scripts/validate.ts` exports `loadAndValidateDataDir`.
- `tsconfig.json` has `noUncheckedIndexedAccess` enabled.

### M0 — Foundations — 2026-12-15
Status: Done
Branch or PR: `main`
What was built:
- Scaffolded Vite 8 + React 19 + TypeScript 6 (strict) + pnpm 12 + Tailwind CSS v4 + shadcn/ui (`radix-nova`, `button`, `sheet`) + React Router 7 (`HashRouter`) + ESLint + Prettier + Vitest (`jsdom` + Testing Library).
- Created the repository folder layout from `plan.md` §5 (`data/master`, `data/seasons/s4/rounds`, `schema`, `scripts/`, `src/domain`, `src/data`, `src/admin`, `src/i18n`, `src/pages`, `src/components`, `tests`).
- Added `.github/workflows/ci.yml` (`typecheck`, `lint`, `format:check`, `validate`, `test`, `build`) and `.github/workflows/deploy.yml` (`validate` -> `build` -> `deploy` to GitHub Pages with `base: "/house-of-reds/"`, `pages` concurrency group, and `workflow_dispatch`), and enabled GitHub Pages (`build_type: workflow`).
- Built the responsive placeholder app shell (`AppShell`) with desktop header nav and mobile drawer (`Sheet`) covering all routes in `plan.md` §9, English UI strings in `src/i18n/en.ts`, and placeholder pages rendering their route names/params.
- Wrote `README.md` covering local dev commands, CI/deploy workflow, and generating a fine-grained PAT for `/#/admin`.
Decisions made (and why): none (followed D-1 through D-11).
Deviations from plan.md:
- `ci.yml` triggers on `push` to `main` and `workflow_dispatch` in addition to `pull_request` so CI status runs and stays green on `main` as well as PRs.
- Added `pnpm-workspace.yaml` (`allowBuilds: { esbuild: true }`) for pnpm 12 compatibility.
- Added no-op placeholder stubs for `scripts/import-xlsx.ts`, `scripts/validate.ts`, and `scripts/build-data.ts` so `pnpm validate` and `deploy.yml` pass before M1/M3.
Tests: `pnpm test` runs 17 tests in `tests/routes.test.tsx` covering every site-map route, parameter rendering, desktop header nav, mobile nav drawer, and `HashRouter`; all 17 pass. `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm validate`, and `pnpm build` also pass.
How to verify:
- Local: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm validate && pnpm test && pnpm build` (use `pnpm.cmd` in Windows PowerShell if `.ps1` scripts are restricted).
- Live: `https://josemagrinho.github.io/house-of-reds/` (plus `#/players`, `#/players/jose-magrinho`, `#/clubs`, `#/clubs/sporting-cp`, `#/tips`, `#/multiples`, `#/rounds`, `#/rounds/19`, `#/stats`, `#/money`, `#/admin`).
Known issues / follow-ups:
- `House_of_Reds___Season_4.xlsx` is needed locally for M1 (`scripts/import-xlsx.ts`).
- `scripts/validate.ts`, `scripts/build-data.ts`, `schema/`, `src/domain/`, `src/data/`, and `src/admin/` are placeholders pending M1–M5.
Next session needs to know:
- Ready to start **M1 — Data** (`House_of_Reds___Season_4.xlsx` + `plan.md` §6, §12, §14).
- Pinned `typescript` to `6.0.3` because `typescript-eslint@8.76.0` supports `<6.1.0`; omitted `baseUrl` from `tsconfig.json` as deprecated in TS 6.
- pnpm 12 passes script flags directly without `--`, so keep strict flags like `--max-warnings 0` inside `package.json` scripts.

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
