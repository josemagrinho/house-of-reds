import type { ReactNode } from 'react';

interface PagePlaceholderProps {
  title: string;
  description: string;
  meta?: string;
  children?: ReactNode;
}

/**
 * Shared placeholder layout for scaffolded routes until milestone UIs are built.
 */
export function PagePlaceholder({ title, description, meta, children }: PagePlaceholderProps) {
  return (
    <section className="space-y-4">
      <div className="space-y-1">
        <div className="flex flex-wrap items-baseline gap-2">
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          {meta ? (
            <span className="rounded-md bg-muted px-2 py-0.5 font-mono text-xs text-muted-foreground">
              {meta}
            </span>
          ) : null}
        </div>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
      {children}
    </section>
  );
}
