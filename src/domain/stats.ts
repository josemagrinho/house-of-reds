import {
  isActiveTip,
  type ActiveTip,
  type Dataset,
  type MultipleLetter,
  type SeasonDataset,
} from '../../schema';
import { formatTipLabel, getSeasonDataset, indexMasterData } from './loader';
import {
  calcMoneySummary,
  calcMultipleOutcome,
  calcTipLossFine,
  calcWinRate,
  roundCents,
  type MultipleOutcome,
  type PlayerMoney,
} from './rules';

const MATCH_RESULT_RE = /^\s*(\d+)\s*[-–:]\s*(\d+)\s*$/;

export function parseMatchGoals(
  matchResult: string | null | undefined,
): { home: number; away: number; total: number } | null {
  if (!matchResult) return null;
  const match = MATCH_RESULT_RE.exec(matchResult);
  if (!match) return null;
  const home = Number(match[1]);
  const away = Number(match[2]);
  return { home, away, total: home + away };
}

export interface GlobalStats {
  seasonId: string;
  roundsCount: number;
  settledRoundsCount: number;
  /** All tip slots across rounds, including pushes and no_bet (Decision D-3: 266 in S4). */
  totalTips: number;
  /** Active bets placed, excluding no_bet (Decision D-3: 264 in S4). */
  realBets: number;
  greens: number;
  reds: number;
  pushes: number;
  noBets: number;
  pending: number;
  /** greens / (greens + reds) (Decision D-2). */
  winRate: number | null;
  /** Total goals scored across all active tips with a valid matchResult. */
  totalGoals: number;
  /** Number of active tips with a parsed matchResult. */
  matchesWithGoals: number;
  /** Average goals per match across tips with a parsed matchResult. */
  avgGoalsPerMatch: number | null;
  totalStaked: number;
  totalReturns: number;
  profit: number;
  multiplesWon: number;
  multiplesLost: number;
  multiplesLostByOne: number;
  multiplesPending: number;
  totalLossFines: number;
  /** Paid loss fines (matches sheet's Group bank, §6.6). */
  groupBank: number;
  lateFinesCount: number;
  totalLateFines: number;
  paidLateFinesCount: number;
  paidLateFines: number;
  /** Group bank + paid late fines (§6.6). */
  combinedBank: number;
}

export function computeGlobalStats(seasonDataset: SeasonDataset): GlobalStats {
  const { season, rounds } = seasonDataset;
  const { rules } = season;

  let totalTips = 0;
  let realBets = 0;
  let greens = 0;
  let reds = 0;
  let pushes = 0;
  let noBets = 0;
  let pending = 0;
  let totalGoals = 0;
  let matchesWithGoals = 0;

  let totalStaked = 0;
  let totalReturns = 0;
  let multiplesWon = 0;
  let multiplesLost = 0;
  let multiplesLostByOne = 0;
  let multiplesPending = 0;

  for (const round of rounds) {
    for (const tip of round.tips) {
      totalTips += 1;
      if (!isActiveTip(tip)) {
        noBets += 1;
        continue;
      }
      realBets += 1;
      const parsedGoals = parseMatchGoals(tip.matchResult);
      if (parsedGoals) {
        totalGoals += parsedGoals.total;
        matchesWithGoals += 1;
      }
      if (tip.status === 'won') greens += 1;
      else if (tip.status === 'lost') reds += 1;
      else if (tip.status === 'push') pushes += 1;
      else pending += 1;
    }

    for (const letter of ['A', 'B'] as const) {
      const outcome = calcMultipleOutcome(round, letter, rules);
      totalStaked = roundCents(totalStaked + outcome.stake);
      totalReturns = roundCents(totalReturns + outcome.returnAmount);
      if (outcome.status === 'won') multiplesWon += 1;
      else if (outcome.status === 'lost') {
        multiplesLost += 1;
        if (outcome.lostByOneTip !== null) multiplesLostByOne += 1;
      } else if (outcome.status === 'pending') multiplesPending += 1;
    }
  }

  const money = calcMoneySummary(seasonDataset);

  return {
    seasonId: season.id,
    roundsCount: rounds.length,
    settledRoundsCount: rounds.filter((r) => r.status === 'settled').length,
    totalTips,
    realBets,
    greens,
    reds,
    pushes,
    noBets,
    pending,
    winRate: calcWinRate(greens, reds),
    totalGoals,
    matchesWithGoals,
    avgGoalsPerMatch: matchesWithGoals > 0 ? totalGoals / matchesWithGoals : null,
    totalStaked,
    totalReturns,
    profit: roundCents(totalReturns - totalStaked),
    multiplesWon,
    multiplesLost,
    multiplesLostByOne,
    multiplesPending,
    totalLossFines: money.totalLossFinesOwed,
    groupBank: money.groupBank,
    lateFinesCount: money.totalLateFinesCount,
    totalLateFines: money.totalLateFinesOwed,
    paidLateFinesCount: money.paidLateFinesCount,
    paidLateFines: money.paidLateFines,
    combinedBank: money.combinedBank,
  };
}

