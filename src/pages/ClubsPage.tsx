import { useMemo } from 'react';
import { getClubColumns } from '@/components/BreakdownColumns';
import { DataTable } from '@/components/DataTable';
import { ErrorState, LoadingState, PageHeader } from '@/components/PageState';
import { useDataset } from '@/data';
import { computeClubBreakdown } from '@/domain';
import { useT } from '@/i18n';

export function ClubsPage() {
  const t = useT();
  const { dataset, seasonId, isLoading, error } = useDataset();
  const clubColumns = useMemo(() => getClubColumns(t), [t]);

  if (isLoading) return <LoadingState />;
  if (error) return <ErrorState error={error} />;
  if (!dataset) return null;

  const clubs = computeClubBreakdown(dataset, seasonId);

  return (
    <div className="space-y-6">
      <PageHeader title={t.pages.clubs.title} subtitle={t.pages.clubs.subtitle} />
      <DataTable
        data={clubs}
        columns={clubColumns}
        searchable
        searchPlaceholder={t.pages.clubs.searchPlaceholder}
      />
    </div>
  );
}
