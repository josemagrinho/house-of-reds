# House of Reds — Project Plan

> A website for the House of Reds betting group: stats for every player, club, tip and multiple, a general classification, and an admin area to run each round. No backend and no database. Data is JSON files in this repository, the site is hosted on GitHub Pages, and the admin screens save by committing to the repo.

Status: **v1.0 (finalized)** — based on the Season 4 workbook (`House_of_Reds___Season_4.xlsx`, exported from Google Sheets). All initial project decisions are recorded in `PROGRESS.md`.

Repository: `https://github.com/josemagrinho/house-of-reds` (public, single owner/admin)
Live URL (once M0 deploys): `https://josemagrinho.github.io/house-of-reds/`

---

## 1. Goals and non-goals

**Goals**

1. Replace the Google Sheet as the system of record. Rounds are run entirely from the site starting at round 20.
2. Public stats pages (desktop and mobile) that cover everything the sheet shows today: classification, per-player, per-club, per-market, per-competition, per-odds-range, per-round, multiples, money.
3. Admin screens, usable on a phone, for each step of a round: create the round, draw A/B, enter tips, settle results, record payments, generate the WhatsApp messages.
4. Everything lives in this repo: data, code, history, backups. Nothing to pay for or maintain elsewhere.
5. Every number on the site can be traced to raw data through documented rules, and every rule has a test.

**Non-goals (for now)**

- Real-time updates. Publishing takes about a minute after each save.
- Automatic match results or live odds from a football API.
- Player self-service (players logging in to enter their own tips).
- A native mobile app.

---

## 2. What exists today (Season 4 workbook)

| Sheet | Role | Plan |
|---|---|---|
| `Tips` | Raw data: 266 rows (14 players × 19 rounds), one tip per player per round | Becomes the round files |
| `Multiples` | 38 multiples (A and B for rounds 1–19) plus an empty round 20 | Derived from tips (with optional booster overrides); no longer stored separately |
| `Late fines` | 3 late fines (rounds 17, 18, 19) | Stored per round |
| `Settings` | Lists of players, 30 competitions, 205 teams, 59 tip types | Becomes master data |
| `Dashboard` | Classification, totals, debt | Dashboard and Money pages |
| `Stats` | Per-round stats | Rounds pages |
| `Overall Stats` | Team, market, competition and odds-range tables | Overall and Clubs pages |
| `Player Stats` | Same tables, filtered by a chosen player | Player pages |
| `Randomizer` | Random split of 14 players into Multiple A / B (7 each) | Admin: Draw |
| `WhatsApp Messages` | "Aposta N aberta" message and the "Livro do Judeu" debt message | Admin: Messages |

The calculated sheets use Google-only functions (`LET`, `BYROW`, `MAP`, `WRAPCOLS`, `COUNTUNIQUEIFS`). The logic will be re-implemented from the definitions in section 6, not translated from the formulas.

---

## 3. Key decisions

| # | Decision | Choice | Why |
|---|---|---|---|
| D1 | Hosting | **GitHub Pages**, deployed by GitHub Actions | Free, lives with the repo, nothing else to run |
| D2 | Data store | **JSON files in the repo**, one file per round | Small diffs, few edit conflicts, git history is the audit log and the backup |
| D3 | App | **Vite + React + TypeScript** single-page app | Static output suits Pages; React has the best ecosystem for tables, charts and forms |
| D4 | Routing | **Hash routing** (`/#/players/...`) | GitHub Pages cannot rewrite unknown paths to `index.html`; hash routes always work |
| D5 | Stats | Computed **in the browser** from the JSON by a pure TypeScript module | The data is about 100 KB; the same code runs in tests and in CI |
| D6 | Admin writes | **Browser → GitHub API**, using a fine-grained personal access token (PAT) | The only way to write without a server; commits are atomic and reviewable |
| D7 | Validation | **Zod schemas** shared by the app, scripts and CI | One definition of "valid data", enforced before a save and again on every push |
| D8 | Rules | Stored in `season.json` as settings, never hardcoded | Fee, stake, fine rule and late fine can change without a code change |
| D9 | Derived values | Fines, multiple odds (unless boosted), multiple status, win rates and debt are **never stored** | The admin screens and public pages cannot disagree |