export interface LeaderboardRow {
  playerId: string;
  playerName: string;
  playerSlug: string;
  tips: number;
  bets: number;
  won: number;
  lost: number;
  push: number;
  noBet: number;
  pending: number;
  winRate: number | null;
  avgOdds: number | null;
  avgWonOdds: number | null;
  avgLostOdds: number | null;
  /** Highest odds among won tips (null if 0 wins). */
  maxWonOdds: number | null;
  /** Lowest odds among lost tips (null if 0 losses). */
  minLostOdds: number | null;
  /** Product of odds across all won tips (null if 0 wins). */
  wonOddsMultiplier: number | null;
  /** Product of odds across all lost tips (null if 0 losses). */
  lostOddsMultiplier: number | null;
  /** Number of distinct markets across the player's active bets. */
  uniqueMarkets: number;
  /** Number of distinct clubs (home or away) across the player's active bets. */
  uniqueClubs: number;
  /** Number of distinct competitions across the player's active bets. */
  uniqueCompetitions: number;
  /** Total goals scored across the player's games with a valid matchResult. */
  totalGoals: number;
  /** Number of the player's games with a parsed matchResult. */
  matchesWithGoals: number;
  /** Average goals per game across the player's games with a parsed matchResult. */
  avgGoalsPerMatch: number | null;
  finesPaid: number;
  pendingDebt: number;
  lateFinesCount: number;
  lateFinesAmount: number;
  unpaidLateFines: number;
  combinedTotalOwed: number;
  /** Number of multiples where this player's tip was the sole losing leg. */
  multiplesLostByOne: number;
  last5: Array<'won' | 'lost' | 'push'>;
  currentStreak: { type: 'won' | 'lost' | null; length: number };
}

/**
 * Classification / leaderboard (§7.2).
 * Default sort: greens (won) desc, then winRate desc, then bets desc, then playerName asc.
 */
