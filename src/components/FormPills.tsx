import { useT } from '@/i18n';

const PILL_STYLES = {
  won: 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border-emerald-500/40',
  lost: 'bg-red-500/20 text-red-700 dark:text-red-300 border-red-500/40',
  push: 'bg-amber-500/20 text-amber-700 dark:text-amber-300 border-amber-500/40',
} as const;

export function FormPills({ form }: { form: Array<'won' | 'lost' | 'push'> }) {
  const t = useT();

  if (form.length === 0) {
    return <span className="text-xs text-muted-foreground">—</span>;
  }

  const pillLetter = {
    won: t.common.winShort,
    lost: t.common.lossShort,
    push: t.common.pushShort,
  } as const;

  return (
    <div className="inline-flex items-center gap-1" aria-label={t.common.last5FormLabel}>
      {form.map((status, idx) => (
        <span
          key={idx}
          className={`inline-flex h-5 w-5 items-center justify-center rounded border text-[10px] font-bold ${PILL_STYLES[status]}`}
        >
          {pillLetter[status]}
        </span>
      ))}
    </div>
  );
}

export function StreakBadge({
  streak,
}: {
  streak: { type: 'won' | 'lost' | null; length: number };
}) {
  const t = useT();

  if (!streak.type || streak.length === 0) {
    return <span className="text-xs text-muted-foreground">—</span>;
  }
  const isWin = streak.type === 'won';
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-semibold tabular-nums ${
        isWin
          ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
          : 'border-red-500/30 bg-red-500/15 text-red-700 dark:text-red-300'
      }`}
    >
      {streak.length}
      {isWin ? t.common.winShort : t.common.lossShort}
    </span>
  );
}
