import { Link } from 'react-router-dom';
import { createColumnHelper } from '@tanstack/react-table';
import type {
  ClubBreakdownRow,
  CompetitionBreakdownRow,
  LeaderboardRow,
  MarketBreakdownRow,
  OddsRangeBreakdownRow,
} from '@/domain';
import { t } from '@/i18n';
import { fmtEur, fmtMultiplier, fmtOdds, fmtPct } from '@/lib/format';
import { FormPills, StreakBadge } from './FormPills';

const lbHelper = createColumnHelper<LeaderboardRow>();
export const leaderboardColumns = [
  lbHelper.display({
    id: 'rank',
    header: t.columns.rank,
    cell: ({ row }) => <span className="text-muted-foreground">{row.index + 1}</span>,
    enableSorting: false,
  }),
  lbHelper.accessor('playerName', {
    header: t.columns.player,
    cell: (info) => (
      <Link
        to={`/players/${info.row.original.playerSlug}`}
        className="font-medium text-foreground hover:text-primary hover:underline"
      >
        {info.getValue()}
      </Link>
    ),
  }),
  lbHelper.accessor('bets', {
    header: t.columns.bets,
  }),
  lbHelper.accessor('won', {
    header: t.columns.won,
    cell: (info) => (
      <span className="font-semibold text-emerald-600 dark:text-emerald-400">
        {info.getValue()}
      </span>
    ),
  }),
  lbHelper.accessor('lost', {
    header: t.columns.lost,
    cell: (info) => (
      <span className="font-semibold text-red-600 dark:text-red-400">{info.getValue()}</span>
    ),
  }),
  lbHelper.accessor('push', {
    header: t.columns.push,
    cell: (info) => <span className="text-muted-foreground">{info.getValue()}</span>,
  }),
  lbHelper.accessor('noBet', {
    header: t.columns.noBet,
    cell: (info) => <span className="text-muted-foreground">{info.getValue()}</span>,
  }),
  lbHelper.accessor('winRate', {
    header: t.columns.winRate,
    cell: (info) => <span className="font-medium">{fmtPct(info.getValue())}</span>,
    sortUndefined: 'last',
  }),
  lbHelper.display({
    id: 'form',
    header: 'Last 5',
    cell: ({ row }) => <FormPills form={row.original.last5} />,
    enableSorting: false,
  }),
  lbHelper.display({
    id: 'streak',
    header: 'Streak',
    cell: ({ row }) => <StreakBadge streak={row.original.currentStreak} />,
    enableSorting: false,
  }),
  lbHelper.accessor('avgOdds', {
    header: t.columns.avgOdds,
    cell: (info) => fmtOdds(info.getValue()),
  }),
  lbHelper.accessor('avgWonOdds', {
    header: t.columns.avgWonOdds,
    cell: (info) => fmtOdds(info.getValue()),
  }),
  lbHelper.accessor('wonOddsMultiplier', {
    header: t.columns.wonMultiplier,
    cell: (info) => fmtMultiplier(info.getValue()),
  }),
  lbHelper.accessor('finesPaid', {
    header: t.columns.finesPaid,
    cell: (info) => fmtEur(info.getValue()),
  }),
  lbHelper.accessor('pendingDebt', {
    header: t.columns.pendingDebt,
    cell: (info) => (
      <span
        className={
          info.getValue() > 0
            ? 'font-medium text-amber-600 dark:text-amber-400'
            : 'text-muted-foreground'
        }
      >
        {fmtEur(info.getValue())}
      </span>
    ),
  }),
  lbHelper.accessor('combinedTotalOwed', {
    header: t.columns.combinedOwed,
    cell: (info) => (
      <span
        className={
          info.getValue() > 0
            ? 'font-semibold text-red-600 dark:text-red-400'
            : 'text-muted-foreground'
        }
      >
        {fmtEur(info.getValue())}
      </span>
    ),
  }),
];

