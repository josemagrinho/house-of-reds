import type { ReactNode } from 'react';
import type { Dataset } from '../../schema';
import { PreloadedDatasetContext } from './fetchDataset';

export function PreloadedDatasetProvider({
  dataset,
  children,
}: {
  dataset: Dataset;
  children: ReactNode;
}) {
  return (
    <PreloadedDatasetContext.Provider value={dataset}>{children}</PreloadedDatasetContext.Provider>
  );
}
