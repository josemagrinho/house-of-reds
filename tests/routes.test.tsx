import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { App, AppRoutes } from '@/App';

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes />
    </MemoryRouter>,
  );
}

describe('App routes and shell', () => {
  it.each([
    { path: '/', heading: 'Dashboard' },
    { path: '/players', heading: 'Players' },
    { path: '/players/jose-magrinho', heading: 'Player', meta: 'jose-magrinho' },
    { path: '/clubs', heading: 'Clubs' },
    { path: '/clubs/sporting-cp', heading: 'Club', meta: 'sporting-cp' },
    { path: '/tips', heading: 'Tips Explorer' },
    { path: '/multiples', heading: 'Multiples' },
    { path: '/rounds', heading: 'Rounds' },
    { path: '/rounds/19', heading: 'Round', meta: '19' },
    { path: '/stats', heading: 'Overall Stats' },
    { path: '/money', heading: 'Money' },
    { path: '/admin', heading: 'Admin' },
    { path: '/admin/draw', heading: 'Admin', meta: '/draw' },
    { path: '/does-not-exist', heading: 'Page Not Found' },
  ])('renders $path -> $heading', ({ path, heading, meta }) => {
    renderAt(path);
    expect(screen.getByRole('heading', { level: 1, name: heading })).toBeInTheDocument();
    if (meta) {
      expect(screen.getByText(meta)).toBeInTheDocument();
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
    render(<App />);
    expect(screen.getByRole('heading', { level: 1, name: 'Multiples' })).toBeInTheDocument();
  });
});
