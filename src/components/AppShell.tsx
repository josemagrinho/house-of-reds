import { useState } from 'react';
import { Menu } from 'lucide-react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { en } from '@/i18n';
import { cn } from '@/lib/utils';

interface NavItem {
  to: string;
  label: string;
  end?: boolean;
}

const NAV_ITEMS: readonly NavItem[] = [
  { to: '/', label: en.nav.dashboard, end: true },
  { to: '/players', label: en.nav.players },
  { to: '/clubs', label: en.nav.clubs },
  { to: '/tips', label: en.nav.tips },
  { to: '/multiples', label: en.nav.multiples },
  { to: '/rounds', label: en.nav.rounds },
  { to: '/stats', label: en.nav.stats },
  { to: '/money', label: en.nav.money },
  { to: '/admin', label: en.nav.admin },
];

function navLinkClasses(isActive: boolean, mobile = false): string {
  return cn(
    'rounded-md text-sm font-medium transition-colors',
    mobile ? 'block px-3 py-2' : 'px-2.5 py-1.5',
    isActive
      ? 'bg-red-600/10 text-red-700 dark:bg-red-500/15 dark:text-red-400'
      : 'text-muted-foreground hover:bg-muted hover:text-foreground',
  );
}

/**
 * Top-level responsive layout with desktop navigation bar and mobile drawer.
 */
export function AppShell() {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-background focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:shadow"
      >
        {en.app.skipToContent}
      </a>

      <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur supports-backdrop-filter:bg-background/80">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2 font-semibold tracking-tight">
            <span
              aria-hidden="true"
              className="inline-block size-3 rounded-full bg-red-600 ring-2 ring-red-600/20"
            />
            <span>{en.app.title}</span>
          </Link>

          <nav aria-label="Primary navigation" className="hidden items-center gap-1 md:flex">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) => navLinkClasses(isActive)}
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger asChild>
              <Button
                variant="outline"
                size="icon"
                className="md:hidden"
                aria-label={en.app.openMenu}
              >
                <Menu className="size-4" />
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-64">
              <SheetHeader>
                <SheetTitle>{en.app.menuTitle}</SheetTitle>
                <SheetDescription>{en.app.menuDescription}</SheetDescription>
              </SheetHeader>
              <nav aria-label="Mobile navigation" className="flex flex-col gap-1 px-4 pb-6">
                {NAV_ITEMS.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) => navLinkClasses(isActive, true)}
                  >
                    {item.label}
                  </NavLink>
                ))}
              </nav>
            </SheetContent>
          </Sheet>
        </div>
      </header>

      <main id="main-content" className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6">
        <Outlet />
      </main>
    </div>
  );
}
