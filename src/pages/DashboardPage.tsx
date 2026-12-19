import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { getLeaderboardColumns } from '@/components/BreakdownColumns';
import { DataTable } from '@/components/DataTable';
import { MultipleCard } from '@/components/MultipleCard';
import { ErrorState, LoadingState, PageHeader } from '@/components/PageState';
import { StatCard } from '@/components/StatCard';
import { useDataset } from '@/data';
import {
  computeGlobalStats,
  computeLeaderboard,
  computeRoundBreakdown,
  indexMasterData,
} from '@/domain';
import { useT } from '@/i18n';
import { fmtEur, fmtPct, fmtSignedEur } from '@/lib/format';

export function DashboardPage() {
  const t = useT();
  const { dataset, season, seasonId, isLoading, error } = useDataset();
  const leaderboardColumns = useMemo(() => getLeaderboardColumns(t), [t]);

  if (isLoading) return <LoadingState />;
  if (error) return <ErrorState error={error} />;
  if (!dataset || !season) return null;

  const global = computeGlobalStats(season);
  const leaderboard = computeLeaderboard(dataset, seasonId);
  const rounds = computeRoundBreakdown(dataset, seasonId);
  const latestRound = rounds[rounds.length - 1];
  const master = indexMasterData(dataset);

  return (
    <div className="space-y-8">
      <PageHeader title={t.pages.dashboard.title} subtitle={t.pages.dashboard.subtitle} />

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label={t.kpi.totalTips}
          value={String(global.totalTips)}
          subtext={`${t.kpi.realBets}: ${global.realBets} · ${global.pushes}${t.common.pushShort} · ${global.noBets}${t.common.noBetShort}`}
        />
        <StatCard
          label={t.kpi.winRate}
          value={fmtPct(global.winRate)}
          subtext={`${global.greens}${t.common.greenShort} / ${global.reds}${t.common.redShort}`}
          tone="positive"
        />
        <StatCard
          label={t.kpi.profit}
          value={fmtSignedEur(global.profit)}
          subtext={`${fmtEur(global.totalReturns)} ${t.common.retShort.toLowerCase()} / ${fmtEur(global.totalStaked)} ${t.common.stakedShort}`}
          tone={global.profit >= 0 ? 'positive' : 'negative'}
        />
        <StatCard
          label={t.kpi.groupBank}
          value={fmtEur(global.groupBank)}
          subtext={`${t.kpi.combinedBank}: ${fmtEur(global.combinedBank)} (+${fmtEur(global.paidLateFines)} ${t.common.lateShort})`}
          tone="brand"
        />
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-semibold tracking-tight">
            {t.pages.dashboard.classificationTitle}
          </h2>
          <Link to="/players" className="text-xs font-medium text-primary hover:underline">
            {t.common.viewAll}
          </Link>
        </div>
        <DataTable data={leaderboard} columns={leaderboardColumns} />
      </section>

      {latestRound ? (
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-semibold tracking-tight">
              {t.pages.dashboard.latestRoundTitle} — {t.common.roundPrefix}{' '}
              {latestRound.roundNumber}
            </h2>
            <Link
              to={`/rounds/${latestRound.roundNumber}`}
              className="text-xs font-medium text-primary hover:underline"
            >
              {t.common.viewAll}
            </Link>
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <MultipleCard outcome={latestRound.multiples.A} master={master} />
            <MultipleCard outcome={latestRound.multiples.B} master={master} />
          </div>
        </section>
      ) : null}
    </div>
  );
}
