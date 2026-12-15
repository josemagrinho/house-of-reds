import { Link, useParams } from 'react-router-dom';
import { PagePlaceholder } from '@/components/PagePlaceholder';
import { Button } from '@/components/ui/button';
import { en } from '@/i18n';

export function AdminPage() {
  const { '*': splat } = useParams();
  return (
    <PagePlaceholder
      title={en.pages.admin.title}
      description={en.pages.admin.placeholder}
      meta={splat ? `/${splat}` : undefined}
    />
  );
}

export function NotFoundPage() {
  return (
    <PagePlaceholder title={en.pages.notFound.title} description={en.pages.notFound.placeholder}>
      <Button asChild variant="outline">
        <Link to="/">{en.pages.notFound.backToDashboard}</Link>
      </Button>
    </PagePlaceholder>
  );
}