export function computeLeaderboard(dataset: Dataset, seasonId: string): LeaderboardRow[] {
  const master = indexMasterData(dataset);
  const seasonDataset = getSeasonDataset(dataset, seasonId);
  const moneySummary = calcMoneySummary(seasonDataset);
  const moneyByPlayer = new Map(moneySummary.players.map((m) => [m.playerId, m]));

  const lostByOneByPlayer = new Map<string, number>();
  for (const round of seasonDataset.rounds) {
    for (const letter of ['A', 'B'] as const) {
      const outcome = calcMultipleOutcome(round, letter, seasonDataset.season.rules);
      if (outcome.lostByOneTip) {
        const pid = outcome.lostByOneTip.player;
        lostByOneByPlayer.set(pid, (lostByOneByPlayer.get(pid) ?? 0) + 1);
      }
    }
  }

  const rows: LeaderboardRow[] = seasonDataset.season.players.map((playerId) => {
    const player = master.playersById.get(playerId);
    const money = moneyByPlayer.get(playerId);

    let tips = 0;
    let bets = 0;
    let won = 0;
    let lost = 0;
    let push = 0;
    let noBet = 0;
    let pending = 0;
    let oddsSum = 0;
    let wonOddsSum = 0;
    let lostOddsSum = 0;
    let maxWonOdds: number | null = null;
    let minLostOdds: number | null = null;
    let wonOddsProduct = 1;
    let lostOddsProduct = 1;
    let totalGoals = 0;
    let matchesWithGoals = 0;
    const marketsSet = new Set<string>();
    const clubsSet = new Set<string>();
    const competitionsSet = new Set<string>();

    for (const round of seasonDataset.rounds) {
      for (const tip of round.tips) {
        if (tip.player !== playerId) continue;
        tips += 1;
        if (!isActiveTip(tip)) {
          noBet += 1;
          continue;
        }
        bets += 1;
        oddsSum += tip.odds;
        marketsSet.add(tip.market);
        clubsSet.add(tip.home);
        clubsSet.add(tip.away);
        competitionsSet.add(tip.competition);
        const parsedGoals = parseMatchGoals(tip.matchResult);
        if (parsedGoals) {
          totalGoals += parsedGoals.total;
          matchesWithGoals += 1;
        }
        if (tip.status === 'won') {
          won += 1;
          wonOddsSum += tip.odds;
          wonOddsProduct *= tip.odds;
          if (maxWonOdds === null || tip.odds > maxWonOdds) maxWonOdds = tip.odds;
        } else if (tip.status === 'lost') {
          lost += 1;
          lostOddsSum += tip.odds;
          lostOddsProduct *= tip.odds;
          if (minLostOdds === null || tip.odds < minLostOdds) minLostOdds = tip.odds;
        } else if (tip.status === 'push') {
          push += 1;
        } else {
          pending += 1;
        }
      }
    }

    const form = computePlayerFormAndStreaks(seasonDataset, playerId);

    return {
      playerId,
      playerName: player?.name ?? playerId,
      playerSlug: player?.slug ?? playerId,
      tips,
      bets,
      won,
      lost,
      push,
      noBet,
      pending,
      winRate: calcWinRate(won, lost),
      avgOdds: bets > 0 ? oddsSum / bets : null,
      avgWonOdds: won > 0 ? wonOddsSum / won : null,
      avgLostOdds: lost > 0 ? lostOddsSum / lost : null,
      maxWonOdds,
      minLostOdds,
      wonOddsMultiplier: won > 0 ? wonOddsProduct : null,
      lostOddsMultiplier: lost > 0 ? lostOddsProduct : null,
      uniqueMarkets: marketsSet.size,
      uniqueClubs: clubsSet.size,
      uniqueCompetitions: competitionsSet.size,
      totalGoals,
      matchesWithGoals,
      avgGoalsPerMatch: matchesWithGoals > 0 ? totalGoals / matchesWithGoals : null,
      finesPaid: money?.lossFinesPaid ?? 0,
      pendingDebt: money?.pendingDebt ?? 0,
      lateFinesCount: money?.lateFinesCount ?? 0,
      lateFinesAmount: money?.lateFinesOwed ?? 0,
      unpaidLateFines: money?.unpaidLateFines ?? 0,
      combinedTotalOwed: money?.combinedTotalOwed ?? 0,
      multiplesLostByOne: lostByOneByPlayer.get(playerId) ?? 0,
      last5: form.last5,
      currentStreak: form.currentStreak,
    };
  });

  rows.sort((a, b) => {
    if (b.won !== a.won) return b.won - a.won;
    const wrA = a.winRate ?? -1;
    const wrB = b.winRate ?? -1;
    if (wrB !== wrA) return wrB - wrA;
    if (b.bets !== a.bets) return b.bets - a.bets;
    return a.playerName.localeCompare(b.playerName, 'pt');
  });

  return rows;
}

function collectActiveTips(seasonDataset: SeasonDataset, playerId?: string): ActiveTip[] {
  const result: ActiveTip[] = [];
  for (const round of seasonDataset.rounds) {
    for (const tip of round.tips) {
      if (!isActiveTip(tip)) continue;
      if (playerId !== undefined && tip.player !== playerId) continue;
      result.push(tip);
    }
  }
  return result;
}

export interface ClubBreakdownRow {
  teamId: string;
  teamName: string;
  bets: number;
  home: number;
  away: number;
  greens: number;
  reds: number;
  pushes: number;
  winRate: number | null;
  avgOdds: number;
  minOdds: number;
  maxOdds: number;
  bestWonOdd: number | null;
}

/**
 * Club breakdown (§7.3): counts every active tip whose match involves that club (home or away).
 */
