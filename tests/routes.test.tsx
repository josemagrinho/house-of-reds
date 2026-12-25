import { resolve } from 'node:path';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App, AppRoutes } from '@/App';
import type { GitHubApiClient, RepoSnapshot } from '@/admin';
import { SettleScreen } from '@/admin/screens/SettleScreen';
import { TipEntryScreen } from '@/admin/screens/TipEntryScreen';
import { PreloadedDatasetProvider } from '@/data';
import {
  computeClubBreakdown,
  computeCompetitionBreakdown,
  computeGlobalStats,
  computeMarketBreakdown,
} from '@/domain';
import { I18nProvider, LOCALE_STORAGE_KEY, type Locale } from '@/i18n';
import { loadAndValidateDataDir } from '../scripts/validate';

const dataDir = resolve(import.meta.dirname, '..', 'data');
const { dataset } = loadAndValidateDataDir(dataDir);

function renderAt(path: string, initialLocale?: Locale) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <I18nProvider initialLocale={initialLocale}>
      <QueryClientProvider client={queryClient}>
        <PreloadedDatasetProvider dataset={dataset!}>
          <MemoryRouter initialEntries={[path]}>
            <AppRoutes />
          </MemoryRouter>
        </PreloadedDatasetProvider>
      </QueryClientProvider>
    </I18nProvider>,
  );
}

