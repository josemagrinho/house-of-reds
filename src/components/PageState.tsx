import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useT } from '@/i18n';

export function PageHeader({
  title,
  subtitle,
  backTo,
  backLabel,
}: {
  title: string;
  subtitle?: string;
  backTo?: string;
  backLabel?: string;
}) {
  const t = useT();
  const resolvedBackLabel = backLabel ?? t.common.back;

  return (
    <div className="space-y-1">
      {backTo ? (
        <Link
          to={backTo}
          className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          {resolvedBackLabel}
        </Link>
      ) : null}
      <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>
      {subtitle ? <p className="text-sm text-muted-foreground">{subtitle}</p> : null}
    </div>
  );
}

export function LoadingState() {
  const t = useT();
  return (
    <div className="space-y-4 py-6" role="status" aria-live="polite">
      <div className="h-8 w-48 animate-pulse rounded-md bg-muted" />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-24 animate-pulse rounded-lg bg-muted" />
        ))}
      </div>
      <div className="h-64 animate-pulse rounded-lg bg-muted" />
      <span className="sr-only">{t.common.loading}</span>
    </div>
  );
}

export function ErrorState({ error }: { error: Error }) {
  const t = useT();
  return (
    <div className="rounded-lg border border-destructive/40 bg-destructive/5 p-6">
      <h2 className="text-base font-semibold text-destructive">{t.common.errorTitle}</h2>
      <p className="mt-1 text-sm text-muted-foreground">{error.message}</p>
    </div>
  );
}

export function NotFoundBlock({
  message,
  backTo,
  backLabel,
}: {
  message: string;
  backTo: string;
  backLabel?: string;
}) {
  const t = useT();
  const resolvedBackLabel = backLabel ?? t.common.back;

  return (
    <div className="space-y-3 rounded-lg border border-border bg-card p-6">
      <p className="text-sm text-muted-foreground">{message}</p>
      <Link
        to={backTo}
        className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        {resolvedBackLabel}
      </Link>
    </div>
  );
}