export function computeClubBreakdown(
  dataset: Dataset,
  seasonId: string,
  playerId?: string,
): ClubBreakdownRow[] {
  const master = indexMasterData(dataset);
  const seasonDataset = getSeasonDataset(dataset, seasonId);
  const activeTips = collectActiveTips(seasonDataset, playerId);

  const acc = new Map<
    string,
    {
      bets: number;
      home: number;
      away: number;
      greens: number;
      reds: number;
      pushes: number;
      oddsSum: number;
      minOdds: number;
      maxOdds: number;
      bestWonOdd: number | null;
    }
  >();

  function record(teamId: string, side: 'home' | 'away', tip: ActiveTip): void {
    let entry = acc.get(teamId);
    if (!entry) {
      entry = {
        bets: 0,
        home: 0,
        away: 0,
        greens: 0,
        reds: 0,
        pushes: 0,
        oddsSum: 0,
        minOdds: tip.odds,
        maxOdds: tip.odds,
        bestWonOdd: null,
      };
      acc.set(teamId, entry);
    }
    entry.bets += 1;
    if (side === 'home') entry.home += 1;
    else entry.away += 1;
    entry.oddsSum += tip.odds;
    if (tip.odds < entry.minOdds) entry.minOdds = tip.odds;
    if (tip.odds > entry.maxOdds) entry.maxOdds = tip.odds;

    if (tip.status === 'won') {
      entry.greens += 1;
      if (entry.bestWonOdd === null || tip.odds > entry.bestWonOdd) {
        entry.bestWonOdd = tip.odds;
      }
    } else if (tip.status === 'lost') {
      entry.reds += 1;
    } else if (tip.status === 'push') {
      entry.pushes += 1;
    }
  }

  for (const tip of activeTips) {
    record(tip.home, 'home', tip);
    record(tip.away, 'away', tip);
  }

  const rows: ClubBreakdownRow[] = [...acc.entries()].map(([teamId, stats]) => ({
    teamId,
    teamName: master.teamsById.get(teamId)?.name ?? teamId,
    bets: stats.bets,
    home: stats.home,
    away: stats.away,
    greens: stats.greens,
    reds: stats.reds,
    pushes: stats.pushes,
    winRate: calcWinRate(stats.greens, stats.reds),
    avgOdds: stats.oddsSum / stats.bets,
    minOdds: stats.minOdds,
    maxOdds: stats.maxOdds,
    bestWonOdd: stats.bestWonOdd,
  }));

  rows.sort((a, b) => {
    if (b.bets !== a.bets) return b.bets - a.bets;
    if (b.greens !== a.greens) return b.greens - a.greens;
    return a.teamName.localeCompare(b.teamName, 'pt');
  });

  return rows;
}

export interface MarketBreakdownRow {
  marketId: string;
  marketLabel: string;
  bets: number;
  greens: number;
  reds: number;
  pushes: number;
  winRate: number | null;
  avgOdds: number;
  maxOdds: number;
}

export function computeMarketBreakdown(
  dataset: Dataset,
  seasonId: string,
  playerId?: string,
): MarketBreakdownRow[] {
  const master = indexMasterData(dataset);
  const seasonDataset = getSeasonDataset(dataset, seasonId);
  const activeTips = collectActiveTips(seasonDataset, playerId);

  const acc = new Map<
    string,
    { bets: number; greens: number; reds: number; pushes: number; oddsSum: number; maxOdds: number }
  >();

  for (const tip of activeTips) {
    let entry = acc.get(tip.market);
    if (!entry) {
      entry = { bets: 0, greens: 0, reds: 0, pushes: 0, oddsSum: 0, maxOdds: tip.odds };
      acc.set(tip.market, entry);
    }
    entry.bets += 1;
    entry.oddsSum += tip.odds;
    if (tip.odds > entry.maxOdds) entry.maxOdds = tip.odds;
    if (tip.status === 'won') entry.greens += 1;
    else if (tip.status === 'lost') entry.reds += 1;
    else if (tip.status === 'push') entry.pushes += 1;
  }

  const rows: MarketBreakdownRow[] = [...acc.entries()].map(([marketId, stats]) => ({
    marketId,
    marketLabel: master.marketsById.get(marketId)?.label ?? marketId,
    bets: stats.bets,
    greens: stats.greens,
    reds: stats.reds,
    pushes: stats.pushes,
    winRate: calcWinRate(stats.greens, stats.reds),
    avgOdds: stats.oddsSum / stats.bets,
    maxOdds: stats.maxOdds,
  }));

  rows.sort((a, b) => {
    if (b.bets !== a.bets) return b.bets - a.bets;
    if (b.greens !== a.greens) return b.greens - a.greens;
    return a.marketLabel.localeCompare(b.marketLabel, 'pt');
  });

  return rows;
}

export interface CompetitionBreakdownRow {
  competitionId: string;
  competitionName: string;
  country: string;
  bets: number;
  greens: number;
  reds: number;
  pushes: number;
  winRate: number | null;
  avgOdds: number;
}

