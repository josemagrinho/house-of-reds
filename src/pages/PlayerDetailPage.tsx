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
  getClubColumns,
  getCompetitionColumns,
  getMarketColumns,
  getOddsRangeColumns,
  getPlayerLostByOneItemColumns,
} from '@/components/BreakdownColumns';
import { DataTable } from '@/components/DataTable';
import { FormPills, StreakBadge } from '@/components/FormPills';
import { ErrorState, LoadingState, NotFoundBlock, PageHeader } from '@/components/PageState';
import { SectionNav, type SectionNavItem } from '@/components/SectionNav';
import { StatCard } from '@/components/StatCard';
import { MatchResultCell, StatusBadge } from '@/components/StatusBadge';
import { useDataset } from '@/data';
import { computePlayerStats, formatTipLabel, indexMasterData } from '@/domain';
import { useT, type Translations } from '@/i18n';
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
  matchResult: string | null;
  matchUrl: string | null;
  odds: number | null;
  status: 'won' | 'lost' | 'push' | 'no_bet' | 'pending';
}

const tipHelper = createColumnHelper<PlayerTipRow>();
function getTipColumns(t: Translations) {
  return [
    tipHelper.accessor('roundNumber', {
      header: t.columns.round,
      cell: (info) => (
        <Link
          to={`/rounds/${info.getValue()}`}
          className="font-medium hover:text-primary hover:underline"
        >
          {t.common.roundShort}
          {info.getValue()}
        </Link>
      ),
    }),
    tipHelper.accessor('multiple', { header: t.columns.multiple }),
    tipHelper.accessor('competition', {
      header: t.columns.competition,
      meta: { wrap: true },
      cell: (info) => <span className="text-muted-foreground">{info.getValue() || '—'}</span>,
    }),
    tipHelper.display({
      id: 'match',
      header: t.columns.match,
      meta: { wrap: true },
      cell: ({ row }) => {
        const r = row.original;
        if (!r.homeId || !r.awayId) return <span className="text-muted-foreground">—</span>;
        return (
          <span>
            <Link to={`/clubs/${r.homeId}`} className="hover:text-primary hover:underline">
              {r.homeName}
            </Link>
            {` ${t.common.vs} `}
            <Link to={`/clubs/${r.awayId}`} className="hover:text-primary hover:underline">
              {r.awayName}
            </Link>
          </span>
        );
      },
    }),
    tipHelper.display({
      id: 'matchResult',
      header: t.columns.result,
      cell: ({ row }) => (
        <MatchResultCell matchResult={row.original.matchResult} matchUrl={row.original.matchUrl} />
      ),
      enableSorting: false,
    }),
    tipHelper.accessor('tipLabel', {
      header: t.columns.tip,
      meta: { wrap: true },
      cell: (info) => (
        <div className="flex flex-wrap items-center gap-1.5">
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
}

export function PlayerDetailPage() {
  const t = useT();
  const { slug } = useParams();
  const { dataset, season, seasonId, isLoading, error } = useDataset();

  const player = useMemo(
    () => dataset?.players.players.find((p) => p.slug === slug || p.id === slug),
    [dataset, slug],
  );
  const tipColumns = useMemo(() => getTipColumns(t), [t]);
  const clubColumns = useMemo(() => getClubColumns(t), [t]);
  const marketColumns = useMemo(() => getMarketColumns(t), [t]);
  const competitionColumns = useMemo(() => getCompetitionColumns(t), [t]);
  const oddsRangeColumns = useMemo(() => getOddsRangeColumns(t), [t]);
  const playerLostByOneItemColumns = useMemo(() => getPlayerLostByOneItemColumns(t), [t]);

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

  const winRateSeries = bundle.form.winRateSeries.map((pt) => ({
    ...pt,
    roundLabel: `${t.common.roundShort}${pt.roundNumber}`,
  }));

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
            matchResult: null,
            matchUrl: null,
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
          matchResult: tip.matchResult ?? null,
          matchUrl: tip.matchUrl ?? null,
          odds: tip.odds,
          status: tip.status,
        },
      ];
    });

  const sections: SectionNavItem[] = [
    { id: 'overview', label: t.pages.playerDetail.overviewSection },
    { id: 'odds', label: t.pages.playerDetail.oddsSection },
    { id: 'coverage', label: t.pages.playerDetail.coverageSection },
    { id: 'form', label: t.pages.playerDetail.formSection },
    { id: 'win-rate', label: t.pages.playerDetail.winRateShort },
    ...(bundle.lostByOne.items.length > 0
      ? [{ id: 'lost-by-one', label: t.pages.playerDetail.lostByOneShort }]
      : []),
    { id: 'tips', label: t.pages.playerDetail.tipsSection },
    { id: 'markets', label: t.pages.playerDetail.marketsAndOddsShort },
    { id: 'competitions', label: t.pages.playerDetail.competitionsSection },
    { id: 'clubs', label: t.pages.playerDetail.clubsSection },
  ];

  return (
    <div className="space-y-8">
      <PageHeader
        title={s.playerName}
        subtitle={`${s.bets} ${t.common.betsWord} · ${s.won}${t.common.greenShort} / ${s.lost}${t.common.redShort} / ${s.push}${t.common.pushShort} / ${s.noBet}${t.common.noBetShort}`}
        backTo="/players"
        backLabel={t.nav.players}
      />

      <SectionNav
        items={sections}
        ariaLabel={t.common.sectionNavLabel}
        mobileAriaLabel={t.common.mobileSectionNavLabel}
      />

      <section id="overview" className="scroll-mt-20 space-y-3">
        <h2 className="text-lg font-semibold tracking-tight">
          {t.pages.playerDetail.overviewSection}
        </h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard
            label={t.kpi.winRate}
            value={fmtPct(s.winRate)}
            subtext={`${s.won}${t.common.greenShort} / ${s.lost}${t.common.redShort}`}
            tone="positive"
          />
          <StatCard
            label={t.kpi.avgOdds}
            value={fmtOdds(s.avgOdds)}
            subtext={`${s.bets} ${t.common.totalBets}`}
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
        </div>
      </section>

      <section id="odds" className="scroll-mt-20 space-y-4">
        <h2 className="text-lg font-semibold tracking-tight">{t.pages.playerDetail.oddsSection}</h2>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <div className="text-xs font-semibold tracking-wider text-emerald-600 uppercase dark:text-emerald-400">
              {t.columns.greens}
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <StatCard
                label={t.kpi.avgWonOdds}
                value={fmtOdds(s.avgWonOdds)}
                tone={s.won > 0 ? 'positive' : 'default'}
              />
              <StatCard
                label={t.kpi.maxWonOdds}
                value={fmtOdds(s.maxWonOdds)}
                tone={s.won > 0 ? 'positive' : 'default'}
              />
              <StatCard
                label={t.kpi.greenMultiplier}
                value={fmtMultiplier(s.wonOddsMultiplier)}
                subtext={`${s.won} ${t.columns.greens.toLowerCase()}`}
                tone={s.won > 0 ? 'positive' : 'default'}
                className="col-span-2 sm:col-span-1"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="text-xs font-semibold tracking-wider text-red-600 uppercase dark:text-red-400">
              {t.columns.reds}
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <StatCard
                label={t.kpi.avgLostOdds}
                value={fmtOdds(s.avgLostOdds)}
                tone={s.lost > 0 ? 'negative' : 'default'}
              />
              <StatCard
                label={t.kpi.minLostOdds}
                value={fmtOdds(s.minLostOdds)}
                tone={s.lost > 0 ? 'negative' : 'default'}
              />
              <StatCard
                label={t.kpi.redMultiplier}
                value={fmtMultiplier(s.lostOddsMultiplier)}
                subtext={`${s.lost} ${t.columns.reds.toLowerCase()}`}
                tone={s.lost > 0 ? 'negative' : 'default'}
                className="col-span-2 sm:col-span-1"
              />
            </div>
          </div>
        </div>
      </section>

      <section id="coverage" className="scroll-mt-20 space-y-3">
        <h2 className="text-lg font-semibold tracking-tight">
          {t.pages.playerDetail.coverageSection}
        </h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard label={t.kpi.marketsBetOn} value={String(s.uniqueMarkets)} />
          <StatCard label={t.kpi.clubsBetOn} value={String(s.uniqueClubs)} />
          <StatCard label={t.kpi.competitionsBetOn} value={String(s.uniqueCompetitions)} />
          <StatCard
            label={t.kpi.goalsInGames}
            value={s.matchesWithGoals > 0 ? String(s.totalGoals) : '—'}
            subtext={
              s.avgGoalsPerMatch !== null
                ? `${s.avgGoalsPerMatch.toFixed(2)} ${t.common.perGameSuffix} · ${s.matchesWithGoals} ${t.common.gamesWord}`
                : undefined
            }
          />
        </div>
      </section>

      {/* Form, Streaks & Near Misses (M7 §7.4) */}
      <section id="form" className="scroll-mt-20 space-y-3">
        <h2 className="text-lg font-semibold tracking-tight">{t.pages.playerDetail.formSection}</h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          <div className="rounded-lg border border-border bg-card p-4 shadow-xs">
            <div className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
              {t.kpi.formLast5}
            </div>
            <div className="mt-2">
              <FormPills form={bundle.form.last5} />
            </div>
          </div>
          <div className="rounded-lg border border-border bg-card p-4 shadow-xs">
            <div className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
              {t.kpi.currentStreak}
            </div>
            <div className="mt-2">
              <StreakBadge streak={bundle.form.currentStreak} />
            </div>
          </div>
          <StatCard
            label={t.kpi.longestGreenStreak}
            value={`${bundle.form.longestGreenStreak}${t.common.winShort}`}
            tone="positive"
          />
          <StatCard
            label={t.kpi.longestRedStreak}
            value={`${bundle.form.longestRedStreak}${t.common.lossShort}`}
            tone="negative"
          />
          <StatCard
            label={t.kpi.lostByOne}
            value={String(bundle.lostByOne.count)}
            subtext={
              bundle.lostByOne.count > 0
                ? `${bundle.lostByOne.count} ${t.common.ofWord} ${bundle.lostByOne.totalGroupCount} ${t.pages.playerDetail.groupLabel} · ${fmtEur(bundle.lostByOne.totalPotentialReturn)} ${t.common.missedWord}`
                : `0 ${t.common.ofWord} ${bundle.lostByOne.totalGroupCount} ${t.pages.playerDetail.groupNearMissesLabel}`
            }
            tone={bundle.lostByOne.count > 0 ? 'negative' : 'positive'}
            className="col-span-2 lg:col-span-1"
          />
        </div>
      </section>

      <section
        id="win-rate"
        className="scroll-mt-20 rounded-lg border border-border bg-card p-4 shadow-xs"
      >
        <h2 className="mb-4 text-base font-semibold tracking-tight">
          {t.pages.playerDetail.winRateChartTitle}
        </h2>
        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={winRateSeries} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
              <XAxis dataKey="roundLabel" tick={{ fontSize: 12 }} />
              <YAxis
                domain={[0, 100]}
                tick={{ fontSize: 12 }}
                tickFormatter={(v: number) => `${v}%`}
              />
              <Tooltip
                formatter={(value) => [
                  typeof value === 'number' ? `${value.toFixed(1)}%` : String(value ?? ''),
                  t.pages.playerDetail.winRateSeriesLabel,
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
        <section id="lost-by-one" className="scroll-mt-20 space-y-3">
          <h2 className="text-lg font-semibold tracking-tight">
            {t.pages.playerDetail.lostByOneSection}
          </h2>
          <DataTable data={bundle.lostByOne.items} columns={playerLostByOneItemColumns} />
        </section>
      ) : null}

      <section id="tips" className="scroll-mt-20 space-y-3">
        <h2 className="text-lg font-semibold tracking-tight">{t.pages.playerDetail.tipsSection}</h2>
        <DataTable data={playerTips} columns={tipColumns} compact />
      </section>

      <div id="markets" className="scroll-mt-20 grid gap-8 lg:grid-cols-2">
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

      <section id="competitions" className="scroll-mt-20 space-y-3">
        <h2 className="text-lg font-semibold tracking-tight">
          {t.pages.playerDetail.competitionsSection}
        </h2>
        <DataTable data={bundle.competitions} columns={competitionColumns} />
      </section>

      <section id="clubs" className="scroll-mt-20 space-y-3">
        <h2 className="text-lg font-semibold tracking-tight">
          {t.pages.playerDetail.clubsSection}
        </h2>
        <DataTable
          data={bundle.clubs}
          columns={clubColumns}
          searchable
          searchPlaceholder={t.pages.playerDetail.filterClubsPlaceholder}
        />
      </section>
    </div>
  );
}
