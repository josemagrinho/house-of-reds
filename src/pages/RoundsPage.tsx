import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { createColumnHelper } from '@tanstack/react-table';
import { DataTable } from '@/components/DataTable';
import { ErrorState, LoadingState, PageHeader } from '@/components/PageState';
import { StatusBadge } from '@/components/StatusBadge';
import { useDataset } from '@/data';
import { computeRoundBreakdown, type RoundBreakdownRow } from '@/domain';
import { useT, type Translations } from '@/i18n';
import { fmtEur, fmtOdds, fmtPct } from '@/lib/format';

const helper = createColumnHelper<RoundBreakdownRow>();
function getColumns(t: Translations) {
  return [
    helper.accessor('roundNumber', {
      header: t.columns.round,
      cell: (info) => (
        <Link
          to={`/rounds/${info.getValue()}`}
          className="font-semibold text-foreground hover:text-primary hover:underline"
        >
          {t.common.roundPrefix} {info.getValue()}
        </Link>
      ),
    }),
    helper.accessor('tips', { header: t.columns.tips }),
    helper.accessor('won', {
      header: t.columns.won,
      cell: (info) => (
        <span className="font-semibold text-emerald-600 dark:text-emerald-400">
          {info.getValue()}
        </span>
      ),
    }),
    helper.accessor('lost', {
      header: t.columns.lost,
      cell: (info) => (
        <span className="font-semibold text-red-600 dark:text-red-400">{info.getValue()}</span>
      ),
    }),
    helper.accessor('winRate', {
      header: t.columns.winRate,
      cell: (info) => fmtPct(info.getValue()),
    }),
    helper.accessor('minOdds', {
      header: t.columns.minOdds,
      cell: (info) => fmtOdds(info.getValue()),
    }),
    helper.accessor('avgOdds', {
      header: t.columns.avgOdds,
      cell: (info) => fmtOdds(info.getValue()),
    }),
    helper.accessor('maxOdds', {
      header: t.columns.maxOdds,
      cell: (info) => fmtOdds(info.getValue()),
    }),
    helper.accessor('uniqueCompetitions', { header: t.columns.uniqueCompetitions }),
    helper.accessor('fines', {
      header: t.columns.fines,
      cell: (info) => fmtEur(info.getValue()),
    }),
    helper.display({
      id: 'multiples',
      header: t.columns.multiples,
      cell: ({ row }) => (
        <div className="flex items-center gap-1.5">
          <span className="text-xs text-muted-foreground">A:</span>
          <StatusBadge status={row.original.multiples.A.status} />
          <span className="text-xs text-muted-foreground">B:</span>
          <StatusBadge status={row.original.multiples.B.status} />
        </div>
      ),
    }),
  ];
}

export function RoundsPage() {
  const t = useT();
  const { dataset, seasonId, isLoading, error } = useDataset();
  const columns = useMemo(() => getColumns(t), [t]);

  if (isLoading) return <LoadingState />;
  if (error) return <ErrorState error={error} />;
  if (!dataset) return null;

  const rounds = [...computeRoundBreakdown(dataset, seasonId)].reverse();

  return (
    <div className="space-y-6">
      <PageHeader title={t.pages.rounds.title} subtitle={t.pages.rounds.subtitle} />
      <DataTable data={rounds} columns={columns} />
    </div>
  );
}
