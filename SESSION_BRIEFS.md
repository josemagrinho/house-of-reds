# House of Reds — Session briefs

One brief per milestone. To start a milestone, open a new session in the `house-of-reds` workspace and paste the **Common preamble** followed by the milestone's brief.

---

## Common preamble (paste first, every time)

```
You are working on the "House of Reds" project: a betting-group stats website with
an admin area, hosted on GitHub Pages, with all data as JSON files in the repo
(no database, no backend).

Before doing anything:
1. Read plan.md (the full project plan) and PROGRESS.md (current status, decisions,
   previous handoffs).
2. Respect the Decisions table in PROGRESS.md. If a decision you need is still open,
   stop and ask me instead of guessing.
3. Do only the milestone below. Anything outside its scope goes in
   "Known issues / follow-ups" in your handoff.
4. If plan.md and reality disagree, tell me, propose the smallest change, and record
   it under "Deviations" in your handoff.

When finished:
- Make sure all checks you added pass.
- Update PROGRESS.md: milestone status, any decisions made, and a handoff entry using
  the template at the bottom of that file.
- Give me a short summary: what works, how to verify it, and what is next.
```

---

## M0 — Foundations

**Inputs:** `plan.md`, `PROGRESS.md` (repo: `josemagrinho/house-of-reds`, Pages base path: `"/house-of-reds/"`).

**Scope**
- Scaffold: Vite + React + TypeScript (strict), pnpm, Tailwind, shadcn/ui, React Router with the hash router, ESLint, Prettier, Vitest.
- Folder layout from plan §5 (empty placeholders are fine).
- `ci.yml` (typecheck, lint, tests) and `deploy.yml` (validate → build → deploy to GitHub Pages, concurrency group, `workflow_dispatch`), with Vite `base: "/house-of-reds/"`.
- A placeholder app shell: responsive header / mobile nav matching the site map in plan §9, empty pages that render their name.
- `README.md`: how to run locally, how deploys work, how to generate a fine-grained PAT for the admin area.

**Out of scope:** data, schemas, stats, admin.

**Done when:** the placeholder site is live at `https://josemagrinho.github.io/house-of-reds/`, every route renders, and CI and deploy are green on `main`.

---

## M1 — Data

**Inputs:** `plan.md` (§6, §12, §14), `PROGRESS.md`, **`House_of_Reds___Season_4.xlsx`**.

**Scope**
- Zod schemas for every file in plan §6 (including `note` and `kickoffAt` on tips, `multipleOverrides`, and `lateFines`), plus the invariant checks from plan §12 as a `validate` script (`pnpm validate`).
- `scripts/import-xlsx.ts`: the full import in plan §14 (players, teams with alias normalization, competitions with an explicit mapping table, tips split into market / period / selection with a lossless round-trip check, column M notes, draws, Multiple 1A booster override `19.49`, late fines, payments).
- The import report: everything it cleaned or couldn't map, reviewed with me before the data is committed.
- `data/` generated and committed for Season 4.
- Parity tests for the targets in plan §12, respecting decisions D-2 to D-5 and avoiding the documented old-sheet formula bugs.

**Out of scope:** the stats engine, any UI.

**Done when:** `pnpm validate` passes on the committed data, the parity tests pass, and I've approved the import report.

---

## M2 — Stats engine

**Inputs:** `plan.md` (§6.6, §7), `PROGRESS.md`, the `data/` folder from M1.

**Scope**
- `src/domain`: typed loaders, the derived-value rules in plan §6.6 (fines, late fines, multiple odds with booster override and `push`/`no_bet` handling, multiple status, returns, profit, fees including `no_bet`, separate + combined debt, group bank), and every stat in plan §7.1 to §7.3.
- Pure functions only: no React, no DOM, no network. They must run in Node.
- Unit tests with small hand-made fixtures for each rule and stat, plus the parity tests running through this engine.
- A small CLI (`pnpm stats --player jose-magrinho`) that prints results, for spot-checking against the old sheet.

**Out of scope:** pages, charts, the §7.4 extras.

**Done when:** the engine reproduces every valid number on the old `Dashboard`, `Stats`, `Overall Stats` and `Player Stats` sheets for Season 4.

---

## M3 — Public site

**Inputs:** `plan.md` (§7, §9, §10), `PROGRESS.md`, the stats engine from M2.

**Scope**
- `build-data` script producing one bundle (keeping `payments` cleanly separable), and loaders that fetch it at runtime.
- Pages from plan §9: Dashboard and classification first (merge and verify), then Players, Clubs, Tips explorer, Multiples (with booster badge when overridden), Rounds, Overall stats, Money (separate + combined debt and bank).
- Sortable and filterable tables (TanStack Table), basic charts where the plan calls for them.
- Mobile-friendly layout, loading and empty states, UI text in a translations file (`src/i18n/`, decision D-10).

**Out of scope:** the admin, the §7.4 extras.

**Done when:** every page in plan §9 (except admin) is live, works cleanly on desktop and mobile, and its numbers match the engine/sheet.

---

## M4 — Admin shell

**Inputs:** `plan.md` (§8.1, §8.3, §8.4, §16), `PROGRESS.md`, the schemas from M1.

**Scope**
- `/#/admin` with PAT login: token check, repository and push-permission check, "remember me" choice, sign out.
- A GitHub client module (Octokit) that reads the latest files from the repo.
- The commit engine: diff preview, a single atomic commit through the Git Data API, retry on a moved `main`, a clear conflict screen, and a "Saved — publishing… → Live ✓" status (polling `deploy.yml` when permitted).
- Validation hooks that run the M1 schemas and invariants before every save.
- Tests against a mocked GitHub API for the commit and conflict paths.
- One harmless demo edit (a player alias) to prove the whole path.

**Out of scope:** the round workflow screens.

**Done when:** you can sign in from a phone, change an alias, see the diff, save, and see it live after the deploy.

---

## M5 — Admin round workflow

**Inputs:** `plan.md` (§8), `PROGRESS.md`, the engine from M2 and the shell from M4.

**Scope**
- Screens in plan §8.2: round setup, draw (seeded shuffle, saved), messages (both formats from §8.5), tip entry with live checks (including `kickoffAt`, `note`, `no_bet`, `lateFine`, duplicate-match warning, and optional multiple booster override), close, settle (shows resulting multiple odds and fines), money (with one-tap "Mark all paid" per player), master-data editor.
- Round lifecycle states and locking rules from §8.4, including "Reopen round" with a reason.
- Mobile-first forms, local drafts so nothing is lost on a dropped connection.
- Tests for each lifecycle transition and each validation rule.

**Out of scope:** extras.

**Done when:** a full round can be run, start to finish, only through the admin screens, and the resulting data passes `pnpm validate`.

---

## M6 — Cutover

**Inputs:** `PROGRESS.md`, everything above.

**Scope**
- A dry run: create a test round on a branch or a copy, run it through every screen, delete it.
- Run **round 20** for real in the new system, with the group.
- Final pass on the README and admin instructions.
- Mark the Google Sheet read-only and link it as the archive.

**Done when:** round 20 is settled, paid and visible on the site, and the Sheet is no longer edited.

---

## M7 — Extras (pick one at a time)

Candidate scopes, each its own short session: charts (bankroll, form, streaks) · shareable WhatsApp images · installable app (PWA) for admins · multi-season support · privacy option C (encrypted data bundle) · match results from a football API.

**Inputs:** `plan.md` (§7.4, §11, §15), `PROGRESS.md`.
