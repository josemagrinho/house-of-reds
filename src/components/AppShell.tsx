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
import { useI18n, type Locale } from '@/i18n';
import { cn } from '@/lib/utils';

interface NavItem {
  to: string;
  label: string;
  end?: boolean;
}

function navLinkClasses(isActive: boolean, mobile = false): string {
  return cn(
    'rounded-md text-sm font-medium transition-colors',
    mobile ? 'block px-3 py-2' : 'px-2.5 py-1.5',
    isActive
      ? 'bg-red-600/10 text-red-700 dark:bg-red-500/15 dark:text-red-400'
      : 'text-muted-foreground hover:bg-muted hover:text-foreground',
  );
}

const LOCALES: readonly { code: Locale; label: string }[] = [
  { code: 'pt', label: 'PT' },
  { code: 'en', label: 'EN' },
];

/**
 * Top-level responsive layout with desktop navigation bar, language switcher, and mobile drawer.
 */
export function AppShell() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { locale, setLocale, t } = useI18n();

  const navItems: readonly NavItem[] = [
    { to: '/', label: t.nav.dashboard, end: true },
    { to: '/players', label: t.nav.players },
    { to: '/clubs', label: t.nav.clubs },
    { to: '/tips', label: t.nav.tips },
    { to: '/multiples', label: t.nav.multiples },
    { to: '/rounds', label: t.nav.rounds },
    { to: '/stats', label: t.nav.stats },
    { to: '/money', label: t.nav.money },
    { to: '/admin', label: t.nav.admin },
  ];

  return (
    <div className="min-h-screen bg-background text-foreground">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-background focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:shadow"
      >
        {t.app.skipToContent}
      </a>

      <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur supports-backdrop-filter:bg-background/80">
        <div className="mx-auto flex h-14 max-w-[1600px] items-center justify-between gap-4 px-4 sm:px-6 md:px-10 xl:px-12">
          <Link to="/" className="flex items-center gap-2 font-semibold tracking-tight">
            <span
              aria-hidden="true"
              className="inline-block size-3 rounded-full bg-red-600 ring-2 ring-red-600/20"
            />
            <span>{t.app.title}</span>
          </Link>

          <nav aria-label={t.app.primaryNavLabel} className="hidden items-center gap-1 md:flex">
            {navItems.map((item) => (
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

          <div className="flex items-center gap-2">
            <div
              role="group"
              aria-label={t.app.languageLabel}
              className="inline-flex items-center rounded-md border border-border bg-muted/40 p-0.5 text-xs font-semibold"
            >
              {LOCALES.map(({ code, label }) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setLocale(code)}
                  aria-pressed={locale === code}
                  className={cn(
                    'rounded-xs px-2 py-1 transition-colors',
                    locale === code
                      ? 'bg-background text-foreground shadow-xs'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {label}
                </button>
              ))}
            </div>

            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
              <SheetTrigger asChild>
                <Button
                  variant="outline"
                  size="icon"
                  className="md:hidden"
                  aria-label={t.app.openMenu}
                >
                  <Menu className="size-4" />
                </Button>
              </SheetTrigger>
              <SheetContent side="right" className="w-64">
                <SheetHeader>
                  <SheetTitle>{t.app.menuTitle}</SheetTitle>
                  <SheetDescription>{t.app.menuDescription}</SheetDescription>
                </SheetHeader>
                <nav aria-label={t.app.mobileNavLabel} className="flex flex-col gap-1 px-4 pb-6">
                  {navItems.map((item) => (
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
        </div>
      </header>

      <main
        id="main-content"
        className="mx-auto w-full max-w-[1600px] px-4 py-6 sm:px-6 md:px-10 xl:px-12"
      >
        <Outlet />
      </main>
    </div>
  );
}
