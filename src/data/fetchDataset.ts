import { createContext } from 'react';
import type { Dataset, PaymentsFile, SeasonDataset } from '../../schema';
import type { PublicDatasetBundle, PublicPaymentsBundle } from '../../scripts/build-data';

export const DEFAULT_SEASON_ID = 's4';

export const PreloadedDatasetContext = createContext<Dataset | null>(null);

export async function fetchDataset(baseUrl: string = import.meta.env.BASE_URL): Promise<Dataset> {
  const normalizedBase = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  const [datasetRes, paymentsRes] = await Promise.all([
    fetch(`${normalizedBase}data/dataset.json`),
    fetch(`${normalizedBase}data/payments.json`),
  ]);

  if (!datasetRes.ok) {
    throw new Error(`Failed to load dataset.json (${datasetRes.status})`);
  }
  if (!paymentsRes.ok) {
    throw new Error(`Failed to load payments.json (${paymentsRes.status})`);
  }

  const datasetBundle = (await datasetRes.json()) as PublicDatasetBundle;
  const paymentsBundle = (await paymentsRes.json()) as PublicPaymentsBundle;

  const seasons: SeasonDataset[] = datasetBundle.seasons.map(({ season, rounds }) => {
    const payments: PaymentsFile = paymentsBundle.seasons[season.id] ?? { payments: [] };
    return { season, rounds, payments };
  });

  return {
    players: datasetBundle.players,
    teams: datasetBundle.teams,
    competitions: datasetBundle.competitions,
    markets: datasetBundle.markets,
    seasons,
  };
}
