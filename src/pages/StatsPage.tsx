import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  getCompetitionColumns,
  getLostByOneItemColumns,
  getLostByOnePlayerColumns,
  getMarketColumns,
  getOddsRangeColumns,
} from '@/components/BreakdownColumns';
import { DataTable } from '@/components/DataTable';
import { ErrorState, LoadingState, PageHeader } from '@/components/PageState';
import { SectionNav, type SectionNavItem } from '@/components/SectionNav';
import { StatCard } from '@/components/StatCard';
import { useDataset } from '@/data';
import {
  computeClubBreakdown,
  computeCompetitionBreakdown,
  computeGlobalStats,
  computeGlobalTrendSeries,
  computeMarketBreakdown,
  computeMultiplesLostByOne,
  computeOddsRangeBreakdown,
} from '@/domain';
import { useT } from '@/i18n';
import { fmtEur, fmtPct } from '@/lib/format';

export function StatsPage() {
  const t = useT();
  const { dataset, season, seasonId, isLoading, error } = useDataset();

  const marketColumns = useMemo(() => getMarketColumns(t), [t]);
  const competitionColumns = useMemo(() => getCompetitionColumns(t), [t]);
  const oddsRangeColumns = useMemo(() => getOddsRangeColumns(t), [t]);
  const lostByOnePlayerColumns = useMemo(() => getLostByOnePlayerColumns(t), [t]);
  const lostByOneItemColumns = useMemo(() => getLostByOneItemColumns(t), [t]);

  if (isLoading) return <LoadingState />;
  if (error) return <ErrorState error={error} />;
  if (!dataset || !season) return null;

  const globalStats = computeGlobalStats(season);
  const clubs = computeClubBreakdown(dataset, seasonId);
  const markets = computeMarketBreakdown(dataset, seasonId);
  const competitions = computeCompetitionBreakdown(dataset, seasonId);
  const oddsRanges = computeOddsRangeBreakdown(dataset, seasonId);
  const trendSeries = computeGlobalTrendSeries(season).map((pt) => ({
    ...pt,
    roundLabel: `${t.common.roundShort}${pt.roundNumber}`,
  }));
  const lostByOne = computeMultiplesLostByOne(dataset, seasonId);

  const lostByOneShare =
    lostByOne.multiplesLost > 0 ? lostByOne.total / lostByOne.multiplesLost : null;
  const topCulprit = lostByOne.byPlayer[0];

  const chartData = oddsRanges.map((r) => ({
    label: r.label,
    greens: r.greens,
    reds: r.reds,
    winRatePct: r.winRate !== null ? Number((r.winRate * 100).toFixed(1)) : 0,
  }));

  const sections: SectionNavItem[] = [
    { id: 'coverage', label: t.pages.stats.coverageShort },
    { id: 'lost-by-one', label: t.pages.stats.lostByOneShort },
    { id: 'charts', label: t.pages.stats.chartsShort },
    { id: 'odds-ranges', label: t.pages.stats.oddsRangesTitle },
    { id: 'markets', label: t.pages.stats.marketsTitle },
    { id: 'competitions', label: t.pages.stats.competitionsTitle },
  ];

  return (
    <div className="space-y-8">
      <PageHeader title={t.pages.stats.title} subtitle={t.pages.stats.subtitle} />

      <SectionNav
        items={sections}
        ariaLabel={t.common.sectionNavLabel}
        mobileAriaLabel={t.common.mobileSectionNavLabel}
      />

      <section id="coverage" className="scroll-mt-20 space-y-3">
        <h2 className="text-lg font-semibold tracking-tight">{t.pages.stats.coverageTitle}</h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard label={t.kpi.marketsBetOn} value={String(markets.length)} />
          <StatCard label={t.kpi.clubsBetOn} value={String(clubs.length)} />
          <StatCard label={t.kpi.competitionsBetOn} value={String(competitions.length)} />
          <StatCard
            label={t.kpi.goalsInGames}
            value={globalStats.matchesWithGoals > 0 ? String(globalStats.totalGoals) : '—'}
            subtext={
              globalStats.avgGoalsPerMatch !== null
                ? `${globalStats.avgGoalsPerMatch.toFixed(2)} ${t.common.perGameSuffix} · ${globalStats.matchesWithGoals} ${t.common.gamesWord}`
                : undefined
            }
          />
        </div>
      </section>

      <section id="lost-by-one" className="scroll-mt-20 space-y-4">
        <h2 className="text-lg font-semibold tracking-tight">{t.pages.stats.lostByOneTitle}</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <StatCard
            label={t.kpi.lostByOne}
            value={String(lostByOne.total)}
            subtext={
              lostByOne.multiplesLost > 0
                ? `${lostByOne.total} ${t.common.ofWord} ${lostByOne.multiplesLost} ${t.pages.stats.lostMultiplesSuffix} (${fmtPct(lostByOneShare)})`
                : t.pages.stats.noLostMultiplesYet
            }
            tone={lostByOne.total > 0 ? 'negative' : 'positive'}
          />
          <StatCard
            label={t.kpi.lostByOnePlayers}
            value={String(lostByOne.byPlayer.length)}
            subtext={
              topCulprit
                ? `${t.pages.stats.mostPrefix}: ${topCulprit.playerName} (${topCulprit.count})`
                : t.pages.stats.noPlayersYet
            }
          />
          <StatCard
            label={t.kpi.missedReturn}
            value={fmtEur(lostByOne.totalPotentialReturn)}
            subtext={t.pages.stats.missedReturnSubtext}
            tone={lostByOne.totalPotentialReturn > 0 ? 'negative' : 'default'}
          />
        </div>

        {lostByOne.total === 0 ? (
          <div className="rounded-lg border border-border bg-card p-4 text-sm text-muted-foreground shadow-xs">
            {t.pages.stats.lostByOneEmpty}
          </div>
        ) : (
          <div className="space-y-6">
            <div className="space-y-2">
              <h3 className="text-base font-semibold tracking-tight">
                {t.pages.stats.lostByOneByPlayerTitle}
              </h3>
              <DataTable data={lostByOne.byPlayer} columns={lostByOnePlayerColumns} />
            </div>

            <div className="space-y-2">
              <h3 className="text-base font-semibold tracking-tight">
                {t.pages.stats.lostByOneDetailsTitle}
              </h3>
              <DataTable data={lostByOne.items} columns={lostByOneItemColumns} />
            </div>
          </div>
        )}
      </section>

      <div id="charts" className="scroll-mt-20 grid gap-6 lg:grid-cols-2">
        <section className="rounded-lg border border-border bg-card p-4 shadow-xs">
          <h2 className="mb-4 text-base font-semibold tracking-tight">
            {t.pages.stats.oddsChartTitle}
          </h2>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="greens" name={t.columns.greens} stackId="a" fill="#10b981" />
                <Bar dataKey="reds" name={t.columns.reds} stackId="a" fill="#ef4444" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="rounded-lg border border-border bg-card p-4 shadow-xs">
          <h2 className="mb-4 text-base font-semibold tracking-tight">
            {t.pages.stats.groupWinRateChartTitle}
          </h2>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trendSeries} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                <XAxis dataKey="roundLabel" tick={{ fontSize: 12 }} />
                <YAxis
                  domain={[0, 100]}
                  tick={{ fontSize: 12 }}
                  tickFormatter={(v: number) => `${v}%`}
                />
                <Tooltip
                  formatter={(value, name) => [
                    typeof value === 'number' ? `${value.toFixed(1)}%` : String(value ?? ''),
                    name === 'cumulativeWinRatePct'
                      ? t.pages.stats.cumulativeWinPctLabel
                      : t.pages.stats.roundWinPctLabel,
                  ]}
                />
                <Line
                  type="monotone"
                  dataKey="roundWinRatePct"
                  stroke="#94a3b8"
                  strokeWidth={1.5}
                  strokeDasharray="4 4"
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="cumulativeWinRatePct"
                  stroke="#10b981"
                  strokeWidth={2.5}
                  dot={{ r: 3 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      <section id="odds-ranges" className="scroll-mt-20 space-y-3">
        <h2 className="text-lg font-semibold tracking-tight">{t.pages.stats.oddsRangesTitle}</h2>
        <DataTable data={oddsRanges} columns={oddsRangeColumns} />
      </section>

      <section id="markets" className="scroll-mt-20 space-y-3">
        <h2 className="text-lg font-semibold tracking-tight">{t.pages.stats.marketsTitle}</h2>
        <DataTable
          data={markets}
          columns={marketColumns}
          searchable
          searchPlaceholder={t.pages.stats.searchMarketsPlaceholder}
        />
      </section>

      <section id="competitions" className="scroll-mt-20 space-y-3">
        <h2 className="text-lg font-semibold tracking-tight">{t.pages.stats.competitionsTitle}</h2>
        <DataTable
          data={competitions}
          columns={competitionColumns}
          searchable
          searchPlaceholder={t.pages.stats.searchCompetitionsPlaceholder}
        />
      </section>
    </div>
  );
}
