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

  it('matches total loss fines, late fines, and payment bank invariants', () => {
    // Immutable Round 1–19 totals from settled rounds
    expect(globalStats.totalLossFines).toBe(664.15);
    expect(globalStats.lateFinesCount).toBe(3);
    expect(globalStats.totalLateFines).toBe(15);

    // Live payment-derived invariants (must hold as players pay off debts in Admin UI)
    expect(globalStats.groupBank).toBe(money.groupBank);
    expect(globalStats.groupBank).toBeGreaterThanOrEqual(0);
    expect(globalStats.groupBank).toBeLessThanOrEqual(globalStats.totalLossFines);
    expect(globalStats.paidLateFines).toBe(money.paidLateFines);
    expect(globalStats.paidLateFines).toBe(
      globalStats.paidLateFinesCount * s4.season.rules.lateFine,
    );
    expect(globalStats.combinedBank).toBe(money.combinedBank);
    expect(globalStats.combinedBank).toBe(
      roundCents(globalStats.groupBank + globalStats.paidLateFines),
    );

    // Deterministic bank math on an explicit in-memory payments fixture (independent of live payments.json)
    const samplePayments = [
      // Round 1 has 3 lost tips totaling €15.00 in loss fines
      ...s4.rounds
        .find((r) => r.number === 1)!
        .tips.filter((t) => t.status === 'lost')
        .map((t) => ({
          player: t.player,
          round: 1,
          kind: 'fine' as const,
          paidAt: '2026-12-21',
        })),
      // 1 of 3 late fines paid (€5.00)
      {
        player: 'diogo-cardinhos',
        round: 17,
        kind: 'late_fine' as const,
        paidAt: '2026-12-21',
      },
    ];
    const fixtureS4 = { ...s4, payments: { payments: samplePayments } };
    const fixtureStats = computeGlobalStats(fixtureS4);
    const fixtureMoney = calcMoneySummary(fixtureS4);

    expect(fixtureStats.groupBank).toBe(15);
    expect(fixtureStats.paidLateFinesCount).toBe(1);
    expect(fixtureStats.paidLateFines).toBe(5);
    expect(fixtureStats.combinedBank).toBe(20);
    expect(fixtureMoney.groupBank).toBe(15);
    expect(fixtureMoney.paidLateFines).toBe(5);
    expect(fixtureMoney.combinedBank).toBe(20);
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

  it('matches pending debt (unpaid fees + unpaid loss fines) and late fines on a fixed payments fixture', () => {
    // Build a deterministic in-memory payments list where all Round 1–19 items are paid
    // except a known set of unpaid fees, loss fines, and late fines.
    const allPaid = s4.rounds.flatMap((round) => [
      ...s4.season.players.map((player) => ({
        player,
        round: round.number,
        kind: 'fee' as const,
        paidAt: '2026-12-21',
      })),
      ...round.tips
        .filter((t) => t.status === 'lost')
        .map((t) => ({
          player: t.player,
          round: round.number,
          kind: 'fine' as const,
          paidAt: '2026-12-21',
        })),
      ...round.lateFines.map((lf) => ({
        player: lf.player,
        round: round.number,
        kind: 'late_fine' as const,
        paidAt: '2026-12-21',
      })),
    ]);

    const unpaidKeys = new Set([
      'ricardo-pe-leve:18:fee',
      'ricardo-pe-leve:19:fee',
      'pedro-gaitas:1:fee',
      'pedro-gaitas:1:fine',
      'jose-magrinho:18:fee',
      'jose-magrinho:19:fee',
      'jose-magrinho:19:late_fine',
    ]);
    const fixturePayments = allPaid.filter(
      (p) => !unpaidKeys.has(`${p.player}:${p.round}:${p.kind}`),
    );
    const fixtureS4 = { ...s4, payments: { payments: fixturePayments } };
    const fixtureDataset = {
      ...workbookDataset,
      seasons: workbookDataset.seasons.map((s) => (s.season.id === 's4' ? fixtureS4 : s)),
    };

    const byId = new Map(computeLeaderboard(fixtureDataset, 's4').map((r) => [r.playerId, r]));
    expect(byId.get('ricardo-pe-leve')?.pendingDebt).toBe(4); // 2 × €2 fee
    expect(byId.get('pedro-gaitas')?.pendingDebt).toBe(7); // €2 fee + €5 loss fine (R1 @ 1.49)
    expect(byId.get('joao-facas')?.pendingDebt).toBe(0);

    // Late fines tracked separately and combined (D-6)
    const jose = computePlayerStats(fixtureDataset, 's4', 'jose-magrinho');
    expect(jose.money.pendingDebt).toBe(4);
    expect(jose.money.unpaidLateFines).toBe(5);
    expect(jose.money.combinedTotalOwed).toBe(9);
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
