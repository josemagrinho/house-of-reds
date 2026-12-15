import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { competitionColumns, marketColumns, oddsRangeColumns } from '@/components/BreakdownColumns';
import { DataTable } from '@/components/DataTable';
import { ErrorState, LoadingState, PageHeader } from '@/components/PageState';
import { useDataset } from '@/data';
import {
  computeCompetitionBreakdown,
  computeMarketBreakdown,
  computeOddsRangeBreakdown,
} from '@/domain';
import { t } from '@/i18n';

export function StatsPage() {
  const { dataset, seasonId, isLoading, error } = useDataset();

  if (isLoading) return <LoadingState />;
  if (error) return <ErrorState error={error} />;
  if (!dataset) return null;

  const markets = computeMarketBreakdown(dataset, seasonId);
  const competitions = computeCompetitionBreakdown(dataset, seasonId);
  const oddsRanges = computeOddsRangeBreakdown(dataset, seasonId);

  const chartData = oddsRanges.map((r) => ({
    label: r.label,
    greens: r.greens,
    reds: r.reds,
    winRatePct: r.winRate !== null ? Number((r.winRate * 100).toFixed(1)) : 0,
  }));

  return (
    <div className="space-y-8">
      <PageHeader title={t.pages.stats.title} subtitle={t.pages.stats.subtitle} />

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
              <Bar dataKey="greens" name="Greens" stackId="a" fill="#10b981" />
              <Bar dataKey="reds" name="Reds" stackId="a" fill="#ef4444" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold tracking-tight">{t.pages.stats.oddsRangesTitle}</h2>
        <DataTable data={oddsRanges} columns={oddsRangeColumns} />
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold tracking-tight">{t.pages.stats.marketsTitle}</h2>
        <DataTable
          data={markets}
          columns={marketColumns}
          searchable
          searchPlaceholder="Search markets…"
        />
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold tracking-tight">{t.pages.stats.competitionsTitle}</h2>
        <DataTable
          data={competitions}
          columns={competitionColumns}
          searchable
          searchPlaceholder="Search competitions…"
        />
      </section>
    </div>
  );
}
