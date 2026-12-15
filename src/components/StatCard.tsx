import { cn } from '@/lib/utils';

export type StatCardTone = 'default' | 'positive' | 'negative' | 'brand';

export interface StatCardProps {
  label: string;
  value: string;
  subtext?: string;
  tone?: StatCardTone;
  className?: string;
}

const VALUE_TONE_CLASS: Record<StatCardTone, string> = {
  default: 'text-foreground',
  positive: 'text-emerald-600 dark:text-emerald-400',
  negative: 'text-red-600 dark:text-red-400',
  brand: 'text-primary',
};

export function StatCard({ label, value, subtext, tone = 'default', className }: StatCardProps) {
  return (
    <div className={cn('rounded-lg border border-border bg-card p-4 shadow-xs', className)}>
      <div className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
        {label}
      </div>
      <div className={cn('mt-1 text-2xl font-bold tabular-nums', VALUE_TONE_CLASS[tone])}>
        {value}
      </div>
      {subtext ? (
        <div className="mt-1 text-xs text-muted-foreground tabular-nums">{subtext}</div>
      ) : null}
    </div>
  );
}