export function computeCompetitionBreakdown(
  dataset: Dataset,
  seasonId: string,
  playerId?: string,
): CompetitionBreakdownRow[] {
  const master = indexMasterData(dataset);
  const seasonDataset = getSeasonDataset(dataset, seasonId);
  const activeTips = collectActiveTips(seasonDataset, playerId);

  const acc = new Map<
    string,
    { bets: number; greens: number; reds: number; pushes: number; oddsSum: number }
  >();

  for (const tip of activeTips) {
    let entry = acc.get(tip.competition);
    if (!entry) {
      entry = { bets: 0, greens: 0, reds: 0, pushes: 0, oddsSum: 0 };
      acc.set(tip.competition, entry);
    }
    entry.bets += 1;
    entry.oddsSum += tip.odds;
    if (tip.status === 'won') entry.greens += 1;
    else if (tip.status === 'lost') entry.reds += 1;
    else if (tip.status === 'push') entry.pushes += 1;
  }

  const rows: CompetitionBreakdownRow[] = [...acc.entries()].map(([competitionId, stats]) => {
    const comp = master.competitionsById.get(competitionId);
    return {
      competitionId,
      competitionName: comp?.name ?? competitionId,
      country: comp?.country ?? '',
      bets: stats.bets,
      greens: stats.greens,
      reds: stats.reds,
      pushes: stats.pushes,
      winRate: calcWinRate(stats.greens, stats.reds),
      avgOdds: stats.oddsSum / stats.bets,
    };
  });

  rows.sort((a, b) => {
    if (b.bets !== a.bets) return b.bets - a.bets;
    if (b.greens !== a.greens) return b.greens - a.greens;
    return a.competitionName.localeCompare(b.competitionName, 'pt');
  });

  return rows;
}

export interface OddsRangeBucketDef {
  label: string;
  min: number;
  /** Exclusive upper bound, or null for open-ended (3.00+). */
  max: number | null;
}

export const ODDS_RANGES: readonly OddsRangeBucketDef[] = [
  { label: '1.00–1.29', min: 1.0, max: 1.3 },
  { label: '1.30–1.49', min: 1.3, max: 1.5 },
  { label: '1.50–1.69', min: 1.5, max: 1.7 },
  { label: '1.70–1.89', min: 1.7, max: 1.9 },
  { label: '1.90–2.09', min: 1.9, max: 2.1 },
  { label: '2.10–2.99', min: 2.1, max: 3.0 },
  { label: '3.00+', min: 3.0, max: null },
] as const;

export interface OddsRangeBreakdownRow {
  label: string;
  min: number;
  max: number | null;
  bets: number;
  greens: number;
  reds: number;
  pushes: number;
  winRate: number | null;
  avgOdds: number | null;
}

export function computeOddsRangeBreakdown(
  dataset: Dataset,
  seasonId: string,
  playerId?: string,
): OddsRangeBreakdownRow[] {
  const seasonDataset = getSeasonDataset(dataset, seasonId);
  const activeTips = collectActiveTips(seasonDataset, playerId);

  return ODDS_RANGES.map((bucket) => {
    let bets = 0;
    let greens = 0;
    let reds = 0;
    let pushes = 0;
    let oddsSum = 0;

    for (const tip of activeTips) {
      const inLower = tip.odds >= bucket.min;
      const inUpper = bucket.max === null ? true : tip.odds < bucket.max;
      if (!inLower || !inUpper) continue;

      bets += 1;
      oddsSum += tip.odds;
      if (tip.status === 'won') greens += 1;
      else if (tip.status === 'lost') reds += 1;
      else if (tip.status === 'push') pushes += 1;
    }

    return {
      label: bucket.label,
      min: bucket.min,
      max: bucket.max,
      bets,
      greens,
      reds,
      pushes,
      winRate: calcWinRate(greens, reds),
      avgOdds: bets > 0 ? oddsSum / bets : null,
    };
  });
}

export interface RoundBreakdownRow {
  roundNumber: number;
  status: string;
  opensAt: string | null;
  closesAt: string | null;
  tips: number;
  bets: number;
  won: number;
  lost: number;
  push: number;
  noBet: number;
  pending: number;
  winRate: number | null;
  maxOdds: number | null;
  minOdds: number | null;
  avgOdds: number | null;
  uniqueCompetitions: number;
  fines: number;
  lateFinesCount: number;
  lateFinesAmount: number;
  multiples: {
    A: MultipleOutcome;
    B: MultipleOutcome;
  };
}