describe('App routes, shell, and public pages (Season 4)', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it.each([
    { path: '/', heading: 'Painel', expectedText: 'Banco do Grupo' },
    { path: '/players', heading: 'Jogadores', expectedText: 'José Magrinho' },
    { path: '/players/jose-magrinho', heading: 'José Magrinho', expectedText: 'Forma (Últimas 5)' },
    { path: '/clubs', heading: 'Clubes', expectedText: 'Sporting CP' },
    {
      path: '/clubs/sporting-cp',
      heading: 'Sporting CP',
      expectedText: 'Quem Apostou Neste Clube',
    },
    { path: '/tips', heading: 'Explorador de Tips', expectedText: 'A mostrar' },
    { path: '/multiples', heading: 'Múltiplas', expectedText: 'Com Boost' },
    { path: '/rounds', heading: 'Jornadas', expectedText: 'Jornada 1' },
    { path: '/rounds/1', heading: 'Jornada 1', expectedText: '19.49' },
    { path: '/rounds/19', heading: 'Jornada 19', expectedText: 'Jornada 19' },
    { path: '/stats', heading: 'Estatísticas Gerais', expectedText: 'Por Mercado' },
    { path: '/money', heading: 'Contas', expectedText: 'Banco Combinado' },
    { path: '/admin', heading: 'Admin', expectedText: 'Personal Access Token' },
    { path: '/admin/draw', heading: 'Admin', expectedText: 'Entrar' },
    { path: '/does-not-exist', heading: 'Página Não Encontrada' },
  ])('renders $path -> $heading (Portuguese default)', ({ path, heading, expectedText }) => {
    renderAt(path);
    expect(screen.getByRole('heading', { level: 1, name: heading })).toBeInTheDocument();
    if (expectedText) {
      expect(screen.getAllByText(expectedText, { exact: false }).length).toBeGreaterThan(0);
    }
  });

  it('renders all primary navigation links in the header in Portuguese by default', () => {
    renderAt('/');
    const nav = screen.getByRole('navigation', { name: 'Navegação principal' });
    const labels = [
      'Painel',
      'Jogadores',
      'Clubes',
      'Tips',
      'Múltiplas',
      'Jornadas',
      'Estatísticas',
      'Contas',
      'Admin',
    ];
    for (const label of labels) {
      expect(nav).toHaveTextContent(label);
    }
  });

  it('opens mobile navigation sheet and navigates on link click', () => {
    renderAt('/');
    const menuButton = screen.getByRole('button', { name: 'Abrir menu de navegação' });
    fireEvent.click(menuButton);

    const mobileNav = screen.getByRole('navigation', { name: 'Navegação móvel' });
    expect(mobileNav).toBeInTheDocument();

    const moneyLink = mobileNav.querySelector('a[href="/money"]');
    expect(moneyLink).not.toBeNull();
    fireEvent.click(moneyLink!);

    expect(screen.getByRole('heading', { level: 1, name: 'Contas' })).toBeInTheDocument();
  });

  it('uses HashRouter at root App with Portuguese default', () => {
    window.location.hash = '#/multiples';
    render(<App preloadedDataset={dataset!} />);
    expect(screen.getByRole('heading', { level: 1, name: 'Múltiplas' })).toBeInTheDocument();
  });

  it('switches UI between Portuguese and English while keeping dataset values unchanged', () => {
    renderAt('/stats');

    const ptBtn = screen.getByRole('button', { name: 'PT' });
    const enBtn = screen.getByRole('button', { name: 'EN' });

    // Default is Portuguese
    expect(ptBtn).toHaveAttribute('aria-pressed', 'true');
    expect(enBtn).toHaveAttribute('aria-pressed', 'false');
    expect(document.documentElement.lang).toBe('pt');
    expect(
      screen.getByRole('heading', { level: 1, name: 'Estatísticas Gerais' }),
    ).toBeInTheDocument();
    expect(screen.getAllByText('Resultado').length).toBeGreaterThan(0);

    // Switch to English
    fireEvent.click(enBtn);
    expect(enBtn).toHaveAttribute('aria-pressed', 'true');
    expect(ptBtn).toHaveAttribute('aria-pressed', 'false');
    expect(document.documentElement.lang).toBe('en');
    expect(window.localStorage.getItem(LOCALE_STORAGE_KEY)).toBe('en');
    expect(screen.getByRole('heading', { level: 1, name: 'Overall Stats' })).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 2, name: 'Multiples Lost by 1 Game' }),
    ).toBeInTheDocument();
    // Market data label remains unchanged
    expect(screen.getAllByText('Resultado').length).toBeGreaterThan(0);

    // Switch back to Portuguese
    fireEvent.click(ptBtn);
    expect(ptBtn).toHaveAttribute('aria-pressed', 'true');
    expect(document.documentElement.lang).toBe('pt');
    expect(window.localStorage.getItem(LOCALE_STORAGE_KEY)).toBe('pt');
    expect(
      screen.getByRole('heading', { level: 1, name: 'Estatísticas Gerais' }),
    ).toBeInTheDocument();
  });

  it('renders multiples lost by 1 game on Overall Stats and Player Detail pages', () => {
    const { unmount } = renderAt('/stats');
    expect(
      screen.getByRole('heading', { level: 2, name: 'Múltiplas Perdidas por 1 Jogo' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 3, name: 'Única Tip Perdida por Jogador' }),
    ).toBeInTheDocument();
    expect(screen.getAllByText('João Ovelheira').length).toBeGreaterThan(0);
    unmount();

    renderAt('/players/joao-ovelheira');
    expect(screen.getByText('Múltiplas Perdidas por 1')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 2, name: 'Múltiplas Perdidas por 1 Jogo' }),
    ).toBeInTheDocument();
  });

  it('renders player profile top stats grouped by category and vertical quick-travel nav', () => {
    const { unmount } = renderAt('/players/jose-magrinho');
    expect(screen.getByRole('heading', { level: 2, name: 'Resumo' })).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 2, name: 'Odds & Multiplicadores' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Abrangência' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Forma & Séries' })).toBeInTheDocument();
    expect(screen.getByText('Odd Média Ganha')).toBeInTheDocument();
    expect(screen.getByText('Maior Odd Ganha')).toBeInTheDocument();
    expect(screen.getByText('Multiplicador Verde')).toBeInTheDocument();
    expect(screen.getByText('Odd Média Perdida')).toBeInTheDocument();
    expect(screen.getByText('Menor Odd Perdida')).toBeInTheDocument();
    expect(screen.getByText('Multiplicador Vermelho')).toBeInTheDocument();
    expect(screen.getByText('Mercados Distintos')).toBeInTheDocument();
    expect(screen.getByText('Clubes Distintos')).toBeInTheDocument();
    expect(screen.getByText('Competições Distintas')).toBeInTheDocument();
    expect(screen.getByText('Golos nos Jogos')).toBeInTheDocument();

    const sectionNav = screen.getByRole('navigation', { name: 'Secções da página' });
    const clubsTarget = document.getElementById('clubs');
    expect(clubsTarget).not.toBeNull();
    const scrollSpy = vi.fn();
    clubsTarget!.scrollIntoView = scrollSpy;

    const clubsBtn = within(sectionNav).getByRole('button', { name: 'Por Clube' });
    fireEvent.click(clubsBtn);
    expect(scrollSpy).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' });
    expect(clubsBtn).toHaveAttribute('aria-current', 'location');
    unmount();

    renderAt('/players/jose-magrinho', 'en');
    expect(screen.getByRole('heading', { level: 2, name: 'Overview' })).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 2, name: 'Odds & Multipliers' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Coverage' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Form & Streaks' })).toBeInTheDocument();
    expect(screen.getByText('Avg Won Odds')).toBeInTheDocument();
    expect(screen.getByText('Biggest Odd Won')).toBeInTheDocument();
    expect(screen.getByText('Green Multiplier')).toBeInTheDocument();
    expect(screen.getByText('Avg Lost Odds')).toBeInTheDocument();
    expect(screen.getByText('Smallest Odd Lost')).toBeInTheDocument();
    expect(screen.getByText('Red Multiplier')).toBeInTheDocument();
    expect(screen.getByText('Markets Bet On')).toBeInTheDocument();
    expect(screen.getByText('Clubs Bet On')).toBeInTheDocument();
    expect(screen.getByText('Competitions Bet On')).toBeInTheDocument();
    expect(screen.getByText('Goals in Games')).toBeInTheDocument();
  });

  it('renders season coverage totals and section nav on Overall Stats', () => {
    const marketsCount = computeMarketBreakdown(dataset!, 's4').length;
    const clubsCount = computeClubBreakdown(dataset!, 's4').length;
    const competitionsCount = computeCompetitionBreakdown(dataset!, 's4').length;
    const globalGoals = computeGlobalStats(dataset!.seasons[0]!).totalGoals;

    renderAt('/stats');
    const coverageHeading = screen.getByRole('heading', {
      level: 2,
      name: 'Abrangência da Temporada',
    });
    const coverageSection = coverageHeading.closest('section')!;
    expect(within(coverageSection).getByText('Mercados Distintos')).toBeInTheDocument();
    expect(within(coverageSection).getByText('Clubes Distintos')).toBeInTheDocument();
    expect(within(coverageSection).getByText('Competições Distintas')).toBeInTheDocument();
    expect(within(coverageSection).getByText('Golos nos Jogos')).toBeInTheDocument();
    expect(within(coverageSection).getByText(String(marketsCount))).toBeInTheDocument();
    expect(within(coverageSection).getByText(String(clubsCount))).toBeInTheDocument();
    expect(within(coverageSection).getByText(String(competitionsCount))).toBeInTheDocument();
    expect(within(coverageSection).getByText(String(globalGoals))).toBeInTheDocument();

    const sectionNav = screen.getByRole('navigation', { name: 'Secções da página' });
    expect(within(sectionNav).getByRole('button', { name: 'Abrangência' })).toBeInTheDocument();
    expect(within(sectionNav).getByRole('button', { name: 'Por Mercado' })).toBeInTheDocument();
  });

  it('orders players alphabetically on TipEntryScreen and SettleScreen', () => {
    const s4 = dataset!.seasons[0]!;
    const expectedOrder = [...s4.season.players]
      .map((id) => dataset!.players.players.find((p) => p.id === id)?.name ?? id)
      .sort((a, b) => a.localeCompare(b, 'pt'));

    const stubClient = {} as GitHubApiClient;
    const stubSnapshot: RepoSnapshot = {
      headSha: 'abc1234',
      files: {},
      dataset: dataset!,
      errors: [],
      warnings: [],
    };

    const { unmount } = render(
      <I18nProvider>
        <TipEntryScreen
          client={stubClient}
          snapshot={stubSnapshot}
          dataset={dataset!}
          seasonDataset={s4}
          onCommitted={() => {}}
          onReload={() => {}}
          isReloading={false}
        />
      </I18nProvider>,
    );

    const multipleGroups = screen.getAllByRole('group', { name: /^Multiple for / });
    const tipEntryNames = multipleGroups.map((el) =>
      (el.getAttribute('aria-label') ?? '').replace(/^Multiple for /, ''),
    );
    expect(tipEntryNames).toEqual(expectedOrder);
    unmount();

    render(
      <I18nProvider>
        <SettleScreen
          client={stubClient}
          snapshot={stubSnapshot}
          dataset={dataset!}
          seasonDataset={s4}
          onCommitted={() => {}}
          onReload={() => {}}
          isReloading={false}
        />
      </I18nProvider>,
    );

    const settleRows = screen.getAllByText(/^\[(A|B)\]\s/);
    const settleNames = settleRows.map((el) => {
      const text = el.textContent ?? '';
      return text.replace(/^\[(A|B)\]\s/, '').split(' · ')[0]!;
    });
    expect(settleNames).toEqual(expectedOrder);
  });

  it('renders clickable match result links without SofaScore tooltip across Tips, Club, and Stats tables', () => {
    for (const path of ['/tips', '/clubs/sporting-cp', '/stats', '/rounds/1']) {
      const { unmount } = renderAt(path);
      const links = screen.getAllByRole('link', { name: /\d+-\d+|Jogo/ });
      const zerozeroLinks = links.filter((a) =>
        (a.getAttribute('href') ?? '').startsWith('https://www.zerozero.pt/'),
      );
      expect(zerozeroLinks.length).toBeGreaterThan(0);
      for (const a of zerozeroLinks) {
        expect(a.getAttribute('title')).toBe('Abrir link do jogo');
        expect(a.getAttribute('title')).not.toContain('SofaScore');
      }
      unmount();
    }
  });
});
