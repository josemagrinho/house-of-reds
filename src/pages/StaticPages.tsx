import { Link } from 'react-router-dom';
import { PagePlaceholder } from '@/components/PagePlaceholder';
import { Button } from '@/components/ui/button';
import { useT } from '@/i18n';

export function NotFoundPage() {
  const t = useT();
  return (
    <PagePlaceholder title={t.pages.notFound.title} description={t.pages.notFound.placeholder}>
      <Button asChild variant="outline">
        <Link to="/">{t.pages.notFound.backToDashboard}</Link>
      </Button>
    </PagePlaceholder>
  );
}
