import { useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import { createColumnHelper } from '@tanstack/react-table';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { isActiveTip } from '../../schema';
import {
  clubColumns,
  competitionColumns,
  marketColumns,
  oddsRangeColumns,
  playerLostByOneItemColumns,
} from '@/components/BreakdownColumns';
import { DataTable } from '@/components/DataTable';
import { FormPills, StreakBadge } from '@/components/FormPills';
import { ErrorState, LoadingState, NotFoundBlock, PageHeader } from '@/components/PageState';
import { StatCard } from '@/components/StatCard';
import { StatusBadge } from '@/components/StatusBadge';
import { useDataset } from '@/data';
import { computePlayerStats, formatTipLabel, indexMasterData } from '@/domain';
import { t } from '@/i18n';
import { fmtEur, fmtMultiplier, fmtOdds, fmtPct } from '@/lib/format';

interface PlayerTipRow {
  roundNumber: number;
  multiple: 'A' | 'B';
  competition: string;
  homeId: string | null;
  homeName: string | null;
  awayId: string | null;
  awayName: string | null;
  tipLabel: string;
  note: string | null;
  odds: number | null;
  status: 'won' | 'lost' | 'push' | 'no_bet' | 'pending';
}

const tipHelper = createColumnHelper<PlayerTipRow>();
const tipColumns = [
  tipHelper.accessor('roundNumber', {
    header: t.columns.round,
    cell: (info) => (
      <Link
        to={`/rounds/${info.getValue()}`}
        className="font-medium hover:text-primary hover:underline"
      >
        R{info.getValue()}
      </Link>
    ),
  }),
  tipHelper.accessor('multiple', { header: t.columns.multiple }),
  tipHelper.accessor('competition', {
    header: t.columns.competition,
    cell: (info) => <span className="text-muted-foreground">{info.getValue() || '—'}</span>,
  }),
  tipHelper.display({
    id: 'match',
    header: t.columns.match,
    cell: ({ row }) => {
      const r = row.original;
      if (!r.homeId || !r.awayId) return <span className="text-muted-foreground">—</span>;
      return (
        <span>
          <Link to={`/clubs/${r.homeId}`} className="hover:text-primary hover:underline">
            {r.homeName}
          </Link>
          {' vs '}
          <Link to={`/clubs/${r.awayId}`} className="hover:text-primary hover:underline">
            {r.awayName}
          </Link>
        </span>
      );
    },
  }),
  tipHelper.accessor('tipLabel', {
    header: t.columns.tip,
    cell: (info) => (
      <div className="flex items-center gap-1.5">
        <span>{info.getValue()}</span>
        {info.row.original.note ? (
          <span className="rounded bg-muted px-1.5 py-0.5 text-xs font-medium">
            {info.row.original.note}
          </span>
        ) : null}
      </div>
    ),
  }),
  tipHelper.accessor('odds', {
    header: t.columns.odds,
    cell: (info) => <span className="font-semibold">{fmtOdds(info.getValue())}</span>,
  }),
  tipHelper.accessor('status', {
    header: t.columns.status,
    cell: (info) => <StatusBadge status={info.getValue()} />,
  }),
];

export function PlayerDetailPage() {
  const { slug } = useParams();
  const { dataset, season, seasonId, isLoading, error } = useDataset();

  const player = useMemo(
    () => dataset?.players.players.find((p) => p.slug === slug || p.id === slug),
    [dataset, slug],
  );

  if (isLoading) return <LoadingState />;
  if (error) return <ErrorState error={error} />;
  if (!dataset || !season) return null;

  if (!player || !season.season.players.includes(player.id)) {
    return (
      <div className="space-y-4">
        <PageHeader title={t.pages.playerDetail.title} backTo="/players" />
        <NotFoundBlock message={t.pages.playerDetail.notFound} backTo="/players" />
      </div>
    );
  }

  const bundle = computePlayerStats(dataset, seasonId, player.id);
  const s = bundle.summary;
  const master = indexMasterData(dataset);

  const playerTips: PlayerTipRow[] = [...season.rounds]
    .sort((a, b) => b.number - a.number)
    .flatMap((round): PlayerTipRow[] => {
      const tip = round.tips.find((tp) => tp.player === player.id);
      if (!tip) return [];
      if (!isActiveTip(tip)) {
        return [
          {
            roundNumber: round.number,
            multiple: tip.multiple,
            competition: '',
            homeId: null,
            homeName: null,
            awayId: null,
            awayName: null,
            tipLabel: t.common.noBet,
            note: tip.note ?? null,
            odds: null,
            status: 'no_bet' as const,
          },
        ];
      }
      return [
        {
          roundNumber: round.number,
          multiple: tip.multiple,
          competition: master.competitionsById.get(tip.competition)?.name ?? tip.competition,
          homeId: tip.home,
          homeName: master.teamsById.get(tip.home)?.name ?? tip.home,
          awayId: tip.away,
          awayName: master.teamsById.get(tip.away)?.name ?? tip.away,
          tipLabel: formatTipLabel(tip, master.marketsById),
          note: tip.note,
          odds: tip.odds,
          status: tip.status,
        },
      ];
    });

  return (
    <div className="space-y-8">
      <PageHeader
        title={s.playerName}
        subtitle={`${s.bets} bets · ${s.won}G / ${s.lost}R / ${s.push}P / ${s.noBet}NB`}
        backTo="/players"
        backLabel={t.nav.players}
      />

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label={t.kpi.winRate}
          value={fmtPct(s.winRate)}
          subtext={`${s.won}G / ${s.lost}R`}
          tone="positive"
        />
        <StatCard
          label={t.kpi.avgOdds}
          value={fmtOdds(s.avgOdds)}
          subtext={`${t.kpi.avgWonOdds}: ${fmtOdds(s.avgWonOdds)} · ${fmtMultiplier(s.wonOddsMultiplier)}`}
        />
        <StatCard
          label={t.kpi.finesPaid}
          value={fmtEur(s.finesPaid)}
          subtext={`${t.kpi.lateFines}: ${s.lateFinesCount} (${fmtEur(s.lateFinesAmount)})`}
        />
        <StatCard
          label={t.kpi.combinedOwed}
          value={fmtEur(s.combinedTotalOwed)}
          subtext={`${t.kpi.pendingDebt}: ${fmtEur(s.pendingDebt)} · ${t.kpi.unpaidLateFines}: ${fmtEur(s.unpaidLateFines)}`}
          tone={s.combinedTotalOwed > 0 ? 'negative' : 'positive'}
        />
      </section>

      {/* Form, Streaks & Near Misses (M7 §7.4) */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <div className="rounded-lg border border-border bg-card p-4 shadow-xs">
          <div className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            Form (Last 5)
          </div>
          <div className="mt-2">
            <FormPills form={bundle.form.last5} />
          </div>
        </div>
        <div className="rounded-lg border border-border bg-card p-4 shadow-xs">
          <div className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            Current Streak
          </div>
          <div className="mt-2">
            <StreakBadge streak={bundle.form.currentStreak} />
          </div>
        </div>
        <StatCard
          label="Longest Green Streak"
          value={`${bundle.form.longestGreenStreak}W`}
          tone="positive"
        />
        <StatCard
          label="Longest Red Streak"
          value={`${bundle.form.longestRedStreak}L`}
          tone="negative"
        />
        <StatCard
          label={t.kpi.lostByOne}
          value={String(bundle.lostByOne.count)}
          subtext={
            bundle.lostByOne.count > 0
              ? `${bundle.lostByOne.count} of ${bundle.lostByOne.totalGroupCount} group · ${fmtEur(bundle.lostByOne.totalPotentialReturn)} missed`
              : `0 of ${bundle.lostByOne.totalGroupCount} group near misses`
          }
          tone={bundle.lostByOne.count > 0 ? 'negative' : 'positive'}
          className="col-span-2 lg:col-span-1"
        />
      </section>

      <section className="rounded-lg border border-border bg-card p-4 shadow-xs">
        <h2 className="mb-4 text-base font-semibold tracking-tight">
          Cumulative Win Rate Over Rounds (%)
        </h2>
        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={bundle.form.winRateSeries}
              margin={{ top: 8, right: 16, left: 0, bottom: 4 }}
            >
              <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
              <XAxis dataKey="round" tick={{ fontSize: 12 }} />
              <YAxis
                domain={[0, 100]}
                tick={{ fontSize: 12 }}
                tickFormatter={(v: number) => `${v}%`}
              />
              <Tooltip
                formatter={(value) => [
                  typeof value === 'number' ? `${value.toFixed(1)}%` : String(value ?? ''),
                  'Cumulative Win %',
                ]}
              />
              <Line
                type="monotone"
                dataKey="winRatePct"
                stroke="#10b981"
                strokeWidth={2.5}
                connectNulls
                dot={{ r: 3 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </section>

      {bundle.lostByOne.items.length > 0 ? (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold tracking-tight">
            {t.pages.playerDetail.lostByOneSection}
          </h2>
          <DataTable data={bundle.lostByOne.items} columns={playerLostByOneItemColumns} />
        </section>
      ) : null}

      <section className="space-y-3">
        <h2 className="text-lg font-semibold tracking-tight">{t.pages.playerDetail.tipsSection}</h2>
        <DataTable data={playerTips} columns={tipColumns} />
      </section>

      <div className="grid gap-8 lg:grid-cols-2">
        <section className="space-y-3">
          <h2 className="text-lg font-semibold tracking-tight">
            {t.pages.playerDetail.marketsSection}
          </h2>
          <DataTable data={bundle.markets} columns={marketColumns} />
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-semibold tracking-tight">
            {t.pages.playerDetail.oddsRangesSection}
          </h2>
          <DataTable data={bundle.oddsRanges} columns={oddsRangeColumns} />
        </section>
      </div>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold tracking-tight">
          {t.pages.playerDetail.competitionsSection}
        </h2>
        <DataTable data={bundle.competitions} columns={competitionColumns} />
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold tracking-tight">
          {t.pages.playerDetail.clubsSection}
        </h2>
        <DataTable
          data={bundle.clubs}
          columns={clubColumns}
          searchable
          searchPlaceholder="Filter clubs…"
        />
      </section>
    </div>
  );
}
