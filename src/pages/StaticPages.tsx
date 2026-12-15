import { Link } from 'react-router-dom';
import { PagePlaceholder } from '@/components/PagePlaceholder';
import { Button } from '@/components/ui/button';
import { en } from '@/i18n';

export function DashboardPage() {
  return (
    <PagePlaceholder
      title={en.pages.dashboard.title}
      description={en.pages.dashboard.placeholder}
    />
  );
}

export function PlayersPage() {
  return (
    <PagePlaceholder title={en.pages.players.title} description={en.pages.players.placeholder} />
  );
}

export function ClubsPage() {
  return <PagePlaceholder title={en.pages.clubs.title} description={en.pages.clubs.placeholder} />;
}

export function TipsPage() {
  return <PagePlaceholder title={en.pages.tips.title} description={en.pages.tips.placeholder} />;
}

export function MultiplesPage() {
  return (
    <PagePlaceholder
      title={en.pages.multiples.title}
      description={en.pages.multiples.placeholder}
    />
  );
}

export function RoundsPage() {
  return (
    <PagePlaceholder title={en.pages.rounds.title} description={en.pages.rounds.placeholder} />
  );
}

export function StatsPage() {
  return <PagePlaceholder title={en.pages.stats.title} description={en.pages.stats.placeholder} />;
}

export function MoneyPage() {
  return <PagePlaceholder title={en.pages.money.title} description={en.pages.money.placeholder} />;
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
