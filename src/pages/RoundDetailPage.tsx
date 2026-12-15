import { Link, useParams } from 'react-router-dom';
import { MultipleCard } from '@/components/MultipleCard';
import { ErrorState, LoadingState, NotFoundBlock, PageHeader } from '@/components/PageState';
import { StatCard } from '@/components/StatCard';
import { StatusBadge } from '@/components/StatusBadge';
import { useDataset } from '@/data';
import { computeRoundBreakdown, indexMasterData } from '@/domain';
import { t } from '@/i18n';
import { fmtEur, fmtOdds, fmtPct } from '@/lib/format';

export function RoundDetailPage() {
  const { n } = useParams();
  const { dataset, season, seasonId, isLoading, error } = useDataset();

  if (isLoading) return <LoadingState />;
  if (error) return <ErrorState error={error} />;
  if (!dataset || !season) return null;

  const roundNum = Number(n);
  const roundSummary = computeRoundBreakdown(dataset, seasonId).find(
    (r) => r.roundNumber === roundNum,
  );
  const rawRound = season.rounds.find((r) => r.number === roundNum);

  if (!roundSummary || !rawRound) {
    return (
      <div className="space-y-4">
        <PageHeader title={t.pages.roundDetail.title} backTo="/rounds" />
        <NotFoundBlock message={t.pages.roundDetail.notFound} backTo="/rounds" />
      </div>
    );
  }

  const master = indexMasterData(dataset);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PageHeader
          title={`${t.common.roundPrefix} ${roundSummary.roundNumber}`}
          subtitle={`${roundSummary.tips} tips · ${roundSummary.won}G / ${roundSummary.lost}R / ${roundSummary.push}P / ${roundSummary.noBet}NB`}
          backTo="/rounds"
          backLabel={t.nav.rounds}
        />
        <StatusBadge status={rawRound.status} />
      </div>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label={t.kpi.winRate}
          value={fmtPct(roundSummary.winRate)}
          subtext={`${roundSummary.won}G / ${roundSummary.lost}R`}
          tone="positive"
        />
        <StatCard
          label={t.kpi.avgOdds}
          value={fmtOdds(roundSummary.avgOdds)}
          subtext={`Min ${fmtOdds(roundSummary.minOdds)} · Max ${fmtOdds(roundSummary.maxOdds)}`}
        />
        <StatCard
          label={t.columns.fines}
          value={fmtEur(roundSummary.fines)}
          subtext={`${roundSummary.uniqueCompetitions} competitions`}
        />
        <StatCard
          label={t.kpi.lateFines}
          value={fmtEur(roundSummary.lateFinesAmount)}
          subtext={`${roundSummary.lateFinesCount} late fine(s)`}
          tone={roundSummary.lateFinesCount > 0 ? 'negative' : 'default'}
        />
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <MultipleCard outcome={roundSummary.multiples.A} master={master} />
        <MultipleCard outcome={roundSummary.multiples.B} master={master} />
      </section>

      {rawRound.lateFines.length > 0 ? (
        <section className="rounded-lg border border-border bg-card p-4 shadow-xs">
          <h2 className="text-sm font-semibold">{t.pages.roundDetail.lateFinesTitle}</h2>
          <ul className="mt-2 space-y-1 text-sm">
            {rawRound.lateFines.map((lf) => {
              const player = master.playersById.get(lf.player);
              return (
                <li key={lf.player} className="flex items-center justify-between">
                  <Link
                    to={`/players/${player?.slug ?? lf.player}`}
                    className="font-medium hover:text-primary hover:underline"
                  >
                    {player?.name ?? lf.player}
                  </Link>
                  <span className="font-semibold text-red-600 tabular-nums dark:text-red-400">
                    {fmtEur(season.season.rules.lateFine)}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
