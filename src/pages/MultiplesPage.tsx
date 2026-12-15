import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { MultipleCard } from '@/components/MultipleCard';
import { ErrorState, LoadingState, PageHeader } from '@/components/PageState';
import { StatCard } from '@/components/StatCard';
import { useDataset } from '@/data';
import { computeGlobalStats, computeRoundBreakdown, indexMasterData, roundCents } from '@/domain';
import { t } from '@/i18n';
import { fmtEur, fmtSignedEur } from '@/lib/format';

export function MultiplesPage() {
  const { dataset, season, seasonId, isLoading, error } = useDataset();

  if (isLoading) return <LoadingState />;
  if (error) return <ErrorState error={error} />;
  if (!dataset || !season) return null;

  const global = computeGlobalStats(season);
  const rounds = computeRoundBreakdown(dataset, seasonId);
  const master = indexMasterData(dataset);

  // Build cumulative bankroll/profit series across rounds 1..N
  const chartData = rounds.reduce<
    Array<{ round: string; roundProfit: number; cumulativeProfit: number }>
  >((acc, r) => {
    const prev = acc[acc.length - 1]?.cumulativeProfit ?? 0;
    const roundProfit = roundCents(r.multiples.A.profit + r.multiples.B.profit);
    acc.push({
      round: `R${r.roundNumber}`,
      roundProfit,
      cumulativeProfit: roundCents(prev + roundProfit),
    });
    return acc;
  }, []);

  const roundsDesc = [...rounds].reverse();

  return (
    <div className="space-y-8">
      <PageHeader title={t.pages.multiples.title} subtitle={t.pages.multiples.subtitle} />

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Multiples W / L"
          value={`${global.multiplesWon}W / ${global.multiplesLost}L`}
          subtext={`${global.roundsCount * 2} total multiples`}
        />
        <StatCard label={t.kpi.totalStaked} value={fmtEur(global.totalStaked)} />
        <StatCard label={t.kpi.totalReturns} value={fmtEur(global.totalReturns)} tone="positive" />
        <StatCard
          label={t.kpi.profit}
          value={fmtSignedEur(global.profit)}
          tone={global.profit >= 0 ? 'positive' : 'negative'}
        />
      </section>

      <section className="rounded-lg border border-border bg-card p-4 shadow-xs">
        <h2 className="mb-4 text-base font-semibold tracking-tight">
          {t.pages.multiples.bankrollChartTitle}
        </h2>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData} margin={{ top: 8, right: 16, left: 4, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
              <XAxis dataKey="round" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} tickFormatter={(v: number) => `€${v}`} />
              <Tooltip
                formatter={(value) => [
                  typeof value === 'number' ? fmtSignedEur(value) : String(value ?? ''),
                  'Cumulative Profit',
                ]}
              />
              <ReferenceLine y={0} stroke="#888" strokeDasharray="3 3" />
              <Line
                type="monotone"
                dataKey="cumulativeProfit"
                stroke="#b91c1c"
                strokeWidth={2.5}
                dot={{ r: 3 }}
                activeDot={{ r: 5 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </section>

      <section className="space-y-6">
        {roundsDesc.map((r) => (
          <div key={r.roundNumber} className="space-y-2">
            <h2 className="text-base font-semibold tracking-tight">
              {t.common.roundPrefix} {r.roundNumber}
            </h2>
            <div className="grid gap-4 lg:grid-cols-2">
              <MultipleCard outcome={r.multiples.A} master={master} showRoundLink />
              <MultipleCard outcome={r.multiples.B} master={master} showRoundLink />
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}
