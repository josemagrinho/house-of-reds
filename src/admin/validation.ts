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
} from '../../schema';

export interface RepoValidationResult {
  valid: boolean;
  dataset: Dataset | null;
  errors: string[];
  warnings: string[];
}

function parseFile<T>(
  files: Record<string, string>,
  path: string,
  schema: ZodType<T>,
  errors: string[],
): T | null {
  const rawText = files[path];
  if (rawText === undefined) {
    errors.push(`Missing required file: ${path}`);
    return null;
  }

  let raw: unknown;
  try {
    raw = JSON.parse(rawText) as unknown;
  } catch (err) {
    errors.push(`Invalid JSON in ${path}: ${(err as Error).message}`);
    return null;
  }

  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const loc = issue.path.length > 0 ? issue.path.join('.') : '<root>';
      errors.push(`${path} [${loc}]: ${issue.message}`);
    }
    return null;
  }

  return parsed.data;
}

/**
 * Pure browser-compatible validator for an in-memory map of `data/.../*.json` files.
 * Runs all M1 Zod schemas and cross-file invariants before every admin commit.
 */
export function validateRepoFiles(files: Record<string, string>): RepoValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  const players = parseFile(files, 'data/master/players.json', PlayersFileSchema, errors);
  const teams = parseFile(files, 'data/master/teams.json', TeamsFileSchema, errors);
  const competitions = parseFile(
    files,
    'data/master/competitions.json',
    CompetitionsFileSchema,
    errors,
  );
  const markets = parseFile(files, 'data/master/markets.json', MarketsFileSchema, errors);

  // Discover season IDs from `data/seasons/<id>/season.json`
  const seasonIds = new Set<string>();
  for (const path of Object.keys(files)) {
    const match = /^data\/seasons\/([^/]+)\//.exec(path);
    if (match?.[1]) {
      seasonIds.add(match[1]);
    }
  }

  const seasons: SeasonDataset[] = [];
  for (const seasonId of [...seasonIds].sort()) {
    const seasonPath = `data/seasons/${seasonId}/season.json`;
    const paymentsPath = `data/seasons/${seasonId}/payments.json`;

    const season = parseFile(files, seasonPath, SeasonSchema, errors);
    const payments = parseFile(files, paymentsPath, PaymentsFileSchema, errors);

    if (season && season.id !== seasonId) {
      errors.push(`${seasonPath}: season.id "${season.id}" does not match folder "${seasonId}"`);
    }

    const roundPrefix = `data/seasons/${seasonId}/rounds/`;
    const roundPaths = Object.keys(files)
      .filter((p) => p.startsWith(roundPrefix) && p.endsWith('.json'))
      .sort();

    const rounds: Round[] = [];
    for (const roundPath of roundPaths) {
      const round = parseFile(files, roundPath, RoundSchema, errors);
      if (round) {
        const fileName = roundPath.slice(roundPrefix.length);
        const expected = `${String(round.number).padStart(2, '0')}.json`;
        if (fileName !== expected) {
          errors.push(
            `${roundPath}: filename "${fileName}" does not match round.number ${round.number} (expected "${expected}")`,
          );
        }
        rounds.push(round);
      }
    }

    if (season && payments) {
      seasons.push({ season, rounds, payments });
    }
  }

  if (!players || !teams || !competitions || !markets) {
    return { valid: false, dataset: null, errors, warnings };
  }

  const dataset: Dataset = { players, teams, competitions, markets, seasons };
  const inv = validateDataset(dataset);
  errors.push(...inv.errors);
  warnings.push(...inv.warnings);

  return {
    valid: errors.length === 0,
    dataset,
    errors,
    warnings,
  };
}
