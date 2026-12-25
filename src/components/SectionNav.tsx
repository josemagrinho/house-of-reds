import { useCallback, useEffect, useState } from 'react';
import { cn } from '@/lib/utils';

export interface SectionNavItem {
  id: string;
  label: string;
}

export interface SectionNavProps {
  items: readonly SectionNavItem[];
  ariaLabel: string;
  mobileAriaLabel?: string;
}

const ACTIVE_OFFSET_PX = 140;

/**
 * Vertical dotted quick-travel rail on tablet/desktop viewports, paired with a
 * compact horizontal quick-jump strip on mobile. Uses button scrollIntoView
 * instead of anchor hashes so it stays compatible with HashRouter.
 */
export function SectionNav({ items, ariaLabel, mobileAriaLabel }: SectionNavProps) {
  const [activeId, setActiveId] = useState<string>(() => items[0]?.id ?? '');

  const resolvedActiveId = items.some((item) => item.id === activeId)
    ? activeId
    : (items[0]?.id ?? '');

  const updateActiveSection = useCallback(() => {
    if (items.length === 0) return;

    if (window.scrollY < 40) {
      setActiveId(items[0]!.id);
      return;
    }

    const doc = document.documentElement;
    if (
      doc.scrollHeight > window.innerHeight &&
      window.innerHeight + window.scrollY >= doc.scrollHeight - 24
    ) {
      setActiveId(items[items.length - 1]!.id);
      return;
    }

    let current = items[0]!.id;
    for (const item of items) {
      const el = document.getElementById(item.id);
      if (!el) continue;
      if (el.getBoundingClientRect().top <= ACTIVE_OFFSET_PX) {
        current = item.id;
      }
    }
    setActiveId(current);
  }, [items]);

  useEffect(() => {
    let rafId: number | null = null;
    const onScroll = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        updateActiveSection();
      });
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [updateActiveSection]);

  const scrollToSection = useCallback((id: string) => {
    setActiveId(id);
    const el = document.getElementById(id);
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  if (items.length === 0) return null;

  return (
    <>
      {/* Mobile compact quick-jump pills */}
      <nav
        aria-label={mobileAriaLabel ?? `${ariaLabel} (mobile)`}
        className="sticky top-14 z-20 -mx-4 flex items-center gap-1.5 overflow-x-auto border-b border-border/60 bg-background/90 px-4 py-2 backdrop-blur md:hidden"
      >
        {items.map((item) => {
          const isActive = item.id === resolvedActiveId;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => scrollToSection(item.id)}
              aria-current={isActive ? 'location' : undefined}
              className={cn(
                'inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs whitespace-nowrap transition-colors',
                isActive
                  ? 'border-primary/40 bg-primary/10 font-semibold text-primary'
                  : 'border-border bg-card text-muted-foreground hover:text-foreground',
              )}
            >
              <span
                aria-hidden="true"
                className={cn(
                  'size-1.5 rounded-full',
                  isActive ? 'bg-primary' : 'bg-muted-foreground/50',
                )}
              />
              {item.label}
            </button>
          );
        })}
      </nav>

      {/* Desktop / tablet fixed vertical dotted rail */}
      <nav
        aria-label={ariaLabel}
        className="group fixed top-1/2 right-2.5 z-30 hidden -translate-y-1/2 flex-col items-end md:flex xl:right-5"
      >
        <div className="relative flex flex-col items-end">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-3 right-[11px] bottom-3 border-r-2 border-dotted border-muted-foreground/35"
          />
          {items.map((item) => {
            const isActive = item.id === resolvedActiveId;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => scrollToSection(item.id)}
                aria-current={isActive ? 'location' : undefined}
                title={item.label}
                className="relative flex items-center gap-2.5 py-1.5 pr-1 pl-2 focus:outline-none"
              >
                <span
                  className={cn(
                    'pointer-events-none translate-x-1 rounded-md border bg-background/95 px-2.5 py-1 text-xs whitespace-nowrap opacity-0 shadow-xs backdrop-blur transition-all duration-150 group-focus-within:pointer-events-auto group-focus-within:translate-x-0 group-focus-within:opacity-100 group-hover:pointer-events-auto group-hover:translate-x-0 group-hover:opacity-100',
                    isActive
                      ? 'border-primary/40 font-semibold text-primary'
                      : 'border-border font-medium text-muted-foreground hover:text-foreground',
                  )}
                >
                  {item.label}
                </span>
                <span className="flex size-4 shrink-0 items-center justify-center">
                  <span
                    aria-hidden="true"
                    className={cn(
                      'rounded-full transition-all duration-150',
                      isActive
                        ? 'size-2.5 bg-primary ring-4 ring-primary/20'
                        : 'size-2 border border-muted-foreground/60 bg-background hover:scale-125 hover:border-foreground hover:bg-foreground',
                    )}
                  />
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
