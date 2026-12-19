import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { createColumnHelper } from '@tanstack/react-table';
import { isActiveTip } from '../../schema';
import { DataTable } from '@/components/DataTable';
import { ErrorState, LoadingState, PageHeader } from '@/components/PageState';
import { StatusBadge, MatchResultCell } from '@/components/StatusBadge';
import { Button } from '@/components/ui/button';
import { useDataset } from '@/data';
import { formatTipLabel, indexMasterData } from '@/domain';
import { useT, type Translations } from '@/i18n';
import { fmtOdds } from '@/lib/format';

interface ExplorerTipRow {
  roundNumber: number;
  multiple: 'A' | 'B';
  playerId: string;
  playerName: string;
  playerSlug: string;
  competitionId: string | null;
  competitionName: string;
  homeId: string | null;
  homeName: string | null;
  awayId: string | null;
  awayName: string | null;
  marketId: string | null;
  tipLabel: string;
  note: string | null;
  matchResult: string | null;
  matchUrl: string | null;
  odds: number | null;
  status: 'won' | 'lost' | 'push' | 'no_bet' | 'pending';
}

const helper = createColumnHelper<ExplorerTipRow>();
function getColumns(t: Translations) {
  return [
    helper.accessor('roundNumber', {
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
    helper.accessor('multiple', { header: t.columns.multiple }),
    helper.accessor('playerName', {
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
    helper.accessor('competitionName', {
      header: t.columns.competition,
      cell: (info) => <span className="text-muted-foreground">{info.getValue() || '—'}</span>,
    }),
    helper.display({
      id: 'match',
      header: t.columns.match,
      cell: ({ row }) => {
        const r = row.original;
        if (!r.homeId || !r.awayId) return <span className="text-muted-foreground">—</span>;
        return (
          <span>
            <Link to={`/clubs/${r.homeId}`} className="hover:text-primary hover:underline">
              {r.homeName}
            </Link>
            {` ${t.common.vs} `}
            <Link to={`/clubs/${r.awayId}`} className="hover:text-primary hover:underline">
              {r.awayName}
            </Link>
          </span>
        );
      },
    }),
    helper.display({
      id: 'matchResult',
      header: t.columns.result,
      cell: ({ row }) => (
        <MatchResultCell matchResult={row.original.matchResult} matchUrl={row.original.matchUrl} />
      ),
      enableSorting: false,
    }),
    helper.accessor('tipLabel', {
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
    helper.accessor('odds', {
      header: t.columns.odds,
      cell: (info) => <span className="font-semibold">{fmtOdds(info.getValue())}</span>,
    }),
    helper.accessor('status', {
      header: t.columns.status,
      cell: (info) => <StatusBadge status={info.getValue()} />,
    }),
  ];
}

export function TipsPage() {
  const t = useT();
  const { dataset, season, isLoading, error } = useDataset();
  const columns = useMemo(() => getColumns(t), [t]);

  const [roundFilter, setRoundFilter] = useState('');
  const [playerFilter, setPlayerFilter] = useState('');
  const [clubFilter, setClubFilter] = useState('');
  const [competitionFilter, setCompetitionFilter] = useState('');
  const [marketFilter, setMarketFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [minOdds, setMinOdds] = useState('');
  const [maxOdds, setMaxOdds] = useState('');

  const allRows = useMemo<ExplorerTipRow[]>(() => {
    if (!dataset || !season) return [];
    const master = indexMasterData(dataset);
    const out: ExplorerTipRow[] = [];

    for (const round of [...season.rounds].sort((a, b) => b.number - a.number)) {
      for (const tip of round.tips) {
        const player = master.playersById.get(tip.player);
        if (!isActiveTip(tip)) {
          out.push({
            roundNumber: round.number,
            multiple: tip.multiple,
            playerId: tip.player,
            playerName: player?.name ?? tip.player,
            playerSlug: player?.slug ?? tip.player,
            competitionId: null,
            competitionName: '',
            homeId: null,
            homeName: null,
            awayId: null,
            awayName: null,
            marketId: null,
            tipLabel: t.common.noBet,
            note: tip.note ?? null,
            matchResult: null,
            matchUrl: null,
            odds: null,
            status: 'no_bet',
          });
          continue;
        }
        out.push({
          roundNumber: round.number,
          multiple: tip.multiple,
          playerId: tip.player,
          playerName: player?.name ?? tip.player,
          playerSlug: player?.slug ?? tip.player,
          competitionId: tip.competition,
          competitionName: master.competitionsById.get(tip.competition)?.name ?? tip.competition,
          homeId: tip.home,
          homeName: master.teamsById.get(tip.home)?.name ?? tip.home,
          awayId: tip.away,
          awayName: master.teamsById.get(tip.away)?.name ?? tip.away,
          marketId: tip.market,
          tipLabel: formatTipLabel(tip, master.marketsById),
          note: tip.note,
          matchResult: tip.matchResult ?? null,
          matchUrl: tip.matchUrl ?? null,
          odds: tip.odds,
          status: tip.status,
        });
      }
    }
    return out;
  }, [dataset, season, t.common.noBet]);

  const filteredRows = useMemo(() => {
    const minVal = minOdds.trim() ? Number(minOdds) : null;
    const maxVal = maxOdds.trim() ? Number(maxOdds) : null;

    return allRows.filter((r) => {
      if (roundFilter && String(r.roundNumber) !== roundFilter) return false;
      if (playerFilter && r.playerId !== playerFilter) return false;
      if (clubFilter && r.homeId !== clubFilter && r.awayId !== clubFilter) return false;
      if (competitionFilter && r.competitionId !== competitionFilter) return false;
      if (marketFilter && r.marketId !== marketFilter) return false;
      if (statusFilter && r.status !== statusFilter) return false;
      if (minVal !== null && Number.isFinite(minVal) && (r.odds === null || r.odds < minVal)) {
        return false;
      }
      if (maxVal !== null && Number.isFinite(maxVal) && (r.odds === null || r.odds > maxVal)) {
        return false;
      }
      return true;
    });
  }, [
    allRows,
    roundFilter,
    playerFilter,
    clubFilter,
    competitionFilter,
    marketFilter,
    statusFilter,
    minOdds,
    maxOdds,
  ]);

  if (isLoading) return <LoadingState />;
  if (error) return <ErrorState error={error} />;
  if (!dataset || !season) return null;

  const hasFilters = Boolean(
    roundFilter ||
    playerFilter ||
    clubFilter ||
    competitionFilter ||
    marketFilter ||
    statusFilter ||
    minOdds ||
    maxOdds,
  );

  function resetAll() {
    setRoundFilter('');
    setPlayerFilter('');
    setClubFilter('');
    setCompetitionFilter('');
    setMarketFilter('');
    setStatusFilter('');
    setMinOdds('');
    setMaxOdds('');
  }

  const selectClass =
    'h-9 w-full rounded-md border border-input bg-background px-2.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring';

  return (
    <div className="space-y-6">
      <PageHeader title={t.pages.tips.title} subtitle={t.pages.tips.subtitle} />

      <div className="space-y-3 rounded-lg border border-border bg-card p-4 shadow-xs">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <label className="space-y-1 text-xs font-medium text-muted-foreground">
            <span>{t.pages.tips.filterRound}</span>
            <select
              value={roundFilter}
              onChange={(e) => setRoundFilter(e.target.value)}
              className={selectClass}
            >
              <option value="">{t.common.all}</option>
              {[...season.season.rounds].reverse().map((r) => (
                <option key={r} value={String(r)}>
                  {t.common.roundPrefix} {r}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1 text-xs font-medium text-muted-foreground">
            <span>{t.pages.tips.filterPlayer}</span>
            <select
              value={playerFilter}
              onChange={(e) => setPlayerFilter(e.target.value)}
              className={selectClass}
            >
              <option value="">{t.common.all}</option>
              {[...dataset.players.players]
                .sort((a, b) => a.name.localeCompare(b.name, 'pt'))
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
            </select>
          </label>

          <label className="space-y-1 text-xs font-medium text-muted-foreground">
            <span>{t.pages.tips.filterClub}</span>
            <select
              value={clubFilter}
              onChange={(e) => setClubFilter(e.target.value)}
              className={selectClass}
            >
              <option value="">{t.common.all}</option>
              {dataset.teams.teams.map((tm) => (
                <option key={tm.id} value={tm.id}>
                  {tm.name}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1 text-xs font-medium text-muted-foreground">
            <span>{t.pages.tips.filterCompetition}</span>
            <select
              value={competitionFilter}
              onChange={(e) => setCompetitionFilter(e.target.value)}
              className={selectClass}
            >
              <option value="">{t.common.all}</option>
              {dataset.competitions.competitions.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1 text-xs font-medium text-muted-foreground">
            <span>{t.pages.tips.filterMarket}</span>
            <select
              value={marketFilter}
              onChange={(e) => setMarketFilter(e.target.value)}
              className={selectClass}
            >
              <option value="">{t.common.all}</option>
              {dataset.markets.markets.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1 text-xs font-medium text-muted-foreground">
            <span>{t.pages.tips.filterStatus}</span>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className={selectClass}
            >
              <option value="">{t.common.all}</option>
              <option value="won">{t.status.won}</option>
              <option value="lost">{t.status.lost}</option>
              <option value="push">{t.status.push}</option>
              <option value="no_bet">{t.status.no_bet}</option>
              <option value="pending">{t.status.pending}</option>
            </select>
          </label>

          <label className="space-y-1 text-xs font-medium text-muted-foreground">
            <span>{t.pages.tips.filterMinOdds}</span>
            <input
              type="number"
              step="0.05"
              min="1"
              value={minOdds}
              onChange={(e) => setMinOdds(e.target.value)}
              placeholder={t.pages.tips.minOddsPlaceholder}
              className={selectClass}
            />
          </label>

          <label className="space-y-1 text-xs font-medium text-muted-foreground">
            <span>{t.pages.tips.filterMaxOdds}</span>
            <input
              type="number"
              step="0.05"
              min="1"
              value={maxOdds}
              onChange={(e) => setMaxOdds(e.target.value)}
              placeholder={t.pages.tips.maxOddsPlaceholder}
              className={selectClass}
            />
          </label>
        </div>

        <div className="flex items-center justify-between pt-1 text-xs text-muted-foreground">
          <span>
            {t.pages.tips.showingCount}{' '}
            <strong className="text-foreground">{filteredRows.length}</strong>{' '}
            {t.pages.tips.ofCount} {allRows.length}
          </span>
          {hasFilters ? (
            <Button variant="outline" size="sm" onClick={resetAll}>
              {t.common.resetFilters}
            </Button>
          ) : null}
        </div>
      </div>

      <DataTable
        data={filteredRows}
        columns={columns}
        searchable
        searchPlaceholder={t.pages.tips.searchPlaceholder}
      />
    </div>
  );
}