export function computeRoundBreakdown(dataset: Dataset, seasonId: string): RoundBreakdownRow[] {
  const seasonDataset = getSeasonDataset(dataset, seasonId);
  const { rules } = seasonDataset.season;

  return [...seasonDataset.rounds]
    .sort((a, b) => a.number - b.number)
    .map((round) => {
      let bets = 0;
      let won = 0;
      let lost = 0;
      let push = 0;
      let noBet = 0;
      let pending = 0;
      let oddsSum = 0;
      let minOdds: number | null = null;
      let maxOdds: number | null = null;
      let fines = 0;
      const competitions = new Set<string>();

      for (const tip of round.tips) {
        if (!isActiveTip(tip)) {
          noBet += 1;
          continue;
        }
        bets += 1;
        oddsSum += tip.odds;
        if (minOdds === null || tip.odds < minOdds) minOdds = tip.odds;
        if (maxOdds === null || tip.odds > maxOdds) maxOdds = tip.odds;
        competitions.add(tip.competition);

        if (tip.status === 'won') won += 1;
        else if (tip.status === 'lost') {
          lost += 1;
          fines = roundCents(fines + calcTipLossFine(tip, rules));
        } else if (tip.status === 'push') push += 1;
        else pending += 1;
      }

      const lateFinesCount = round.lateFines.length;

      return {
        roundNumber: round.number,
        status: round.status,
        opensAt: round.opensAt,
        closesAt: round.closesAt,
        tips: round.tips.length,
        bets,
        won,
        lost,
        push,
        noBet,
        pending,
        winRate: calcWinRate(won, lost),
        maxOdds,
        minOdds,
        avgOdds: bets > 0 ? oddsSum / bets : null,
        uniqueCompetitions: competitions.size,
        fines,
        lateFinesCount,
        lateFinesAmount: roundCents(lateFinesCount * rules.lateFine),
        multiples: {
          A: calcMultipleOutcome(round, 'A', rules),
          B: calcMultipleOutcome(round, 'B', rules),
        },
      };
    });
}

export interface PlayerFormAndStreaks {
  /** Last 5 active decided/pushed tips in chronological order (oldest -> newest). */
  last5: Array<'won' | 'lost' | 'push'>;
  currentStreak: {
    type: 'won' | 'lost' | null;
    length: number;
  };
  longestGreenStreak: number;
  longestRedStreak: number;
  winRateSeries: Array<{
    roundNumber: number;
    round: string;
    cumulativeWins: number;
    cumulativeDecided: number;
    winRatePct: number | null;
  }>;
}

/**
 * Computes last-5 form, current & longest green/red streaks, and cumulative win rate over rounds
 * for a single player (plan §7.4).
 */
export function computePlayerFormAndStreaks(
  seasonDataset: SeasonDataset,
  playerId: string,
): PlayerFormAndStreaks {
  const sortedRounds = [...seasonDataset.rounds].sort((a, b) => a.number - b.number);
  const recent: Array<'won' | 'lost' | 'push'> = [];
  let currentType: 'won' | 'lost' | null = null;
  let currentLen = 0;
  let longestGreen = 0;
  let longestRed = 0;
  let cumulativeWins = 0;
  let cumulativeDecided = 0;

  const winRateSeries: PlayerFormAndStreaks['winRateSeries'] = [];

  for (const round of sortedRounds) {
    const tip = round.tips.find((t) => t.player === playerId);
    if (tip && isActiveTip(tip) && tip.status !== 'pending') {
      recent.push(tip.status);

      if (tip.status === 'won' || tip.status === 'lost') {
        cumulativeDecided += 1;
        if (tip.status === 'won') cumulativeWins += 1;

        if (currentType === tip.status) {
          currentLen += 1;
        } else {
          currentType = tip.status;
          currentLen = 1;
        }

        if (currentType === 'won' && currentLen > longestGreen) {
          longestGreen = currentLen;
        } else if (currentType === 'lost' && currentLen > longestRed) {
          longestRed = currentLen;
        }
      }
    }

    const rate = cumulativeDecided > 0 ? (cumulativeWins / cumulativeDecided) * 100 : null;
    winRateSeries.push({
      roundNumber: round.number,
      round: `R${round.number}`,
      cumulativeWins,
      cumulativeDecided,
      winRatePct: rate !== null ? Number(rate.toFixed(1)) : null,
    });
  }

  return {
    last5: recent.slice(-5),
    currentStreak: { type: currentType, length: currentLen },
    longestGreenStreak: longestGreen,
    longestRedStreak: longestRed,
    winRateSeries,
  };
}

export interface GlobalTrendPoint {
  roundNumber: number;
  round: string;
  roundProfit: number;
  cumulativeProfit: number;
  roundWinRatePct: number | null;
  cumulativeWinRatePct: number | null;
}

/**
 * Computes round-by-round and cumulative bankroll (profit) and win rate across rounds (plan §7.4).
 */
