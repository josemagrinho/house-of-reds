import { useContext } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { Dataset, SeasonDataset } from '../../schema';
import { DEFAULT_SEASON_ID, fetchDataset, PreloadedDatasetContext } from './fetchDataset';

export interface UseDatasetResult {
  dataset: Dataset | undefined;
  season: SeasonDataset | undefined;
  seasonId: string;
  isLoading: boolean;
  error: Error | null;
}

export function useDataset(seasonId: string = DEFAULT_SEASON_ID): UseDatasetResult {
  const preloaded = useContext(PreloadedDatasetContext);

  const query = useQuery<Dataset, Error>({
    queryKey: ['house-of-reds-dataset'],
    queryFn: () => fetchDataset(),
    staleTime: 5 * 60_000,
    enabled: preloaded === null,
  });

  const dataset = preloaded ?? query.data;
  const season = dataset?.seasons.find((s) => s.season.id === seasonId) ?? dataset?.seasons[0];

  return {
    dataset,
    season,
    seasonId: season?.season.id ?? seasonId,
    isLoading: preloaded === null && query.isLoading,
    error: preloaded === null ? query.error : null,
  };
}