### Constraints on GitHub Pages

1. **Privacy (Decided: Option A — Public).** GitHub Pages on the free plan requires a public repository and publishes a public site. Only the repo owner (`josemagrinho`) has write access. `payments.json` stays separate so privacy option C (encrypted bundle) can be added later without a redesign.
2. **Admin login (Single admin: `josemagrinho`).** A static site has no server, so there is no browser-only OAuth login flow. The admin pastes a fine-grained PAT, scoped strictly to `josemagrinho/house-of-reds` (`Contents: Read and write`), into `/#/admin`. Section 8 covers how this works and how to limit the risk.

---

## 4. Architecture

```mermaid
flowchart LR
    subgraph Repo["GitHub repository (josemagrinho/house-of-reds)"]
        D["data/*.json"]
        C["app source"]
        W["Actions workflows"]
    end
    Admin["Admin (phone / laptop)"] -- "commit via GitHub API (PAT)" --> D
    D -- "push to main" --> W
    C --> W
    W -- "validate, test, build" --> P["GitHub Pages"]
    P --> V["Everyone else (read-only)"]
    Admin -- "reads fresh data via GitHub API" --> D
```

- **Public side:** the site loads a bundled JSON file (built from `data/`) and computes all stats in the browser.
- **Admin side:** reads the latest data straight from the repo through the API, so it is fresh even while a deploy is still running. It edits that data and commits it back.
- **Deploy:** every push to `main` runs validation, then builds and publishes. A commit with invalid data fails validation and is **not** deployed, so the live site never breaks.

---

## 5. Repository layout

```
house-of-reds/
├─ plan.md
├─ PROGRESS.md
├─ SESSION_BRIEFS.md
├─ README.md                      # setup, how to run locally, admin PAT guide
├─ data/
│  ├─ master/
│  │  ├─ players.json             # id, name, slug
│  │  ├─ teams.json               # id, name, aliases[]
│  │  ├─ competitions.json        # id, name, country, aliases[]
│  │  └─ markets.json             # id, label, allowed periods, selection options
│  └─ seasons/
│     └─ s4/
│        ├─ season.json           # name, rules, player ids, list of round numbers
│        ├─ rounds/
│        │  ├─ 01.json … 19.json  # one file per round
│        │  └─ 20.json
│        └─ payments.json         # which fees and fines have been paid
├─ schema/                        # Zod schemas + business-rule validators
├─ scripts/
│  ├─ import-xlsx.ts              # one-time: workbook → JSON
│  ├─ validate.ts                 # used by CI and by `pnpm validate`
│  └─ build-data.ts               # merges data/ into one bundle for the site
├─ src/
│  ├─ domain/                     # pure TS: types, rules, stats (no React, no DOM)
│  ├─ data/                       # loaders: static bundle and GitHub API
│  ├─ admin/                      # GitHub client, auth, forms, commit logic
│  ├─ i18n/                       # UI translations (English default; tips/messages stay PT)
│  ├─ pages/
│  └─ components/
├─ tests/                         # unit + parity tests
└─ .github/workflows/
   ├─ ci.yml                      # runs on pull requests
   └─ deploy.yml                  # runs on push to main (+ workflow_dispatch)
```

**Why one file per round:** a save touches only that round's file (plus `payments.json`), so diffs stay readable, history is per round, and edits to different rounds never conflict.

---

## 6. Data model

### 6.1 Conventions

- Ids are lowercase slugs: `jose-magrinho`, `real-sociedad`, `uefa-champions-league`.
- Money is a number in euros with at most 2 decimals. Odds are decimal odds.
- Dates are ISO 8601 strings. Historical rounds (1–19) have `null` dates because the workbook has none; dates are recorded going forward from round 20 (decision D-7).
- Tip status: `pending` | `won` | `lost` | `push` | `no_bet`.
- Round status: `draft` → `open` → `closed` → `settled`.

### 6.2 `season.json`

```json
{
  "id": "s4",
  "name": "Season 4",
  "currency": "EUR",
  "players": ["jose-magrinho", "joao-facas", "..."],
  "rounds": [1, 2, 3, "…", 20],
  "rules": {
    "feePerTip": 2,
    "stakePerMultiple": 14,
    "tipsPerMultiple": 7,
    "fine": { "min": 5, "oddsThreshold": 2.0, "multiplier": 5 },
    "lateFine": 5,
    "pushOdds": 1.0
  }
}
```

