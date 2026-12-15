import { clubColumns } from '@/components/BreakdownColumns';
import { DataTable } from '@/components/DataTable';
import { ErrorState, LoadingState, PageHeader } from '@/components/PageState';
import { useDataset } from '@/data';
import { computeClubBreakdown } from '@/domain';
import { t } from '@/i18n';

export function ClubsPage() {
  const { dataset, seasonId, isLoading, error } = useDataset();

  if (isLoading) return <LoadingState />;
  if (error) return <ErrorState error={error} />;
  if (!dataset) return null;

  const clubs = computeClubBreakdown(dataset, seasonId);

  return (
    <div className="space-y-6">
      <PageHeader title={t.pages.clubs.title} subtitle={t.pages.clubs.subtitle} />
      <DataTable data={clubs} columns={clubColumns} searchable searchPlaceholder="Search clubs…" />
    </div>
  );
}