export function computeGlobalTrendSeries(seasonDataset: SeasonDataset): GlobalTrendPoint[] {
  const sortedRounds = [...seasonDataset.rounds].sort((a, b) => a.number - b.number);
  const { rules } = seasonDataset.season;

  let cumulativeProfit = 0;
  let cumulativeWins = 0;
  let cumulativeDecided = 0;

  return sortedRounds.map((round) => {
    const mA = calcMultipleOutcome(round, 'A', rules);
    const mB = calcMultipleOutcome(round, 'B', rules);
    const roundProfit = roundCents(mA.profit + mB.profit);
    cumulativeProfit = roundCents(cumulativeProfit + roundProfit);

    let roundWins = 0;
    let roundDecided = 0;
    for (const tip of round.tips) {
      if (!isActiveTip(tip)) continue;
      if (tip.status === 'won') {
        roundWins += 1;
        roundDecided += 1;
      } else if (tip.status === 'lost') {
        roundDecided += 1;
      }
    }

    cumulativeWins += roundWins;
    cumulativeDecided += roundDecided;

    return {
      roundNumber: round.number,
      round: `R${round.number}`,
      roundProfit,
      cumulativeProfit,
      roundWinRatePct:
        roundDecided > 0 ? Number(((roundWins / roundDecided) * 100).toFixed(1)) : null,
      cumulativeWinRatePct:
        cumulativeDecided > 0
          ? Number(((cumulativeWins / cumulativeDecided) * 100).toFixed(1))
          : null,
    };
  });
}

export interface MultipleLostByOneItem {
  roundNumber: number;
  letter: MultipleLetter;
  playerId: string;
  playerName: string;
  playerSlug: string;
  competitionId: string;
  competitionName: string;
  homeId: string;
  homeName: string;
  awayId: string;
  awayName: string;
  tipLabel: string;
  note: string | null;
  matchResult: string | null;
  matchUrl: string | null;
  tipOdds: number;
  multipleOdds: number;
  potentialReturn: number;
  wonLegs: number;
  pushLegs: number;
  noBetLegs: number;
}

export interface MultipleLostByOnePlayerSummary {
  playerId: string;
  playerName: string;
  playerSlug: string;
  count: number;
  totalPotentialReturn: number;
  avgTipOdds: number;
  multiples: Array<{ roundNumber: number; letter: MultipleLetter }>;
}

export interface MultiplesLostByOneSummary {
  total: number;
  multiplesLost: number;
  totalPotentialReturn: number;
  byPlayer: MultipleLostByOnePlayerSummary[];
  items: MultipleLostByOneItem[];
}

/**
 * Computes all settled multiples lost by exactly one game, along with the per-player breakdown
 * of who submitted that sole losing tip.
 */
