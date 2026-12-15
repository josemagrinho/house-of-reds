import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import type {
  CompetitionsFile,
  MarketsFile,
  PaymentsFile,
  PlayersFile,
  Round,
  Season,
  TeamsFile,
} from '../schema';
import { loadAndValidateDataDir } from './validate';

export interface PublicSeasonBundle {
  season: Season;
  rounds: Round[];
}

export interface PublicDatasetBundle {
  generatedAt: string;
  players: PlayersFile;
  teams: TeamsFile;
  competitions: CompetitionsFile;
  markets: MarketsFile;
  seasons: PublicSeasonBundle[];
}

export interface PublicPaymentsBundle {
  generatedAt: string;
  seasons: Record<string, PaymentsFile>;
}

/**
 * Builds the static runtime JSON bundles under `public/data/`:
 * - `dataset.json`: master data + seasons + rounds (no payments)
 * - `payments.json`: payments keyed by season id (kept separate per D-1 / plan §11)
 */
export function buildDataBundles(
  dataDir: string,
  outDir: string,
): { datasetBundle: PublicDatasetBundle; paymentsBundle: PublicPaymentsBundle } {
  const { dataset, errors } = loadAndValidateDataDir(dataDir);
  if (!dataset || errors.length > 0) {
    throw new Error(
      `Cannot build data bundle; validation failed with ${errors.length} error(s):\n` +
        errors.map((e) => `  - ${e}`).join('\n'),
    );
  }

  const generatedAt = new Date().toISOString();

  const datasetBundle: PublicDatasetBundle = {
    generatedAt,
    players: dataset.players,
    teams: dataset.teams,
    competitions: dataset.competitions,
    markets: dataset.markets,
    seasons: dataset.seasons.map(({ season, rounds }) => ({
      season,
      rounds: [...rounds].sort((a, b) => a.number - b.number),
    })),
  };

  const paymentsBySeason: Record<string, PaymentsFile> = {};
  for (const { season, payments } of dataset.seasons) {
    paymentsBySeason[season.id] = payments;
  }

  const paymentsBundle: PublicPaymentsBundle = {
    generatedAt,
    seasons: paymentsBySeason,
  };

  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, 'dataset.json'), JSON.stringify(datasetBundle), 'utf8');
  writeFileSync(join(outDir, 'payments.json'), JSON.stringify(paymentsBundle), 'utf8');

  return { datasetBundle, paymentsBundle };
}

function main(): void {
  const dataDir = resolve(process.argv[2] ?? 'data');
  const outDir = resolve(process.argv[3] ?? join('public', 'data'));
  const { datasetBundle, paymentsBundle } = buildDataBundles(dataDir, outDir);

  const roundsCount = datasetBundle.seasons.reduce((acc, s) => acc + s.rounds.length, 0);
  const paymentsCount = Object.values(paymentsBundle.seasons).reduce(
    (acc, p) => acc + p.payments.length,
    0,
  );

  console.log(
    `Built data bundles in ${outDir}: ${datasetBundle.seasons.length} season(s), ${roundsCount} round(s), ${paymentsCount} payment(s).`,
  );
}

const isDirectRun =
  process.argv[1] !== undefined && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;

if (isDirectRun) {
  main();
}