### 6.3 `rounds/NN.json`

```json
{
  "number": 19,
  "status": "settled",
  "opensAt": null,
  "closesAt": null,
  "draw": {
    "seed": null,
    "A": ["player-id", "…7 ids"],
    "B": ["player-id", "…7 ids"]
  },
  "tips": [
    {
      "player": "jose-magrinho",
      "multiple": "B",
      "competition": "uefa-conference-league",
      "home": "real-sociedad",
      "away": "torreense",
      "market": "golos-partes",
      "period": null,
      "selection": "Fora marca em ambas as partes",
      "odds": 5.4,
      "kickoffAt": null,
      "note": null,
      "status": "won"
    },
    {
      "player": "carlos-carvalho",
      "multiple": "B",
      "status": "no_bet"
    }
  ],
  "lateFines": [{ "player": "jose-magrinho" }],
  "multipleOverrides": {
    "A": { "totalOdds": 19.49, "reason": "bookmaker multiple booster" }
  }
}
```

- There is one tip per player per round (14 per round). `multiple` comes from the draw.
- A `no_bet` tip has only `player`, `multiple`, `status: "no_bet"`, and optional `note`.
- `note` (optional string) preserves extra context from column M of the workbook (scorer names for `Super Sub` / `Marcador` / `Jogador Marca e Equipa Ganha`, exact score `0-0` for `Resultado Correto`, etc.) and is editable in the admin tip form.
- `kickoffAt` (optional ISO 8601 string, `null` for rounds 1–19) records match kickoff dates going forward (D-7).
- `multipleOverrides` stores real bookmaker multiple boosters, e.g., `{"A": {"totalOdds": 19.49, "reason": "bookmaker multiple booster"}}` (D-5).
- The sheet stores the tip as one string, such as `Resultado Duplo & Golos | TR | Casa ou Empate & Acima 1.5`. The importer splits it into `market`, `period` and `selection` and checks that re-joining gives back the original string (lossless round-trip). For display, the app joins them again.

### 6.4 `payments.json`

```json
{
  "payments": [
    { "player": "diogo-cardinhos", "round": 17, "kind": "late_fine", "paidAt": null, "note": "imported from Season 4 workbook" },
    { "player": "jose-magrinho", "round": 3, "kind": "fine", "paidAt": "2026-10-01" }
  ]
}
```

- `kind` is `fee`, `fine` or `late_fine`. A record means "this item has been paid".
- What is **owed** is always derived: a €2 fee for every round the player was in (including `no_bet` rounds, per D-4), a loss fine for each lost tip, and a €5 late fine for each entry in `lateFines`. What is **paid** is this file.
- Imported payments get `paidAt: null` because the sheet only had checkboxes.

### 6.5 Master data

`players.json`, `teams.json`, `competitions.json` and `markets.json` are lists with stable ids. Display names can be fixed in one place. `aliases` absorbs the spelling variants found in the sheet, so a rename never breaks history.

### 6.6 Derived values (never stored)