export function computeMultiplesLostByOne(
  dataset: Dataset,
  seasonId: string,
): MultiplesLostByOneSummary {
  const master = indexMasterData(dataset);
  const seasonDataset = getSeasonDataset(dataset, seasonId);
  const { rules } = seasonDataset.season;
  const sortedRounds = [...seasonDataset.rounds].sort((a, b) => a.number - b.number);

  let multiplesLost = 0;
  let totalPotentialReturn = 0;
  const items: MultipleLostByOneItem[] = [];
  const byPlayerMap = new Map<
    string,
    {
      count: number;
      totalPotentialReturn: number;
      oddsSum: number;
      multiples: Array<{ roundNumber: number; letter: MultipleLetter }>;
    }
  >();

  for (const round of sortedRounds) {
    for (const letter of ['A', 'B'] as const) {
      const outcome = calcMultipleOutcome(round, letter, rules);
      if (outcome.status === 'lost') {
        multiplesLost += 1;
      }
      const tip = outcome.lostByOneTip;
      if (!tip) continue;

      const player = master.playersById.get(tip.player);
      const potentialReturn = roundCents(outcome.stake * outcome.effectiveOdds);
      totalPotentialReturn = roundCents(totalPotentialReturn + potentialReturn);

      let wonLegs = 0;
      let pushLegs = 0;
      let noBetLegs = 0;
      for (const leg of outcome.tips) {
        if (!isActiveTip(leg)) noBetLegs += 1;
        else if (leg.status === 'won') wonLegs += 1;
        else if (leg.status === 'push') pushLegs += 1;
      }

      items.push({
        roundNumber: round.number,
        letter,
        playerId: tip.player,
        playerName: player?.name ?? tip.player,
        playerSlug: player?.slug ?? tip.player,
        competitionId: tip.competition,
        competitionName: master.competitionsById.get(tip.competition)?.name ?? tip.competition,
        homeId: tip.home,
        homeName: master.teamsById.get(tip.home)?.name ?? tip.home,
        awayId: tip.away,
        awayName: master.teamsById.get(tip.away)?.name ?? tip.away,
        tipLabel: formatTipLabel(tip, master.marketsById),
        note: tip.note,
        matchResult: tip.matchResult ?? null,
        matchUrl: tip.matchUrl ?? null,
        tipOdds: tip.odds,
        multipleOdds: outcome.effectiveOdds,
        potentialReturn,
        wonLegs,
        pushLegs,
        noBetLegs,
      });

      let entry = byPlayerMap.get(tip.player);
      if (!entry) {
        entry = {
          count: 0,
          totalPotentialReturn: 0,
          oddsSum: 0,
          multiples: [],
        };
        byPlayerMap.set(tip.player, entry);
      }
      entry.count += 1;
      entry.totalPotentialReturn = roundCents(entry.totalPotentialReturn + potentialReturn);
      entry.oddsSum += tip.odds;
      entry.multiples.push({ roundNumber: round.number, letter });
    }
  }

  const byPlayer: MultipleLostByOnePlayerSummary[] = [...byPlayerMap.entries()].map(
    ([playerId, entry]) => {
      const player = master.playersById.get(playerId);
      return {
        playerId,
        playerName: player?.name ?? playerId,
        playerSlug: player?.slug ?? playerId,
        count: entry.count,
        totalPotentialReturn: entry.totalPotentialReturn,
        avgTipOdds: entry.oddsSum / entry.count,
        multiples: entry.multiples,
      };
    },
  );

  byPlayer.sort((a, b) => {
    if (b.count !== a.count) return b.count - a.count;
    if (b.totalPotentialReturn !== a.totalPotentialReturn) {
      return b.totalPotentialReturn - a.totalPotentialReturn;
    }
    return a.playerName.localeCompare(b.playerName, 'pt');
  });

  items.sort((a, b) => {
    if (b.roundNumber !== a.roundNumber) return b.roundNumber - a.roundNumber;
    return a.letter.localeCompare(b.letter);
  });

  return {
    total: items.length,
    multiplesLost,
    totalPotentialReturn,
    byPlayer,
    items,
  };
}

export interface PlayerLostByOneStats {
  count: number;
  totalGroupCount: number;
  totalPotentialReturn: number;
  items: MultipleLostByOneItem[];
}

export interface PlayerStatsBundle {
  summary: LeaderboardRow;
  money: PlayerMoney;
  form: PlayerFormAndStreaks;
  lostByOne: PlayerLostByOneStats;
  clubs: ClubBreakdownRow[];
  markets: MarketBreakdownRow[];
  competitions: CompetitionBreakdownRow[];
  oddsRanges: OddsRangeBreakdownRow[];
}

export function computePlayerStats(
  dataset: Dataset,
  seasonId: string,
  playerId: string,
): PlayerStatsBundle {
  const leaderboard = computeLeaderboard(dataset, seasonId);
  const summary = leaderboard.find((row) => row.playerId === playerId);
  if (!summary) {
    throw new Error(`Player "${playerId}" not found in season "${seasonId}"`);
  }

  const seasonDataset = getSeasonDataset(dataset, seasonId);
  const moneySummary = calcMoneySummary(seasonDataset);
  const money = moneySummary.players.find((m) => m.playerId === playerId);
  if (!money) {
    throw new Error(`Money summary for player "${playerId}" not found in season "${seasonId}"`);
  }

  const allLostByOne = computeMultiplesLostByOne(dataset, seasonId);
  const playerLostByOneItems = allLostByOne.items.filter((item) => item.playerId === playerId);
  const playerLostByOneReturn = playerLostByOneItems.reduce(
    (acc, item) => roundCents(acc + item.potentialReturn),
    0,
  );

  return {
    summary,
    money,
    form: computePlayerFormAndStreaks(seasonDataset, playerId),
    lostByOne: {
      count: playerLostByOneItems.length,
      totalGroupCount: allLostByOne.total,
      totalPotentialReturn: playerLostByOneReturn,
      items: playerLostByOneItems,
    },
    clubs: computeClubBreakdown(dataset, seasonId, playerId),
    markets: computeMarketBreakdown(dataset, seasonId, playerId),
    competitions: computeCompetitionBreakdown(dataset, seasonId, playerId),
    oddsRanges: computeOddsRangeBreakdown(dataset, seasonId, playerId),
  };
}
