# House of Reds

Stats website and round-management admin area for the **House of Reds** betting group. No backend and no database: all data lives as JSON files in this repository and the static site is hosted on GitHub Pages.

- **Live site:** https://josemagrinho.github.io/house-of-reds/
- **Project plan & status:** see [plan.md](./plan.md) and [PROGRESS.md](./PROGRESS.md)

## Local development

### Prerequisites

- Node.js 22+ (Node 24 recommended)
- pnpm 12 (`corepack enable` or `npm install -g pnpm`)

### Commands

```bash
pnpm install        # install dependencies
pnpm dev            # start Vite dev server (base: /house-of-reds/)
pnpm typecheck      # run TypeScript strict check (tsc --noEmit)
pnpm lint           # run ESLint
pnpm format:check   # check Prettier formatting
pnpm format         # format files with Prettier
pnpm validate       # validate data JSON files against schemas & invariants
pnpm stats          # spot-check Season 4 stats from the terminal (--player, --round, --club)
pnpm test           # run Vitest unit/route tests
pnpm build          # build data bundle + production dist/
pnpm preview        # preview production build locally
```

> **Windows PowerShell note:** if `.ps1` scripts are blocked by execution policy, use `pnpm.cmd` instead of `pnpm` (or run commands from Git Bash / Command Prompt).

## How deploys work

- **Pull requests & pushes to `main` (`.github/workflows/ci.yml`):** installs dependencies with `--frozen-lockfile` and runs `typecheck`, `lint`, `format:check`, `validate`, `test`, and `build`.
- **Pushes to `main` & manual `workflow_dispatch` (`.github/workflows/deploy.yml`):**
  1. `validate` job runs all checks and data validation. If anything fails, deployment stops and the live site stays on the previous working build.
  2. `build` job runs `pnpm run build-data` and `vite build` with `base: "/house-of-reds/"`, then uploads `dist/` as a GitHub Pages artifact.
  3. `deploy` job publishes the artifact to GitHub Pages.
  4. A `pages` concurrency group serializes deployments so quick consecutive commits do not collide.

GitHub Pages is configured to deploy from **GitHub Actions** (`main` branch). Hash routing (`/#/...`) is used so every route works directly on GitHub Pages without server-side rewrites.

## Generating a fine-grained PAT for the admin area

The admin area (`/#/admin`) commits edits straight to this repository through the GitHub REST/Git Data API using a fine-grained Personal Access Token (PAT) stored only in your browser (`localStorage` or `sessionStorage`).

1. On GitHub, open **Settings → Developer settings → Personal access tokens → Fine-grained tokens** and click **Generate new token**.
2. Set a descriptive **Token name** (e.g. `house-of-reds-admin`) and an **Expiration** date (e.g. 90 days; rotate before expiry).
3. Ensure **Resource owner** is `josemagrinho`.
4. Under **Repository access**, select **Only select repositories** and choose **`josemagrinho/house-of-reds`**.
5. Under **Permissions → Repository permissions**:
   - **Contents**: **Read and write** _(required to read latest JSON files and commit edits)_
   - **Actions**: **Read-only** _(optional, lets the admin UI poll `deploy.yml` until live)_
   - Leave all other permissions as **No access**.
6. Click **Generate token** and copy it immediately.
7. Open `https://josemagrinho.github.io/house-of-reds/#/admin` and paste the token to sign in.

To revoke browser access at any time, delete or revoke the token in GitHub Settings.

## Running a round (Admin runbook & Round 20 cutover)

1. **Sign in:** open `https://josemagrinho.github.io/house-of-reds/#/admin` and paste your fine-grained PAT.
2. **Create round & seeded draw (`Round & Draw` tab):**
   - Click **Create Round N**, set the closing date/time, review the generated A/B draw (7 players each), and click **Commit to main**.
   - You can click **Redraw A/B** any time before tips are entered.
3. **Post WhatsApp messages (`Messages` tab):**
   - Copy **Round Open** (`Janela Aposta N aberta!`) and **Livro do Judeu** with one tap.
4. **Enter tips (`Tip Entry` tab):**
   - Fill in each player's tip (competition, home/away, market/period/selection, odds, optional kickoff time, scorer/score note, SofaScore link, `No bet`, `Late fine`).
   - Drafts are saved automatically in `localStorage` so a dropped mobile connection never loses work.
   - If the bookmaker applies a multiple booster, add it under **Multiple Booster Overrides**.
   - Click **Commit to main** once live validation passes.
5. **Close entry (`Round & Draw` tab):**
   - Click **Close entry** (`open → closed`) once all 14 tips are in.
6. **Settle round (`Settle` tab):**
   - Tap **Won / Lost / Push** for each tip (and optionally enter the final scoreline, e.g. `2-1`, or SofaScore link).
   - Verify the live **Multiple A/B** outcomes and **Round Loss Fines** preview, then click **Settle & Commit**.
   - Need to fix a mistake later? Use **Round & Draw → Reopen round** (with a short reason recorded in git history).
7. **Track payments (`Money` tab):**
   - Check off individual fees/fines/late fines or tap **Mark all paid** per player, then commit.
8. **Archive the old Google Sheet:**
   - Once Round 20 is settled and live on the site, set the Season 4 Google Sheet to view-only as a historical archive.