const clubHelper = createColumnHelper<ClubBreakdownRow>();
export const clubColumns = [
  clubHelper.accessor('teamName', {
    header: t.columns.club,
    cell: (info) => (
      <Link
        to={`/clubs/${info.row.original.teamId}`}
        className="font-medium text-foreground hover:text-primary hover:underline"
      >
        {info.getValue()}
      </Link>
    ),
  }),
  clubHelper.accessor('bets', { header: t.columns.bets }),
  clubHelper.accessor('home', { header: t.columns.home }),
  clubHelper.accessor('away', { header: t.columns.away }),
  clubHelper.accessor('greens', {
    header: t.columns.greens,
    cell: (info) => (
      <span className="font-semibold text-emerald-600 dark:text-emerald-400">
        {info.getValue()}
      </span>
    ),
  }),
  clubHelper.accessor('reds', {
    header: t.columns.reds,
    cell: (info) => (
      <span className="font-semibold text-red-600 dark:text-red-400">{info.getValue()}</span>
    ),
  }),
  clubHelper.accessor('winRate', {
    header: t.columns.winRate,
    cell: (info) => fmtPct(info.getValue()),
  }),
  clubHelper.accessor('avgOdds', {
    header: t.columns.avgOdds,
    cell: (info) => fmtOdds(info.getValue()),
  }),
  clubHelper.accessor('minOdds', {
    header: t.columns.minOdds,
    cell: (info) => fmtOdds(info.getValue()),
  }),
  clubHelper.accessor('maxOdds', {
    header: t.columns.maxOdds,
    cell: (info) => fmtOdds(info.getValue()),
  }),
  clubHelper.accessor('bestWonOdd', {
    header: t.columns.bestWonOdd,
    cell: (info) => fmtOdds(info.getValue()),
  }),
];

const marketHelper = createColumnHelper<MarketBreakdownRow>();
export const marketColumns = [
  marketHelper.accessor('marketLabel', {
    header: t.columns.market,
    cell: (info) => <span className="font-medium">{info.getValue()}</span>,
  }),
  marketHelper.accessor('bets', { header: t.columns.bets }),
  marketHelper.accessor('greens', {
    header: t.columns.greens,
    cell: (info) => (
      <span className="font-semibold text-emerald-600 dark:text-emerald-400">
        {info.getValue()}
      </span>
    ),
  }),
  marketHelper.accessor('reds', {
    header: t.columns.reds,
    cell: (info) => (
      <span className="font-semibold text-red-600 dark:text-red-400">{info.getValue()}</span>
    ),
  }),
  marketHelper.accessor('winRate', {
    header: t.columns.winRate,
    cell: (info) => fmtPct(info.getValue()),
  }),
  marketHelper.accessor('avgOdds', {
    header: t.columns.avgOdds,
    cell: (info) => fmtOdds(info.getValue()),
  }),
  marketHelper.accessor('maxOdds', {
    header: t.columns.maxOdds,
    cell: (info) => fmtOdds(info.getValue()),
  }),
];

const compHelper = createColumnHelper<CompetitionBreakdownRow>();
export const competitionColumns = [
  compHelper.accessor('competitionName', {
    header: t.columns.competition,
    cell: (info) => <span className="font-medium">{info.getValue()}</span>,
  }),
  compHelper.accessor('country', {
    header: t.columns.country,
    cell: (info) => <span className="text-muted-foreground">{info.getValue()}</span>,
  }),
  compHelper.accessor('bets', { header: t.columns.bets }),
  compHelper.accessor('greens', {
    header: t.columns.greens,
    cell: (info) => (
      <span className="font-semibold text-emerald-600 dark:text-emerald-400">
        {info.getValue()}
      </span>
    ),
  }),
  compHelper.accessor('reds', {
    header: t.columns.reds,
    cell: (info) => (
      <span className="font-semibold text-red-600 dark:text-red-400">{info.getValue()}</span>
    ),
  }),
  compHelper.accessor('winRate', {
    header: t.columns.winRate,
    cell: (info) => fmtPct(info.getValue()),
  }),
  compHelper.accessor('avgOdds', {
    header: t.columns.avgOdds,
    cell: (info) => fmtOdds(info.getValue()),
  }),
];

const oddsRangeHelper = createColumnHelper<OddsRangeBreakdownRow>();
export const oddsRangeColumns = [
  oddsRangeHelper.accessor('label', {
    header: t.columns.oddsRange,
    cell: (info) => <span className="font-medium">{info.getValue()}</span>,
    enableSorting: false,
  }),
  oddsRangeHelper.accessor('bets', { header: t.columns.bets }),
  oddsRangeHelper.accessor('greens', {
    header: t.columns.greens,
    cell: (info) => (
      <span className="font-semibold text-emerald-600 dark:text-emerald-400">
        {info.getValue()}
      </span>
    ),
  }),
  oddsRangeHelper.accessor('reds', {
    header: t.columns.reds,
    cell: (info) => (
      <span className="font-semibold text-red-600 dark:text-red-400">{info.getValue()}</span>
    ),
  }),
  oddsRangeHelper.accessor('winRate', {
    header: t.columns.winRate,
    cell: (info) => fmtPct(info.getValue()),
  }),
  oddsRangeHelper.accessor('avgOdds', {
    header: t.columns.avgOdds,
    cell: (info) => fmtOdds(info.getValue()),
  }),
];
