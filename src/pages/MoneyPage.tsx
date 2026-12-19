import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { createColumnHelper } from '@tanstack/react-table';
import { DataTable } from '@/components/DataTable';
import { ErrorState, LoadingState, PageHeader } from '@/components/PageState';
import { StatCard } from '@/components/StatCard';
import { useDataset } from '@/data';
import { calcMoneySummary, indexMasterData, type PlayerMoney } from '@/domain';
import { useT, type Translations } from '@/i18n';
import { fmtEur } from '@/lib/format';

interface MoneyLedgerRow extends PlayerMoney {
  playerName: string;
  playerSlug: string;
}

const helper = createColumnHelper<MoneyLedgerRow>();
function getColumns(t: Translations) {
  return [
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
}

export function MoneyPage() {
  const t = useT();
  const { dataset, season, isLoading, error } = useDataset();
  const columns = useMemo(() => getColumns(t), [t]);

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
          subtext={`${t.common.ofWord} ${fmtEur(summary.totalLossFinesOwed)} ${t.pages.money.totalLossFinesSuffix}`}
          tone="brand"
        />
        <StatCard
          label={t.kpi.paidLateFines}
          value={fmtEur(summary.paidLateFines)}
          subtext={`${summary.paidLateFinesCount}/${summary.totalLateFinesCount} ${t.common.paidWord} (${fmtEur(summary.totalLateFinesOwed)} ${t.common.totalWord})`}
        />
        <StatCard
          label={t.kpi.combinedBank}
          value={fmtEur(summary.combinedBank)}
          subtext={t.pages.money.combinedBankSubtext}
          tone="positive"
        />
        <StatCard
          label={t.kpi.pendingDebt}
          value={fmtEur(summary.totalPendingDebt)}
          subtext={`${t.pages.money.feesPrefix} ${fmtEur(summary.totalUnpaidFees)} + ${t.pages.money.finesPrefix} ${fmtEur(summary.totalUnpaidLossFines)}`}
          tone={summary.totalPendingDebt > 0 ? 'negative' : 'positive'}
        />
        <StatCard
          label={t.kpi.unpaidLateFines}
          value={fmtEur(summary.unpaidLateFines)}
          subtext={`${summary.unpaidLateFinesCount} ${t.pages.money.unpaidLateFinesSuffix}`}
          tone={summary.unpaidLateFines > 0 ? 'negative' : 'positive'}
        />
        <StatCard
          label={t.kpi.combinedOwed}
          value={fmtEur(summary.totalCombinedOwed)}
          subtext={t.pages.money.combinedOwedSubtext}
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
                        {t.common.roundShort}
                        {item.roundNumber} · {t.paymentKinds[item.kind]}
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
