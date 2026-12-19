import { resolve } from 'node:path';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { App, AppRoutes } from '@/App';
import { PreloadedDatasetProvider } from '@/data';
import { loadAndValidateDataDir } from '../scripts/validate';

const dataDir = resolve(import.meta.dirname, '..', 'data');
const { dataset } = loadAndValidateDataDir(dataDir);

function renderAt(path: string) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <PreloadedDatasetProvider dataset={dataset!}>
        <MemoryRouter initialEntries={[path]}>
          <AppRoutes />
        </MemoryRouter>
      </PreloadedDatasetProvider>
    </QueryClientProvider>,
  );
}

describe('App routes, shell, and public pages (Season 4)', () => {
  it.each([
    { path: '/', heading: 'Dashboard', expectedText: 'Group Bank' },
    { path: '/players', heading: 'Players', expectedText: 'José Magrinho' },
    { path: '/players/jose-magrinho', heading: 'José Magrinho', expectedText: 'Form (Last 5)' },
    { path: '/clubs', heading: 'Clubs', expectedText: 'Sporting CP' },
    { path: '/clubs/sporting-cp', heading: 'Sporting CP', expectedText: 'Who Tipped This Club' },
    { path: '/tips', heading: 'Tips Explorer', expectedText: 'Showing' },
    { path: '/multiples', heading: 'Multiples', expectedText: 'Boosted' },
    { path: '/rounds', heading: 'Rounds', expectedText: 'Round 1' },
    { path: '/rounds/1', heading: 'Round 1', expectedText: '19.49' },
    { path: '/rounds/19', heading: 'Round 19', expectedText: 'Round 19' },
    { path: '/stats', heading: 'Overall Stats', expectedText: 'By Market' },
    { path: '/money', heading: 'Money', expectedText: 'Combined Bank' },
    { path: '/admin', heading: 'Admin', expectedText: 'Personal Access Token' },
    { path: '/admin/draw', heading: 'Admin', expectedText: 'Sign in' },
    { path: '/does-not-exist', heading: 'Page Not Found' },
  ])('renders $path -> $heading', ({ path, heading, expectedText }) => {
    renderAt(path);
    expect(screen.getByRole('heading', { level: 1, name: heading })).toBeInTheDocument();
    if (expectedText) {
      expect(screen.getAllByText(expectedText, { exact: false }).length).toBeGreaterThan(0);
    }
  });

  it('renders all primary navigation links in the header', () => {
    renderAt('/');
    const nav = screen.getByRole('navigation', { name: 'Primary navigation' });
    const labels = [
      'Dashboard',
      'Players',
      'Clubs',
      'Tips',
      'Multiples',
      'Rounds',
      'Stats',
      'Money',
      'Admin',
    ];
    for (const label of labels) {
      expect(nav).toHaveTextContent(label);
    }
  });

  it('opens mobile navigation sheet and navigates on link click', () => {
    renderAt('/');
    const menuButton = screen.getByRole('button', { name: 'Open navigation menu' });
    fireEvent.click(menuButton);

    const mobileNav = screen.getByRole('navigation', { name: 'Mobile navigation' });
    expect(mobileNav).toBeInTheDocument();

    const moneyLink = mobileNav.querySelector('a[href="/money"]');
    expect(moneyLink).not.toBeNull();
    fireEvent.click(moneyLink!);

    expect(screen.getByRole('heading', { level: 1, name: 'Money' })).toBeInTheDocument();
  });

  it('uses HashRouter at root App', () => {
    window.location.hash = '#/multiples';
    render(<App preloadedDataset={dataset!} />);
    expect(screen.getByRole('heading', { level: 1, name: 'Multiples' })).toBeInTheDocument();
  });

  it('renders multiples lost by 1 game on Overall Stats and Player Detail pages', () => {
    const { unmount } = renderAt('/stats');
    expect(
      screen.getByRole('heading', { level: 2, name: 'Multiples Lost by 1 Game' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 3, name: 'Sole Losing Tip by Player' }),
    ).toBeInTheDocument();
    expect(screen.getAllByText('João Ovelheira').length).toBeGreaterThan(0);
    unmount();

    renderAt('/players/joao-ovelheira');
    expect(screen.getByText('Multiples Lost by 1')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 2, name: 'Multiples Lost by 1 Game' }),
    ).toBeInTheDocument();
  });
});
