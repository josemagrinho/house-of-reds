import { Link } from 'react-router-dom';
import { createColumnHelper } from '@tanstack/react-table';
import { DataTable } from '@/components/DataTable';
import { ErrorState, LoadingState, PageHeader } from '@/components/PageState';
import { StatCard } from '@/components/StatCard';
import { useDataset } from '@/data';
import { calcMoneySummary, indexMasterData, type PlayerMoney } from '@/domain';
import { t } from '@/i18n';
import { fmtEur } from '@/lib/format';

interface MoneyLedgerRow extends PlayerMoney {
  playerName: string;
  playerSlug: string;
}

const helper = createColumnHelper<MoneyLedgerRow>();
const columns = [
  helper.accessor('playerName', {
    header: t.columns.player,
    cell: (info) => (
      <Link
        to={`/players/${info.row.original.playerSlug}`}
        className="font-medium hover:text-primary hover:underline"
      >
        {info.getValue()}
      </Link>
    ),
  }),
  helper.accessor('feesOwed', {
    header: t.columns.feesOwed,
    cell: (info) => fmtEur(info.getValue()),
  }),
  helper.accessor('feesPaid', {
    header: t.columns.feesPaid,
    cell: (info) => fmtEur(info.getValue()),
  }),
  helper.accessor('lossFinesOwed', {
    header: t.columns.lossFinesOwed,
    cell: (info) => fmtEur(info.getValue()),
  }),
  helper.accessor('lossFinesPaid', {
    header: t.columns.finesPaid,
    cell: (info) => fmtEur(info.getValue()),
  }),
  helper.accessor('pendingDebt', {
    header: t.columns.pendingDebt,
    cell: (info) => (
      <span
        className={
          info.getValue() > 0
            ? 'font-medium text-amber-600 dark:text-amber-400'
            : 'text-muted-foreground'
        }
      >
        {fmtEur(info.getValue())}
      </span>
    ),
  }),
  helper.accessor('lateFinesOwed', {
    header: t.columns.lateFines,
    cell: (info) =>
      info.row.original.lateFinesCount > 0
        ? `${fmtEur(info.getValue())} (${info.row.original.lateFinesCount}×)`
        : '—',
  }),
  helper.accessor('unpaidLateFines', {
    header: t.columns.unpaidLateFines,
    cell: (info) => (
      <span
        className={
          info.getValue() > 0
            ? 'font-medium text-amber-600 dark:text-amber-400'
            : 'text-muted-foreground'
        }
      >
        {fmtEur(info.getValue())}
      </span>
    ),
  }),
  helper.accessor('combinedTotalOwed', {
    header: t.columns.combinedOwed,
    cell: (info) => (
      <span
        className={
          info.getValue() > 0
            ? 'font-semibold text-red-600 dark:text-red-400'
            : 'text-muted-foreground'
        }
      >
        {fmtEur(info.getValue())}
      </span>
    ),
  }),
];

const KIND_LABELS = {
  fee: 'Fee',
  fine: 'Loss fine',
  late_fine: 'Late fine',
} as const;

export function MoneyPage() {
  const { dataset, season, isLoading, error } = useDataset();

  if (isLoading) return <LoadingState />;
  if (error) return <ErrorState error={error} />;
  if (!dataset || !season) return null;

  const master = indexMasterData(dataset);
  const summary = calcMoneySummary(season);

  const ledgerRows: MoneyLedgerRow[] = summary.players
    .map((pm) => {
      const player = master.playersById.get(pm.playerId);
      return {
        ...pm,
        playerName: player?.name ?? pm.playerId,
        playerSlug: player?.slug ?? pm.playerId,
      };
    })
    .sort(
      (a, b) =>
        b.combinedTotalOwed - a.combinedTotalOwed || a.playerName.localeCompare(b.playerName, 'pt'),
    );

  const debtors = ledgerRows.filter((r) => r.combinedTotalOwed > 0);

  return (
    <div className="space-y-8">
      <PageHeader title={t.pages.money.title} subtitle={t.pages.money.subtitle} />

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <StatCard
          label={t.kpi.groupBank}
          value={fmtEur(summary.groupBank)}
          subtext={`of ${fmtEur(summary.totalLossFinesOwed)} total loss fines`}
          tone="brand"
        />
        <StatCard
          label={t.kpi.paidLateFines}
          value={fmtEur(summary.paidLateFines)}
          subtext={`${summary.paidLateFinesCount}/${summary.totalLateFinesCount} paid (${fmtEur(summary.totalLateFinesOwed)} total)`}
        />
        <StatCard
          label={t.kpi.combinedBank}
          value={fmtEur(summary.combinedBank)}
          subtext="Group bank + paid late fines"
          tone="positive"
        />
        <StatCard
          label={t.kpi.pendingDebt}
          value={fmtEur(summary.totalPendingDebt)}
          subtext={`Fees ${fmtEur(summary.totalUnpaidFees)} + Fines ${fmtEur(summary.totalUnpaidLossFines)}`}
          tone={summary.totalPendingDebt > 0 ? 'negative' : 'positive'}
        />
        <StatCard
          label={t.kpi.unpaidLateFines}
          value={fmtEur(summary.unpaidLateFines)}
          subtext={`${summary.unpaidLateFinesCount} unpaid late fine(s)`}
          tone={summary.unpaidLateFines > 0 ? 'negative' : 'positive'}
        />
        <StatCard
          label={t.kpi.combinedOwed}
          value={fmtEur(summary.totalCombinedOwed)}
          subtext="Pending debt + unpaid late fines"
          tone={summary.totalCombinedOwed > 0 ? 'negative' : 'positive'}
        />
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold tracking-tight">{t.pages.money.breakdownTitle}</h2>
        <DataTable data={ledgerRows} columns={columns} />
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold tracking-tight">{t.pages.money.unpaidDetailsTitle}</h2>
        {debtors.length === 0 ? (
          <p className="rounded-lg border border-border bg-card p-6 text-sm text-muted-foreground">
            {t.pages.money.allSettled}
          </p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {debtors.map((d) => (
              <div
                key={d.playerId}
                className="rounded-lg border border-border bg-card p-4 shadow-xs"
              >
                <div className="flex items-center justify-between gap-2 border-b border-border pb-2">
                  <Link
                    to={`/players/${d.playerSlug}`}
                    className="font-semibold hover:text-primary hover:underline"
                  >
                    {d.playerName}
                  </Link>
                  <span className="font-bold text-red-600 tabular-nums dark:text-red-400">
                    {fmtEur(d.combinedTotalOwed)}
                  </span>
                </div>
                <ul className="mt-2 space-y-1 text-xs">
                  {d.unpaidItems.map((item, idx) => (
                    <li
                      key={`${item.roundNumber}-${item.kind}-${idx}`}
                      className="flex items-center justify-between text-muted-foreground"
                    >
                      <span>
                        R{item.roundNumber} · {KIND_LABELS[item.kind]}
                      </span>
                      <span className="font-medium text-foreground tabular-nums">
                        {fmtEur(item.amount)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