| Value | Rule |
|---|---|
| Loss fine for a tip | `lost`: if odds ≥ 2.0 then `odds × 5`, else `5`. Anything else (`won`, `push`, `no_bet`, `pending`): `0`. Rounded to cents. |
| Late fine (D-4) | `rules.lateFine` (€5) for each entry in `round.lateFines`. Triggered when a player misses the submission deadline. A late tip can still be entered in the multiple; if it loses, the player owes **both** the €5 late fine and the loss fine. |
| Multiple total odds | If `multipleOverrides[letter]?.totalOdds` is set (bookmaker booster, D-5), use it. Otherwise, product of the odds of its tips, with `push` and `no_bet` counting as `1.0`. |
| Multiple status | `lost` if any tip is `lost`; `pending` if any tip is `pending` (and none is `lost`); `won` if all tips are `won` / `push` / `no_bet` (with at least one `won`). |
| Actual return | `stake × total odds` if won, else `0`. Rounded to cents. |
| Profit | `return − stake` |
| Fees owed (D-4) | `feePerTip` (€2) for each round the player is in, **including `no_bet` rounds**. |
| Pending debt (D-6) | `unpaid fees + unpaid loss fines`. Unpaid late fines are tracked separately, and a **combined total owed** (`pending debt + unpaid late fines`) is also shown. |
| Group bank | `paid loss fines` (matches the sheet's €585.30). The Money page also displays `paid late fines` (€5.00) and the combined total (€590.30). |

---

## 7. Stats definitions

All stats come from one pure module, `src/domain/stats`. Each is a function of the data, so it is unit-testable.

**Terms.** *Green* = won tip, *red* = lost tip. **Win rate = greens ÷ (greens + reds)** everywhere (D-2).

### 7.1 Global
Total tips (266, matches the sheet), real bets (264, excludes `no_bet`, per D-3), greens, reds, pushes, no bets, win rate, total staked, total returns, profit, group bank.

### 7.2 Classification (leaderboard)
Per player: tips, bets, won, lost, push, no bet, win rate, average odds, average won odds, won-odds multiplier (product of all won odds), fines paid, pending debt, late fines (count and €), combined total owed. Sortable by every column. Default sort is greens, then win rate.

### 7.3 Breakdown tables
The same set of columns is reused for every grouping, for everyone and for a single player:

| Grouping | Columns |
|---|---|
| Club | bets, home, away, greens, reds, win rate, avg / min / max odds, best won odd |
| Market | bets, greens, reds, win rate, avg odds, max odds |
| Competition | bets, greens, reds, win rate, avg odds |
| Odds range | bets, greens, reds, win rate, avg odds (ranges: 1.00–1.29, 1.30–1.49, 1.50–1.69, 1.70–1.89, 1.90–2.09, 2.10–2.99, 3.00+) |
| Round | tips, won, lost, win rate, max / min / avg odds, unique competitions, fines |

A club's bets are the tips whose **match involves that club**, home or away. This is how the sheet counts. A second view, *club backed* versus *club tipped against*, is possible from `selection` and is listed as an extra.

### 7.4 Additions once the data is clean
Current form (last 5), longest and current green/red streaks, cumulative win rate and bankroll over rounds, win rate versus the win rate implied by the odds, best and worst market per player, player × club matrix.

---

## 8. Admin

### 8.1 Access

1. The admin (`josemagrinho`) opens `/#/admin` and pastes a **fine-grained PAT**: scoped strictly to `josemagrinho/house-of-reds`, permission *Contents: Read and write* (and optionally *Actions: Read* to poll deploy status), with an expiry date.
2. The app checks the token against the repository and confirms push access. Without it, the admin area stays locked.
3. The token stays in the browser (`localStorage`, or `sessionStorage` if "remember me" is off). It is never written to the repository.
4. Only the repo owner has write access. Revoking the token in GitHub Settings immediately cuts off browser access.

Limits to know about: a token in the browser is exposed if the device is compromised or the site ever had an XSS bug. To keep the risk small, the app loads no third-party scripts, tokens are repo-scoped and expire, and CI protects the data's integrity regardless of who writes it.

### 8.2 Round lifecycle and screens

| Step | Screen | What it does |
|---|---|---|
| 1 | **Round setup** | Creates the next round with its closing date and time (status `draft` → `open`) |
| 2 | **Draw** | Shuffles the 14 players into A and B (7 each) with a seeded random number generator. The seed and result are saved. You can redraw until tips are entered. |
| 3 | **Messages** | Generates the "Aposta N aberta" message and the "Livro do Judeu" debt message for one-tap copy (see 8.5) |
| 4 | **Tip entry** | One row per player: competition → home / away teams (searchable list) → market → period → selection → odds → optional kickoff date & note (scorer/score). Live checks: 14 tips, 7 per multiple, odds ≥ 1.01, and a non-blocking warning if two players pick the same match. Includes "no bet", "late fine" toggle, and optional multiple booster override (`totalOdds` + `reason`). |
| 5 | **Close** | Locks entry (`open` → `closed`) |
| 6 | **Settle** | Mark each tip won / lost / push. Shows resulting multiple odds (with booster override if set), status, profit and fines. Saving marks the round `settled`. |
| 7 | **Money** | Mark fees, fines and late fines as paid (individual toggles + one-tap "Mark all paid" per player). Shows who owes what (separate + combined) and the group bank. |
| 8 | **Master data** | Add or rename players, teams, competitions and markets. Merge duplicates through aliases. |

All screens are designed for a phone first.

### 8.3 How a save works

1. The admin edits in a form. Zod and the business-rule checks run live.
2. A **diff preview** shows exactly which JSON files and fields will change.
3. On confirm, the app creates a **single commit** with the Git Data API (blobs → tree → commit → move `main`). A save that touches several files is atomic. The commit message states what happened, for example `round 20: settle (11 won, 3 lost)`.
4. If `main` moved since the page loaded, the app re-reads the changed files. If the edit doesn't overlap with them, it re-applies it automatically. Otherwise it shows the conflict and asks the admin what to do.
5. After a successful commit, the UI shows **"Saved — publishing…"** and (when the Actions API is accessible) polls the latest `deploy.yml` run until it turns **Live ✓**, with a direct link to the run.

### 8.4 Safety

- **Audit log and undo:** git history. Every change has an author, a time and a diff. Reverting is a normal `git revert`.
- **Locking:** settled rounds are read-only in the admin unless "Reopen round" is used, which requires a reason that goes into the commit message. Payments can still be added to settled rounds.
- **No hard deletes in the UI:** removing a tip means setting it to `no_bet` or clearing it before the round closes. Anything else goes through git.
- **Drafts:** half-entered forms are kept in `localStorage` so a lost connection doesn't lose work. They are never the source of truth.

### 8.5 Message formats (from the workbook)

*Round open:*
```
🔴 *HOUSE OF REDS T4* 🔴
Janela *Aposta {n}* aberta!
⏰ Fecho: {dd/MM}, {HH:mm}
Enviem as vossas tips! 🎯
```

*Debt ("Livro do Judeu"):* `*Livro do Judeu:*` followed by one line per player with a pending debt or unpaid late fines, in the form `Name - €X.XX` and, if applicable, ` + €5.00 (1x) multa atraso`. If nobody owes anything: `Nenhuma dívida pendente!`.

---

## 9. Site map

| Route | Page | Replaces |
|---|---|---|
| `/#/` | **Dashboard**: totals, group bank, classification, latest round | `Dashboard` |
| `/#/players` and `/#/players/:slug` | Player index; player page with form, streaks and all breakdown tables | `Player Stats` |
| `/#/clubs` and `/#/clubs/:slug` | Club index; club page with home/away split and who tipped it | `Overall Stats` (teams) |
| `/#/tips` | **Tips explorer**: all tips, filterable by round, player, club, competition, market, status and odds | `Tips` |
| `/#/multiples` | A/B card per round with legs, odds (with booster badge if overridden), result, and a bankroll curve | `Multiples` |
| `/#/rounds` and `/#/rounds/:n` | Round list; round summary | `Stats` |
| `/#/stats` | Markets, competitions, odds ranges | `Overall Stats` |
| `/#/money` | Fees, fines, late fines, debt per person (separate + combined) | `Dashboard` + `Late fines` |
| `/#/admin/*` | Admin screens (section 8) | `Randomizer`, `WhatsApp Messages`, data entry |

- **Mobile UX:** responsive navigation with a compact mobile nav bar / drawer and horizontally scrollable or card-adapted tables so checking stats on a phone feels native.
- **Season selector:** in the header, hidden until a second season exists (D-11).
- **Language (D-10):** English UI backed by a single translations file (`src/i18n/`); tips, markets, and WhatsApp messages stay in Portuguese.

---

## 10. Tech stack

| Concern | Choice |
|---|---|
| Build / language | Vite, TypeScript (strict), pnpm |
| UI | React, React Router (hash router), Tailwind CSS, shadcn/ui |
| Tables and charts | TanStack Table, Recharts |
| Data fetching | TanStack Query |
| Validation | Zod |
| GitHub API | Octokit (browser) |
| Tests | Vitest (domain, schema, parity); Playwright later for admin flows against a mocked GitHub API |
| Quality | ESLint, Prettier, TypeScript `--noEmit` in CI |
| One-time import | A Node script using a spreadsheet-reading library (dev dependency only) |

---

## 11. Privacy

**Decided (D-1): Option A (Public).**

- The repository (`josemagrinho/house-of-reds`) and GitHub Pages site are public, with write access restricted to the owner (`josemagrinho`).
- `payments.json` is kept as a separate file and `build-data` leaves a hook for Option C (client-side encrypted bundle on a private repo) so the Money page or whole dataset can be locked down later without a redesign.

---

## 12. Testing and validation

**Layers**

1. **Schema:** every file under `data/` must match its Zod schema.
2. **Invariants** (run in CI and in the admin before saving):
   - exactly 14 tips per round, one per player in the season
   - 7 tips in each of A and B
   - the draw matches the tips' `multiple`
   - every `player`, `team`, `competition`, `market` id exists in the master data
   - odds ≥ 1.01 for every non-`no_bet` tip
   - settled rounds have no `pending` tip
   - every payment refers to something that is actually owed
   - *(soft warning in Admin UI)* two players picking the same match in the same round
3. **Unit tests** for each rule in 6.6 and each stat in section 7, using small hand-made fixtures.
4. **Parity tests:** the imported Season 4 data must reproduce the workbook's valid cached numbers.

**Parity targets (from the Season 4 workbook)**

| Check | Expected |
|---|---|
| Total rows in `Tips` / real bets | 266 total tips (includes 3 pushes and 2 no-bets) / 264 real bets |
| Greens / reds | 162 / 99 |
| Win rate (greens ÷ (greens + reds)) | 0.6206896552 (62.1%) |
| Total staked / returns / profit | €532.00 / €1,620.43 / €1,088.43 |
| Multiple 1A total odds (boosted override) | 19.49 (raw tips product: 17.26) |
| Total loss fines / paid loss fines (group bank) | €664.15 / €585.30 |
| Late fines (total / paid) | 3 fines (€15.00) / 1 paid (€5.00 — Diogo R17) |
| Sporting CP | 17 bets: 9 home, 8 away; 8 greens, 9 reds |
| Round 1 | 14 tips, 11 won, 3 lost, fines €15.00 |
| Pending debt (fees + loss fines) | Ricardo Pé-Leve €4.00 · João Facas €17.25 · Filipe Galveias €19.60 · Miguel Fradinho €14.00 |
| Rounds | 19 settled; each has 14 tips |

**Known bugs in the old workbook (do NOT replicate):**
- `Player Stats` only scanned `Tips!C2:C100` (missing rounds 8–19).
- `Dashboard` win rate divided by all tips (including pushes and no-bets) instead of `greens + reds`.
- `Tips` column K had shifted `ISBLANK` row refs starting at row 184 (`#ref!` on row 194); cached values were unaffected.
- `Multiples` row 15 (`7B`) referenced `B14` instead of `B15` (both €14, so value was unaffected).

---

## 13. CI/CD

**`ci.yml`** (pull requests): install → typecheck → lint → validate data → tests.

**`deploy.yml`** (push to `main` and manual `workflow_dispatch`):

1. `validate` job: same checks as CI.
2. `build` job (needs `validate`): `build-data` then `vite build` with `base: "/house-of-reds/"`.
3. `deploy` job (needs `build`): upload and deploy to GitHub Pages.
4. A concurrency group makes sure two quick saves don't deploy at the same time.

Repository settings: Pages source = GitHub Actions; `main` is the deploy branch.

---

## 14. Migration from the workbook

A one-time script, `scripts/import-xlsx.ts`, reads the workbook's cached values and writes everything under `data/`.

1. **Players** from `Settings`; ids are slugs of the names.
2. **Teams** from `Settings`; aliases are added for spelling variants and typos found in `Tips` (e.g. `Bodo/Glint` → `Bodo/Glimt`, `Atletico de Madrid` → `Atletico Madrid`, duplicate `Estugarda`, `Dunkerkue`, `Nurembeg`, casing fixes). Any team in `Tips` that isn't mapped stops the import and is reported.
3. **Competitions:** the 30 names are mapped to canonical names and countries through an explicit mapping table (for example `Liga israel` → Israel, top flight). Anything unmapped stops the import.
4. **Tips:** the combined `Tip` string is split into `market` / `period` / `selection` (normalizing `Golos Equipas` → `Golos Equipa`, `2P` → `2a Parte` via aliases) and verified by re-joining. Column M is imported into `note` (except `Multa 5 euros cardinhos` which is already in `Late fines`). Blank `No bet` rows become `no_bet`, with `multiple` inferred from whichever multiple (A or B) has 6 active tips in that round.
5. **Draws** are rebuilt from each round's A/B assignments (`seed: null`).
6. **Multiple overrides:** Multiple `1A` gets `multipleOverrides.A = { totalOdds: 19.49, reason: "bookmaker multiple booster" }` (D-5).
7. **Late fines** are attached to their rounds (Diogo R17, Carlos R18, José Magrinho R19).
8. **Payments** are created from the `Fee Paid` and `Fine Paid` columns and the `Late fines` sheet, with `paidAt: null`.
9. **Report:** the script prints everything it fixed or couldn't map, then runs the parity tests. The import is only considered finished when they pass and the report is reviewed.

---

## 15. Roadmap

Each milestone ends with something you can open and check. Detailed prompts and handoffs live in `SESSION_BRIEFS.md` and `PROGRESS.md`.

**M0 — Foundations**
- [ ] Vite + React + TypeScript + Tailwind + shadcn/ui scaffold
- [ ] `ci.yml` and `deploy.yml`; placeholder site live on GitHub Pages
- *Done when:* placeholder app shell with all routes is live at `https://josemagrinho.github.io/house-of-reds/` and CI is green.

**M1 — Data**
- [ ] Zod schemas and invariant checks
- [ ] `import-xlsx.ts`; all of Season 4 written to `data/`
- [ ] Import report with every cleanup and mapping reviewed
- [ ] Parity tests passing (section 12)
- *Done when:* the repo holds clean Season 4 data and every parity target passes.

**M2 — Stats engine**
- [ ] Derived rules (6.6) and every stat in section 7, unit-tested
- *Done when:* the engine reproduces every valid number on `Dashboard`, `Stats`, `Overall Stats` and `Player Stats`.

**M3 — Public site**
- [ ] Dashboard and classification
- [ ] Player pages
- [ ] Clubs, tips explorer, multiples, rounds, overall stats, money
- *Done when:* every page above exists, works cleanly on desktop and mobile, and matches the engine/sheet.

**M4 — Admin shell**
- [ ] PAT login, repository and permission check, fresh data load
- [ ] Commit engine: diff preview, atomic multi-file commit, conflict handling, live deploy status
- *Done when:* you can make a harmless change (edit a player alias) from a phone and see it live.

**M5 — Admin round workflow**
- [ ] Round setup → draw → messages → tip entry → close → settle → money
- [ ] Master-data editor
- *Done when:* one round can be run end to end without touching GitHub directly.

**M6 — Cutover**
- [ ] Dry run on a test branch, then run round 20 entirely in the new system
- [ ] Mark the Google Sheet read-only and link it from the README as the archive
- *Done when:* round 20 is settled and the Sheet is no longer edited.

**M7 — Extras (pick as wanted)**
- Charts (bankroll, form, streaks), shareable images for WhatsApp, installable app (PWA) for admins, multi-season support and earlier seasons, privacy option C, optional match results from a football data API.

---

## 16. Risks and limits

| Risk | Mitigation |
|---|---|
| Data is public on the free plan | Accepted (D-1); `payments.json` kept separate for future encryption option |
| A leaked or over-privileged PAT | Fine-grained, repo-only, expiring token; no third-party scripts; every change is visible in git and revertible |
| Concurrent saves (e.g. phone + laptop) | Atomic commits against the current `main`, automatic retry, conflict screen |
| Bad data pushed by hand | CI validation blocks the deploy; the live site keeps the last good version |
| 1–2 minute delay before the public site shows a save | Admin reads fresh data from the API; UI polls deploy status until live |
| GitHub API changes or rate limits | A few calls per save, far below the limits; all API code is isolated in `src/admin/github` |
| Rules change mid-season (fine, stake, fee) | Rules are in `season.json`; a mid-season change would need a dated rules list, which we add only if it happens |

---

## 17. Decisions

All project decisions (D-1 through D-11) are finalized and tracked in `PROGRESS.md` as the single source of truth.
