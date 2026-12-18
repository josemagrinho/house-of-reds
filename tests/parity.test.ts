import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  calcMoneySummary,
  computeClubBreakdown,
  computeCompetitionBreakdown,
  computeGlobalStats,
  computeLeaderboard,
  computeMarketBreakdown,
  computeOddsRangeBreakdown,
  computePlayerStats,
  computeRoundBreakdown,
  getSeasonDataset,
  roundCents,
} from '../src/domain';
import { loadAndValidateDataDir } from '../scripts/validate';

describe('Season 4 parity via src/domain stats engine (plan §12)', () => {
  const dataDir = resolve(import.meta.dirname, '..', 'data');
  const { dataset, errors, warnings } = loadAndValidateDataDir(dataDir);

  it('passes full schema and invariant validation with 0 errors', () => {
    expect(errors).toEqual([]);
    expect(warnings).toEqual([]);
    expect(dataset).not.toBeNull();
  });

  const fullS4 = getSeasonDataset(dataset!, 's4');
  // Slice to Rounds 1–19 (the imported Season 4 workbook baseline) so parity tests
  // remain stable as new rounds (Round 20+) are added live via the Admin UI.
  const s4 = {
    season: {
      ...fullS4.season,
      rounds: fullS4.season.rounds.filter((n) => n <= 19),
    },
    rounds: fullS4.rounds.filter((r) => r.number <= 19),
    payments: {
      payments: fullS4.payments.payments.filter((p) => p.round <= 19),
    },
  };
  const workbookDataset = {
    ...dataset!,
    seasons: dataset!.seasons.map((s) => (s.season.id === 's4' ? s4 : s)),
  };

  const globalStats = computeGlobalStats(s4);
  const leaderboard = computeLeaderboard(workbookDataset, 's4');
  const money = calcMoneySummary(s4);
  const rounds = computeRoundBreakdown(workbookDataset, 's4');
  const clubs = computeClubBreakdown(workbookDataset, 's4');
  const markets = computeMarketBreakdown(workbookDataset, 's4');
  const competitions = computeCompetitionBreakdown(workbookDataset, 's4');
  const oddsRanges = computeOddsRangeBreakdown(workbookDataset, 's4');

  it('matches global tips, real bets, greens, reds, pushes, no-bets, and win rate (D-2, D-3)', () => {
    expect(globalStats.roundsCount).toBe(19);
    expect(globalStats.settledRoundsCount).toBe(19);
    expect(globalStats.totalTips).toBe(266);
    expect(globalStats.realBets).toBe(264);
    expect(globalStats.greens).toBe(162);
    expect(globalStats.reds).toBe(99);
    expect(globalStats.pushes).toBe(3);
    expect(globalStats.noBets).toBe(2);
    expect(globalStats.winRate).toBeCloseTo(162 / 261, 6);
    expect(Number(((globalStats.winRate ?? 0) * 100).toFixed(1))).toBe(62.1);
  });

  it('matches Multiple 1A booster override (D-5) and total staked / returns / profit', () => {
    const round1 = rounds.find((r) => r.roundNumber === 1)!;
    expect(roundCents(round1.multiples.A.rawOdds)).toBe(17.26);
    expect(round1.multiples.A.effectiveOdds).toBe(19.49);
    expect(round1.multiples.A.isOverridden).toBe(true);

    expect(globalStats.totalStaked).toBe(532);
    expect(globalStats.totalReturns).toBe(1620.43);
    expect(globalStats.profit).toBe(1088.43);
  });

  it('matches total loss fines, paid loss fines (group bank), late fines, and combined bank', () => {
    expect(globalStats.totalLossFines).toBe(664.15);
    expect(globalStats.groupBank).toBe(585.3);
    expect(globalStats.lateFinesCount).toBe(3);
    expect(globalStats.totalLateFines).toBe(15);
    expect(globalStats.paidLateFinesCount).toBe(1);
    expect(globalStats.paidLateFines).toBe(5);
    expect(globalStats.combinedBank).toBe(590.3);

    expect(money.groupBank).toBe(585.3);
    expect(money.paidLateFines).toBe(5);
    expect(money.combinedBank).toBe(590.3);
  });

  it('matches Sporting CP club breakdown', () => {
    const sporting = clubs.find((c) => c.teamId === 'sporting-cp')!;
    expect(sporting.bets).toBe(17);
    expect(sporting.home).toBe(9);
    expect(sporting.away).toBe(8);
    expect(sporting.greens).toBe(8);
    expect(sporting.reds).toBe(9);
  });

  it('matches Round 1 breakdown and 19 rounds × 14 tips', () => {
    expect(rounds).toHaveLength(19);
    for (const round of rounds) {
      expect(round.status).toBe('settled');
      expect(round.tips).toBe(14);
    }

    const round1 = rounds.find((r) => r.roundNumber === 1)!;
    expect(round1.tips).toBe(14);
    expect(round1.won).toBe(11);
    expect(round1.lost).toBe(3);
    expect(round1.fines).toBe(15);
  });

  it('matches pending debt (unpaid fees + unpaid loss fines) for benchmark players', () => {
    const byId = new Map(leaderboard.map((r) => [r.playerId, r]));
    expect(byId.get('ricardo-pe-leve')?.pendingDebt).toBe(4);
    expect(byId.get('joao-facas')?.pendingDebt).toBe(17.25);
    expect(byId.get('filipe-galveias')?.pendingDebt).toBe(19.6);
    expect(byId.get('miguel-fradinho')?.pendingDebt).toBe(14);

    // Late fines tracked separately and combined (D-6)
    const jose = computePlayerStats(workbookDataset, 's4', 'jose-magrinho');
    expect(jose.money.unpaidLateFines).toBe(5);
    expect(jose.money.combinedTotalOwed).toBe(roundCents(jose.money.pendingDebt + 5));
  });

  it('keeps breakdown totals consistent with global realBets (264)', () => {
    const marketBets = markets.reduce((acc, m) => acc + m.bets, 0);
    const compBets = competitions.reduce((acc, c) => acc + c.bets, 0);
    const oddsRangeBets = oddsRanges.reduce((acc, o) => acc + o.bets, 0);
    const clubSides = clubs.reduce((acc, c) => acc + c.bets, 0);
    const lbBets = leaderboard.reduce((acc, p) => acc + p.bets, 0);
    const lbTips = leaderboard.reduce((acc, p) => acc + p.tips, 0);

    expect(marketBets).toBe(264);
    expect(compBets).toBe(264);
    expect(oddsRangeBets).toBe(264);
    expect(clubSides).toBe(264 * 2); // each active tip involves 1 home + 1 away club
    expect(lbBets).toBe(264);
    expect(lbTips).toBe(266);
  });
});
