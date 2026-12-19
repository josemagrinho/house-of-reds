import { ExternalLink, Zap } from 'lucide-react';
import { useT } from '@/i18n';
import { cn } from '@/lib/utils';

type BadgeStatus =
  'won' | 'lost' | 'push' | 'no_bet' | 'pending' | 'void' | 'draft' | 'open' | 'closed' | 'settled';

const STATUS_STYLES: Record<BadgeStatus, string> = {
  won: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
  lost: 'bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/30',
  push: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
  no_bet: 'bg-muted text-muted-foreground border-border',
  pending: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30',
  void: 'bg-muted text-muted-foreground border-border',
  draft: 'bg-muted text-muted-foreground border-border',
  open: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30',
  closed: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
  settled: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
};

export function StatusBadge({ status, className }: { status: BadgeStatus; className?: string }) {
  const t = useT();
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium whitespace-nowrap',
        STATUS_STYLES[status],
        className,
      )}
    >
      {t.status[status]}
    </span>
  );
}

export function BoostBadge({ rawOdds, reason }: { rawOdds: number; reason: string | null }) {
  const t = useT();
  const title = `${t.common.rawOdds}: ${rawOdds.toFixed(2)}${reason ? ` — ${reason}` : ''}`;
  return (
    <span
      title={title}
      className="inline-flex items-center gap-1 rounded-full border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 text-xs font-semibold text-amber-700 dark:text-amber-300"
    >
      <Zap className="h-3 w-3" aria-hidden="true" />
      {t.common.boosted}
    </span>
  );
}

export function MatchResultCell({
  matchResult,
  matchUrl,
}: {
  matchResult?: string | null;
  matchUrl?: string | null;
}) {
  const t = useT();

  if (matchResult && matchUrl) {
    return (
      <a
        href={matchUrl}
        target="_blank"
        rel="noreferrer"
        title={t.common.openMatchLink}
        className="inline-flex items-center gap-1 rounded border border-border bg-background px-1.5 py-0.5 text-xs font-semibold text-foreground tabular-nums transition-colors hover:border-primary/50 hover:text-primary"
      >
        <span>{matchResult}</span>
        <ExternalLink className="h-3 w-3 text-muted-foreground" aria-hidden="true" />
      </a>
    );
  }

  if (matchUrl) {
    return (
      <a
        href={matchUrl}
        target="_blank"
        rel="noreferrer"
        title={t.common.openMatchLink}
        className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
      >
        <span>{t.common.matchLinkLabel}</span>
        <ExternalLink className="h-3 w-3" aria-hidden="true" />
      </a>
    );
  }

  if (matchResult) {
    return (
      <span className="inline-flex items-center rounded border border-border bg-background px-1.5 py-0.5 text-xs font-semibold text-foreground tabular-nums">
        {matchResult}
      </span>
    );
  }

  return <span className="text-muted-foreground">—</span>;
}
