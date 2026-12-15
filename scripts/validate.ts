import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { ZodType } from 'zod';
import {
  CompetitionsFileSchema,
  MarketsFileSchema,
  PaymentsFileSchema,
  PlayersFileSchema,
  RoundSchema,
  SeasonSchema,
  TeamsFileSchema,
  validateDataset,
  type Dataset,
  type Round,
  type SeasonDataset,
} from '../schema';

export interface LoadAndValidateResult {
  dataset: Dataset | null;
  errors: string[];
  warnings: string[];
}

function readJsonFile<T>(filePath: string, schema: ZodType<T>, errors: string[]): T | null {
  if (!existsSync(filePath)) {
    errors.push(`Missing required file: ${filePath}`);
    return null;
  }

  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(filePath, 'utf8')) as unknown;
  } catch (err) {
    errors.push(`Invalid JSON in ${filePath}: ${(err as Error).message}`);
    return null;
  }

  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const loc = issue.path.length > 0 ? issue.path.join('.') : '<root>';
      errors.push(`${filePath} [${loc}]: ${issue.message}`);
    }
    return null;
  }

  return parsed.data;
}

export function loadAndValidateDataDir(dataDir: string): LoadAndValidateResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  const masterDir = join(dataDir, 'master');
  const players = readJsonFile(join(masterDir, 'players.json'), PlayersFileSchema, errors);
  const teams = readJsonFile(join(masterDir, 'teams.json'), TeamsFileSchema, errors);
  const competitions = readJsonFile(
    join(masterDir, 'competitions.json'),
    CompetitionsFileSchema,
    errors,
  );
  const markets = readJsonFile(join(masterDir, 'markets.json'), MarketsFileSchema, errors);

  const seasonsDir = join(dataDir, 'seasons');
  const seasons: SeasonDataset[] = [];

  if (!existsSync(seasonsDir)) {
    errors.push(`Missing seasons directory: ${seasonsDir}`);
  } else {
    const entries = readdirSync(seasonsDir)
      .filter((name) => !name.startsWith('.'))
      .sort();

    for (const entry of entries) {
      const seasonDir = join(seasonsDir, entry);
      if (!statSync(seasonDir).isDirectory()) continue;

      const season = readJsonFile(join(seasonDir, 'season.json'), SeasonSchema, errors);
      const payments = readJsonFile(join(seasonDir, 'payments.json'), PaymentsFileSchema, errors);

      if (season && season.id !== entry) {
        errors.push(
          `${join(seasonDir, 'season.json')}: season.id "${season.id}" does not match directory name "${entry}"`,
        );
      }

      const roundsDir = join(seasonDir, 'rounds');
      const rounds: Round[] = [];

      if (!existsSync(roundsDir)) {
        errors.push(`Missing rounds directory: ${roundsDir}`);
      } else {
        const roundFiles = readdirSync(roundsDir)
          .filter((name) => name.endsWith('.json'))
          .sort();

        for (const file of roundFiles) {
          const roundPath = join(roundsDir, file);
          const round = readJsonFile(roundPath, RoundSchema, errors);
          if (round) {
            const expectedFile = `${String(round.number).padStart(2, '0')}.json`;
            if (file !== expectedFile) {
              errors.push(
                `${roundPath}: filename "${file}" does not match round.number ${round.number} (expected "${expectedFile}")`,
              );
            }
            rounds.push(round);
          }
        }
      }

      if (season && payments) {
        seasons.push({ season, rounds, payments });
      }
    }
  }

  if (!players || !teams || !competitions || !markets) {
    return { dataset: null, errors, warnings };
  }

  const dataset: Dataset = { players, teams, competitions, markets, seasons };
  const invariantResult = validateDataset(dataset);
  errors.push(...invariantResult.errors);
  warnings.push(...invariantResult.warnings);

  return { dataset, errors, warnings };
}

function main(): void {
  const targetDir = resolve(process.argv[2] ?? 'data');
  const { dataset, errors, warnings } = loadAndValidateDataDir(targetDir);

  if (warnings.length > 0) {
    console.warn(`Warnings (${warnings.length}):`);
    for (const warning of warnings) {
      console.warn(`  - ${warning}`);
    }
  }

  if (errors.length > 0) {
    console.error(`Validation failed with ${errors.length} error(s):`);
    for (const error of errors) {
      console.error(`  - ${error}`);
    }
    process.exit(1);
  }

  const totalRounds = dataset?.seasons.reduce((acc, s) => acc + s.rounds.length, 0) ?? 0;
  const totalTips =
    dataset?.seasons.reduce(
      (acc, s) => acc + s.rounds.reduce((rAcc, r) => rAcc + r.tips.length, 0),
      0,
    ) ?? 0;

  console.log(
    `Validation passed: ${dataset?.players.players.length ?? 0} players, ` +
      `${dataset?.teams.teams.length ?? 0} teams, ` +
      `${dataset?.competitions.competitions.length ?? 0} competitions, ` +
      `${dataset?.markets.markets.length ?? 0} markets, ` +
      `${dataset?.seasons.length ?? 0} season(s), ${totalRounds} round(s), ${totalTips} tip(s)` +
      (warnings.length > 0 ? ` (${warnings.length} warning(s))` : '') +
      '.',
  );
}

const isDirectRun =
  process.argv[1] !== undefined && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;

if (isDirectRun) {
  main();
}
