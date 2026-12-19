import { useMemo } from 'react';
import { getLeaderboardColumns } from '@/components/BreakdownColumns';
import { DataTable } from '@/components/DataTable';
import { ErrorState, LoadingState, PageHeader } from '@/components/PageState';
import { useDataset } from '@/data';
import { computeLeaderboard } from '@/domain';
import { useT } from '@/i18n';

export function PlayersPage() {
  const t = useT();
  const { dataset, seasonId, isLoading, error } = useDataset();
  const leaderboardColumns = useMemo(() => getLeaderboardColumns(t), [t]);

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
        searchPlaceholder={t.pages.players.searchPlaceholder}
      />
    </div>
  );
}
