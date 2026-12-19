import { useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { HashRouter, Route, Routes } from 'react-router-dom';
import type { Dataset } from '../schema';
import { AppShell } from '@/components/AppShell';
import { PreloadedDatasetProvider } from '@/data';
import { I18nProvider, type Locale } from '@/i18n';
import {
  AdminPage,
  ClubDetailPage,
  ClubsPage,
  DashboardPage,
  MoneyPage,
  MultiplesPage,
  NotFoundPage,
  PlayerDetailPage,
  PlayersPage,
  RoundDetailPage,
  RoundsPage,
  StatsPage,
  TipsPage,
} from '@/pages';

/**
 * Application route tree matching the site map in plan §9.
 * Separated from HashRouter so tests can drive routes via MemoryRouter.
 */
export function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<DashboardPage />} />
        <Route path="players" element={<PlayersPage />} />
        <Route path="players/:slug" element={<PlayerDetailPage />} />
        <Route path="clubs" element={<ClubsPage />} />
        <Route path="clubs/:slug" element={<ClubDetailPage />} />
        <Route path="tips" element={<TipsPage />} />
        <Route path="multiples" element={<MultiplesPage />} />
        <Route path="rounds" element={<RoundsPage />} />
        <Route path="rounds/:n" element={<RoundDetailPage />} />
        <Route path="stats" element={<StatsPage />} />
        <Route path="money" element={<MoneyPage />} />
        <Route path="admin/*" element={<AdminPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}

export function App({
  preloadedDataset,
  initialLocale,
}: { preloadedDataset?: Dataset; initialLocale?: Locale } = {}) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            retry: 1,
            refetchOnWindowFocus: false,
          },
        },
      }),
  );

  const router = (
    <HashRouter>
      <AppRoutes />
    </HashRouter>
  );

  return (
    <I18nProvider initialLocale={initialLocale}>
      <QueryClientProvider client={queryClient}>
        {preloadedDataset ? (
          <PreloadedDatasetProvider dataset={preloadedDataset}>{router}</PreloadedDatasetProvider>
        ) : (
          router
        )}
      </QueryClientProvider>
    </I18nProvider>
  );
}

export default App;
