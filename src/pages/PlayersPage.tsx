import { DataTable } from '@/components/DataTable';
import { leaderboardColumns } from '@/components/BreakdownColumns';
import { ErrorState, LoadingState, PageHeader } from '@/components/PageState';
import { useDataset } from '@/data';
import { computeLeaderboard } from '@/domain';
import { t } from '@/i18n';

export function PlayersPage() {
  const { dataset, seasonId, isLoading, error } = useDataset();

  if (isLoading) return <LoadingState />;
  if (error) return <ErrorState error={error} />;
  if (!dataset) return null;

  const leaderboard = computeLeaderboard(dataset, seasonId);

  return (
    <div className="space-y-6">
      <PageHeader title={t.pages.players.title} subtitle={t.pages.players.subtitle} />
      <DataTable
        data={leaderboard}
        columns={leaderboardColumns}
        searchable
        searchPlaceholder="Filter players…"
      />
    </div>
  );
}
