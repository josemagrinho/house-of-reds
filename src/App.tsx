import { HashRouter, Route, Routes } from 'react-router-dom';
import { AppShell } from '@/components/AppShell';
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

export function App() {
  return (
    <HashRouter>
      <AppRoutes />
    </HashRouter>
  );
}

export default App;
