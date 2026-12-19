import { useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import { createColumnHelper } from '@tanstack/react-table';
import { isActiveTip } from '../../schema';
import { DataTable } from '@/components/DataTable';
import { ErrorState, LoadingState, NotFoundBlock, PageHeader } from '@/components/PageState';
import { StatCard } from '@/components/StatCard';
import { MatchResultCell, StatusBadge } from '@/components/StatusBadge';
import { useDataset } from '@/data';
import { calcWinRate, computeClubBreakdown, formatTipLabel, indexMasterData } from '@/domain';
import { useT, type Translations } from '@/i18n';
import { fmtOdds, fmtPct } from '@/lib/format';

interface ClubTipperRow {
  playerId: string;
  playerName: string;
  playerSlug: string;
  bets: number;
  home: number;
  away: number;
  greens: number;
  reds: number;
  winRate: number | null;
  avgOdds: number;
}

interface ClubTipRow {
  roundNumber: number;
  playerSlug: string;
  playerName: string;
  side: 'home' | 'away';
  opponentId: string;
  opponentName: string;
  competition: string;
  tipLabel: string;
  note: string | null;
  matchResult: string | null;
  matchUrl: string | null;
  odds: number;
  status: 'won' | 'lost' | 'push' | 'pending';
}

const tipperHelper = createColumnHelper<ClubTipperRow>();
function getTipperColumns(t: Translations) {
  return [
    tipperHelper.accessor('playerName', {
      header: t.columns.player,
      cell: (info) => (
        <Link
          to={`/players/${info.row.original.playerSlug}`}
          className="font-medium hover:text-primary hover:underline"
        >
          {info.getValue()}
        </Link>
      ),
    }),
    tipperHelper.accessor('bets', { header: t.columns.bets }),
    tipperHelper.accessor('home', { header: t.columns.home }),
    tipperHelper.accessor('away', { header: t.columns.away }),
    tipperHelper.accessor('greens', {
      header: t.columns.greens,
      cell: (info) => (
        <span className="font-semibold text-emerald-600 dark:text-emerald-400">
          {info.getValue()}
        </span>
      ),
    }),
    tipperHelper.accessor('reds', {
      header: t.columns.reds,
      cell: (info) => (
        <span className="font-semibold text-red-600 dark:text-red-400">{info.getValue()}</span>
      ),
    }),
    tipperHelper.accessor('winRate', {
      header: t.columns.winRate,
      cell: (info) => fmtPct(info.getValue()),
    }),
    tipperHelper.accessor('avgOdds', {
      header: t.columns.avgOdds,
      cell: (info) => fmtOdds(info.getValue()),
    }),
  ];
}

const clubTipHelper = createColumnHelper<ClubTipRow>();
function getClubTipColumns(t: Translations) {
  return [
    clubTipHelper.accessor('roundNumber', {
      header: t.columns.round,
      cell: (info) => (
        <Link
          to={`/rounds/${info.getValue()}`}
          className="font-medium hover:text-primary hover:underline"
        >
          {t.common.roundShort}
          {info.getValue()}
        </Link>
      ),
    }),
    clubTipHelper.accessor('playerName', {
      header: t.columns.player,
      cell: (info) => (
        <Link
          to={`/players/${info.row.original.playerSlug}`}
          className="font-medium hover:text-primary hover:underline"
        >
          {info.getValue()}
        </Link>
      ),
    }),
    clubTipHelper.accessor('side', {
      header: t.columns.side,
      cell: (info) => (info.getValue() === 'home' ? t.columns.home : t.columns.away),
    }),
    clubTipHelper.accessor('opponentName', {
      header: t.columns.opponent,
      cell: (info) => (
        <Link
          to={`/clubs/${info.row.original.opponentId}`}
          className="hover:text-primary hover:underline"
        >
          {info.getValue()}
        </Link>
      ),
    }),
    clubTipHelper.accessor('competition', {
      header: t.columns.competition,
      cell: (info) => <span className="text-muted-foreground">{info.getValue()}</span>,
    }),
    clubTipHelper.display({
      id: 'matchResult',
      header: t.columns.result,
      cell: ({ row }) => (
        <MatchResultCell matchResult={row.original.matchResult} matchUrl={row.original.matchUrl} />
      ),
      enableSorting: false,
    }),
    clubTipHelper.accessor('tipLabel', {
      header: t.columns.tip,
      cell: (info) => (
        <div className="flex items-center gap-1.5">
          <span>{info.getValue()}</span>
          {info.row.original.note ? (
            <span className="rounded bg-muted px-1.5 py-0.5 text-xs font-medium">
              {info.row.original.note}
            </span>
          ) : null}
        </div>
      ),
    }),
    clubTipHelper.accessor('odds', {
      header: t.columns.odds,
      cell: (info) => <span className="font-semibold">{fmtOdds(info.getValue())}</span>,
    }),
    clubTipHelper.accessor('status', {
      header: t.columns.status,
      cell: (info) => <StatusBadge status={info.getValue()} />,
    }),
  ];
}

export function ClubDetailPage() {
  const t = useT();
  const { slug } = useParams();
  const { dataset, season, seasonId, isLoading, error } = useDataset();
  const tipperColumns = useMemo(() => getTipperColumns(t), [t]);
  const clubTipColumns = useMemo(() => getClubTipColumns(t), [t]);

  if (isLoading) return <LoadingState />;
  if (error) return <ErrorState error={error} />;
  if (!dataset || !season) return null;

  const master = indexMasterData(dataset);
  const team = slug ? master.teamsById.get(slug) : undefined;
  const clubRow = computeClubBreakdown(dataset, seasonId).find((c) => c.teamId === slug);

  if (!team) {
    return (
      <div className="space-y-4">
        <PageHeader title={t.pages.clubDetail.title} backTo="/clubs" />
        <NotFoundBlock message={t.pages.clubDetail.notFound} backTo="/clubs" />
      </div>
    );
  }

  const tipRows: ClubTipRow[] = [];
  const tippersMap = new Map<
    string,
    { bets: number; home: number; away: number; greens: number; reds: number; oddsSum: number }
  >();

  for (const round of [...season.rounds].sort((a, b) => b.number - a.number)) {
    for (const tip of round.tips) {
      if (!isActiveTip(tip)) continue;
      if (tip.home !== team.id && tip.away !== team.id) continue;

      const isHome = tip.home === team.id;
      const opponentId = isHome ? tip.away : tip.home;
      const player = master.playersById.get(tip.player);

      tipRows.push({
        roundNumber: round.number,
        playerSlug: player?.slug ?? tip.player,
        playerName: player?.name ?? tip.player,
        side: isHome ? 'home' : 'away',
        opponentId,
        opponentName: master.teamsById.get(opponentId)?.name ?? opponentId,
        competition: master.competitionsById.get(tip.competition)?.name ?? tip.competition,
        tipLabel: formatTipLabel(tip, master.marketsById),
        note: tip.note,
        matchResult: tip.matchResult ?? null,
        matchUrl: tip.matchUrl ?? null,
        odds: tip.odds,
        status: tip.status,
      });

      const entry = tippersMap.get(tip.player) ?? {
        bets: 0,
        home: 0,
        away: 0,
        greens: 0,
        reds: 0,
        oddsSum: 0,
      };
      entry.bets += 1;
      if (isHome) entry.home += 1;
      else entry.away += 1;
      entry.oddsSum += tip.odds;
      if (tip.status === 'won') entry.greens += 1;
      else if (tip.status === 'lost') entry.reds += 1;
      tippersMap.set(tip.player, entry);
    }
  }

  const tipperRows: ClubTipperRow[] = [...tippersMap.entries()]
    .map(([playerId, stats]) => {
      const player = master.playersById.get(playerId);
      return {
        playerId,
        playerName: player?.name ?? playerId,
        playerSlug: player?.slug ?? playerId,
        bets: stats.bets,
        home: stats.home,
        away: stats.away,
        greens: stats.greens,
        reds: stats.reds,
        winRate: calcWinRate(stats.greens, stats.reds),
        avgOdds: stats.oddsSum / stats.bets,
      };
    })
    .sort((a, b) => b.bets - a.bets || b.greens - a.greens);

  return (
    <div className="space-y-8">
      <PageHeader
        title={team.name}
        subtitle={
          clubRow
            ? `${clubRow.bets} ${t.common.betsWord} (${clubRow.home} ${t.common.homeLower} / ${clubRow.away} ${t.common.awayLower}) · ${clubRow.greens}${t.common.greenShort} / ${clubRow.reds}${t.common.redShort}`
            : t.pages.clubDetail.noTipsInSeason
        }
        backTo="/clubs"
        backLabel={t.nav.clubs}
      />

      {clubRow ? (
        <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard
            label={t.kpi.homeAway}
            value={`${clubRow.home}${t.common.homeShort} / ${clubRow.away}${t.common.awayShort}`}
            subtext={`${clubRow.bets} ${t.common.totalBets}`}
          />
          <StatCard
            label={t.kpi.winRate}
            value={fmtPct(clubRow.winRate)}
            subtext={`${clubRow.greens}${t.common.greenShort} / ${clubRow.reds}${t.common.redShort}`}
            tone="positive"
          />
          <StatCard
            label={t.kpi.avgOdds}
            value={fmtOdds(clubRow.avgOdds)}
            subtext={`${t.common.minLabel} ${fmtOdds(clubRow.minOdds)} · ${t.common.maxLabel} ${fmtOdds(clubRow.maxOdds)}`}
          />
          <StatCard label={t.kpi.bestWonOdd} value={fmtOdds(clubRow.bestWonOdd)} tone="brand" />
        </section>
      ) : null}

      <section className="space-y-3">
        <h2 className="text-lg font-semibold tracking-tight">
          {t.pages.clubDetail.tippedBySection}
        </h2>
        <DataTable data={tipperRows} columns={tipperColumns} />
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold tracking-tight">{t.pages.clubDetail.tipsSection}</h2>
        <DataTable data={tipRows} columns={clubTipColumns} />
      </section>
    </div>
  );
}
