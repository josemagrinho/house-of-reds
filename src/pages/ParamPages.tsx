import { useParams } from 'react-router-dom';
import { PagePlaceholder } from '@/components/PagePlaceholder';
import { en } from '@/i18n';

export function PlayerDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  return (
    <PagePlaceholder
      title={en.pages.playerDetail.title}
      description={en.pages.playerDetail.placeholder}
      meta={slug}
    />
  );
}

export function ClubDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  return (
    <PagePlaceholder
      title={en.pages.clubDetail.title}
      description={en.pages.clubDetail.placeholder}
      meta={slug}
    />
  );
}

export function RoundDetailPage() {
  const { n } = useParams<{ n: string }>();
  return (
    <PagePlaceholder
      title={en.pages.roundDetail.title}
      description={en.pages.roundDetail.placeholder}
      meta={n}
    />
  );
}

export function AdminPage() {
  const { '*': subPath } = useParams();
  return (
    <PagePlaceholder
      title={en.pages.admin.title}
      description={en.pages.admin.placeholder}
      meta={subPath ? `/${subPath}` : undefined}
    />
  );
}
