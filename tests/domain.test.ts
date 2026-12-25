import { describe, expect, it } from 'vitest';
import type { Dataset, Round, SeasonRules } from '../schema';
import {
  calcMoneySummary,
  calcMultipleOutcome,
  calcPlayerMoney,
  calcTipLossFine,
  calcWinRate,
  computeClubBreakdown,
  computeCompetitionBreakdown,
  computeGlobalStats,
  computeGlobalTrendSeries,
  computeLeaderboard,
  computeMarketBreakdown,
  computeMultiplesLostByOne,
  computeOddsRangeBreakdown,
  computePlayerFormAndStreaks,
  computePlayerStats,
  computeRoundBreakdown,
  formatTipLabel,
  indexMasterData,
  parseMatchGoals,
} from '../src/domain';

const RULES: SeasonRules = {
  feePerTip: 2,
  stakePerMultiple: 14,
  tipsPerMultiple: 2,
  fine: { min: 5, oddsThreshold: 2, multiplier: 5 },
  lateFine: 5,
  pushOdds: 1,
};

function makeFixtureDataset(): Dataset {
  return {
    players: {
      players: [
        { id: 'alice', name: 'Alice', slug: 'alice', aliases: [] },
        { id: 'bob', name: 'Bob', slug: 'bob', aliases: [] },
        { id: 'carol', name: 'Carol', slug: 'carol', aliases: [] },
        { id: 'dave', name: 'Dave', slug: 'dave', aliases: [] },
      ],
    },
    teams: {
      teams: [
        { id: 'sporting-cp', name: 'Sporting CP', aliases: [] },
        { id: 'sl-benfica', name: 'SL Benfica', aliases: [] },
        { id: 'fc-porto', name: 'FC Porto', aliases: [] },
        { id: 'sc-braga', name: 'SC Braga', aliases: [] },
      ],
    },
    competitions: {
      competitions: [
        { id: 'primeira-liga', name: 'Primeira Liga', country: 'Portugal', aliases: [] },
        { id: 'premier-league', name: 'Premier League', country: 'England', aliases: [] },
      ],
    },
    markets: {
      markets: [
        {
          id: 'resultado',
          label: 'Resultado',
          aliases: [],
          allowedPeriods: ['TR'],
          selections: ['Casa', 'Fora'],
        },
        {
          id: 'golos',
          label: 'Golos',
          aliases: [],
          allowedPeriods: ['TR'],
          selections: ['Acima 2.5'],
        },
      ],
    },
    seasons: [
      {
        season: {
          id: 's-test',
          name: 'Test Season',
          currency: 'EUR',
          players: ['alice', 'bob', 'carol', 'dave'],
          rounds: [1, 2],
          rules: RULES,
        },
        rounds: [
          {
            number: 1,
            status: 'settled',
            opensAt: null,
            closesAt: null,
            draw: { seed: null, A: ['alice', 'bob'], B: ['carol', 'dave'] },
            tips: [
              // Multiple A: Alice won (1.50), Bob push (2.10 -> 1.0), booster override 2.00
              {
                player: 'alice',
                multiple: 'A',
                competition: 'primeira-liga',
                home: 'sporting-cp',
                away: 'sl-benfica',
                market: 'resultado',
                period: 'TR',
                selection: 'Casa',
                odds: 1.5,
                kickoffAt: null,
                note: null,
                status: 'won',
              },
              {
                player: 'bob',
                multiple: 'A',
                competition: 'primeira-liga',
                home: 'fc-porto',
                away: 'sc-braga',
                market: 'golos',
                period: 'TR',
                selection: 'Acima 2.5',
                odds: 2.1,
                kickoffAt: null,
                note: null,
                status: 'push',
              },
              // Multiple B: Carol won (3.20), Dave lost (2.35 -> fine 11.75)
              {
                player: 'carol',
                multiple: 'B',
                competition: 'premier-league',
                home: 'sc-braga',
                away: 'sporting-cp',
                market: 'resultado',
                period: 'TR',
                selection: 'Fora',
                odds: 3.2,
                kickoffAt: null,
                note: null,
                status: 'won',
              },
              {
                player: 'dave',
                multiple: 'B',
                competition: 'primeira-liga',
                home: 'sl-benfica',
                away: 'fc-porto',
                market: 'golos',
                period: 'TR',
                selection: 'Acima 2.5',
                odds: 2.35,
                kickoffAt: null,
                note: null,
                status: 'lost',
              },
            ],
            // Dave also had a late fine in R1 AND lost (owes BOTH €5 late fine + €11.75 loss fine, D-4)
            lateFines: [{ player: 'dave' }],
            multipleOverrides: {
              A: { totalOdds: 2.0, reason: 'booster' },
            },
          },
          {
            number: 2,
            status: 'settled',
            opensAt: null,
            closesAt: null,
            draw: { seed: null, A: ['alice', 'carol'], B: ['bob', 'dave'] },
            tips: [
              // Multiple A: Alice won (1.80), Carol no_bet (counts as 1.0 -> A wins at 1.80)
              {
                player: 'alice',
                multiple: 'A',
                competition: 'primeira-liga',
                home: 'sporting-cp',
                away: 'fc-porto',
                market: 'resultado',
                period: 'TR',
                selection: 'Casa',
                odds: 1.8,
                kickoffAt: null,
                note: null,
                status: 'won',
              },
              {
                player: 'carol',
                multiple: 'A',
                status: 'no_bet',
              },
              // Multiple B: Bob lost (1.40 -> min fine €5), Dave won (1.25)
              {
                player: 'bob',
                multiple: 'B',
                competition: 'premier-league',
                home: 'sl-benfica',
                away: 'sc-braga',
                market: 'golos',
                period: 'TR',
                selection: 'Acima 2.5',
                odds: 1.4,
                kickoffAt: null,
                note: null,
                status: 'lost',
              },
              {
                player: 'dave',
                multiple: 'B',
                competition: 'primeira-liga',
                home: 'fc-porto',
                away: 'sporting-cp',
                market: 'resultado',
                period: 'TR',
                selection: 'Fora',
                odds: 1.25,
                kickoffAt: null,
                note: null,
                status: 'won',
              },
            ],
            // Carol was late & no_bet -> owes €2 fee + €5 late fine (D-4)
            lateFines: [{ player: 'carol' }],
          },
        ],
        payments: {
          payments: [
            // R1 fees paid by everyone
            { player: 'alice', round: 1, kind: 'fee', paidAt: null },
            { player: 'bob', round: 1, kind: 'fee', paidAt: null },
            { player: 'carol', round: 1, kind: 'fee', paidAt: null },
            { player: 'dave', round: 1, kind: 'fee', paidAt: null },
            // R1 Dave paid his loss fine (€11.75) and late fine (€5.00)
            { player: 'dave', round: 1, kind: 'fine', paidAt: null },
            { player: 'dave', round: 1, kind: 'late_fine', paidAt: null },
            // R2 Alice paid fee; Bob/Carol/Dave did not pay R2 fees/fines/late_fines
            { player: 'alice', round: 2, kind: 'fee', paidAt: null },
          ],
        },
      },
    ],
  };
}

describe('derived rules (§6.6)', () => {
  it('calculates win rate as greens / (greens + reds) and returns null when 0 decided', () => {
    expect(calcWinRate(0, 0)).toBeNull();
    expect(calcWinRate(3, 1)).toBe(0.75);
  });

  it('calculates loss fines with threshold and cent rounding', () => {
    const baseTip = {
      player: 'alice',
      multiple: 'A' as const,
      competition: 'primeira-liga',
      home: 'sporting-cp',
      away: 'sl-benfica',
      market: 'resultado',
      period: 'TR',
      selection: 'Casa',
      kickoffAt: null,
      note: null,
    };

    expect(calcTipLossFine({ ...baseTip, odds: 1.99, status: 'lost' }, RULES)).toBe(5);
    expect(calcTipLossFine({ ...baseTip, odds: 2.0, status: 'lost' }, RULES)).toBe(10);
    expect(calcTipLossFine({ ...baseTip, odds: 2.35, status: 'lost' }, RULES)).toBe(11.75);
    expect(calcTipLossFine({ ...baseTip, odds: 2.5, status: 'won' }, RULES)).toBe(0);
    expect(calcTipLossFine({ ...baseTip, odds: 2.5, status: 'push' }, RULES)).toBe(0);
    expect(calcTipLossFine({ ...baseTip, odds: 2.5, status: 'pending' }, RULES)).toBe(0);
    expect(calcTipLossFine({ player: 'alice', multiple: 'A', status: 'no_bet' }, RULES)).toBe(0);
  });

  it('calculates multiple outcomes with push, no_bet, pending, and booster override', () => {
    const ds = makeFixtureDataset();
    const s = ds.seasons[0]!;

    // R1 Multiple A: Alice won 1.50, Bob push (1.0), booster 2.00
    const r1a = calcMultipleOutcome(s.rounds[0]!, 'A', RULES);
    expect(r1a.status).toBe('won');
    expect(r1a.rawOdds).toBeCloseTo(1.5, 6);
    expect(r1a.effectiveOdds).toBe(2.0);
    expect(r1a.isOverridden).toBe(true);
    expect(r1a.overrideReason).toBe('booster');
    expect(r1a.returnAmount).toBe(28);
    expect(r1a.profit).toBe(14);

    // R1 Multiple B: Carol won, Dave lost -> lost (by 1: Dave)
    const r1b = calcMultipleOutcome(s.rounds[0]!, 'B', RULES);
    expect(r1b.status).toBe('lost');
    expect(r1b.lostByOneTip?.player).toBe('dave');
    expect(r1b.returnAmount).toBe(0);
    expect(r1b.profit).toBe(-14);

    // R1 Multiple A won -> lostByOneTip is null
    expect(r1a.lostByOneTip).toBeNull();

    // R2 Multiple A: Alice won 1.80, Carol no_bet (1.0) -> won at 1.80
    const r2a = calcMultipleOutcome(s.rounds[1]!, 'A', RULES);
    expect(r2a.status).toBe('won');
    expect(r2a.effectiveOdds).toBeCloseTo(1.8, 6);
    expect(r2a.returnAmount).toBe(25.2);
    expect(r2a.profit).toBe(11.2);

    // Pending multiple (1 won, 1 pending)
    const pendingRound: Round = {
      number: 3,
      status: 'closed',
      opensAt: null,
      closesAt: null,
      draw: { seed: null, A: ['alice', 'bob'], B: ['carol', 'dave'] },
      tips: [
        { ...s.rounds[0]!.tips[0]!, status: 'won' } as Round['tips'][number],
        { ...s.rounds[0]!.tips[1]!, status: 'pending' } as Round['tips'][number],
      ],
      lateFines: [],
    };
    const r3a = calcMultipleOutcome(pendingRound, 'A', RULES);
    expect(r3a.status).toBe('pending');
    expect(r3a.lostByOneTip).toBeNull();
    expect(r3a.returnAmount).toBe(0);

    // 1 lost + 1 pending -> status is lost, but lostByOneTip is null until pending settles
    const lostAndPendingRound: Round = {
      ...pendingRound,
      tips: [
        { ...s.rounds[0]!.tips[0]!, status: 'lost' } as Round['tips'][number],
        { ...s.rounds[0]!.tips[1]!, status: 'pending' } as Round['tips'][number],
      ],
    };
    const rLostPend = calcMultipleOutcome(lostAndPendingRound, 'A', RULES);
    expect(rLostPend.status).toBe('lost');
    expect(rLostPend.lostByOneTip).toBeNull();

    // 2 lost -> lostByOneTip is null
    const twoLostRound: Round = {
      ...pendingRound,
      tips: [
        { ...s.rounds[0]!.tips[0]!, status: 'lost' } as Round['tips'][number],
        { ...s.rounds[0]!.tips[1]!, status: 'lost' } as Round['tips'][number],
      ],
    };
    expect(calcMultipleOutcome(twoLostRound, 'A', RULES).lostByOneTip).toBeNull();

    // 1 lost + 1 won + 1 push + 1 no_bet -> counts as lost by 1
    const pushAndNoBetRound: Round = {
      ...pendingRound,
      tips: [
        { ...s.rounds[0]!.tips[0]!, status: 'won' } as Round['tips'][number],
        { ...s.rounds[0]!.tips[1]!, status: 'push' } as Round['tips'][number],
        { player: 'carol', multiple: 'A', status: 'no_bet' },
        { ...s.rounds[0]!.tips[3]!, multiple: 'A', status: 'lost' } as Round['tips'][number],
      ],
    };
    expect(calcMultipleOutcome(pushAndNoBetRound, 'A', RULES).lostByOneTip?.player).toBe('dave');

    // 1 lost + 1 no_bet (0 won legs) -> does not count as lost by 1
    const onlyOneActiveRound: Round = {
      ...pendingRound,
      tips: [
        { ...s.rounds[0]!.tips[0]!, status: 'lost' } as Round['tips'][number],
        { player: 'bob', multiple: 'A', status: 'no_bet' },
      ],
    };
    expect(calcMultipleOutcome(onlyOneActiveRound, 'A', RULES).lostByOneTip).toBeNull();
  });

  it('tracks fees on no_bet, combined debt, late fines, and group bank (D-4, D-6)', () => {
    const ds = makeFixtureDataset();
    const s = ds.seasons[0]!;

    // Carol: R1 fee paid; R2 no_bet -> still owes €2 fee + €5 unpaid late fine = €7 combined
    const carol = calcPlayerMoney('carol', s);
    expect(carol.feesOwed).toBe(4);
    expect(carol.unpaidFees).toBe(2);
    expect(carol.pendingDebt).toBe(2);
    expect(carol.unpaidLateFines).toBe(5);
    expect(carol.combinedTotalOwed).toBe(7);

    // Dave: R1 paid fee + loss fine (€11.75) + late fine (€5); R2 unpaid fee (€2)
    const dave = calcPlayerMoney('dave', s);
    expect(dave.lossFinesOwed).toBe(11.75);
    expect(dave.lossFinesPaid).toBe(11.75);
    expect(dave.lateFinesPaid).toBe(5);
    expect(dave.pendingDebt).toBe(2);
    expect(dave.combinedTotalOwed).toBe(2);

    // Bob: R2 unpaid fee (€2) + R2 unpaid loss fine (€5) = €7 pending debt
    const bob = calcPlayerMoney('bob', s);
    expect(bob.pendingDebt).toBe(7);
    expect(bob.combinedTotalOwed).toBe(7);

    const summary = calcMoneySummary(s);
    expect(summary.groupBank).toBe(11.75);
    expect(summary.paidLateFines).toBe(5);
    expect(summary.combinedBank).toBe(16.75);
    expect(summary.totalPendingDebt).toBe(11); // Bob 7 + Carol 2 + Dave 2
    expect(summary.totalCombinedOwed).toBe(16); // + Carol €5 late fine
  });
});

describe('stats engine (§7.1–§7.3)', () => {
  const ds = makeFixtureDataset();
  const s = ds.seasons[0]!;

  it('computes global stats', () => {
    const g = computeGlobalStats(s);
    expect(g.totalTips).toBe(8);
    expect(g.realBets).toBe(7);
    expect(g.greens).toBe(4);
    expect(g.reds).toBe(2);
    expect(g.pushes).toBe(1);
    expect(g.noBets).toBe(1);
    expect(g.winRate).toBeCloseTo(4 / 6, 6);
    expect(g.totalStaked).toBe(56); // 4 multiples × €14
    expect(g.totalReturns).toBe(53.2); // 28.00 + 25.20
    expect(g.profit).toBe(-2.8);
    expect(g.multiplesWon).toBe(2);
    expect(g.multiplesLost).toBe(2);
    expect(g.multiplesLostByOne).toBe(2);
    expect(g.groupBank).toBe(11.75);
    expect(g.combinedBank).toBe(16.75);
  });

  it('computes leaderboard sorted by greens desc then winRate desc', () => {
    const lb = computeLeaderboard(ds, 's-test');
    expect(lb.map((r) => r.playerId)).toEqual(['alice', 'carol', 'dave', 'bob']);

    const alice = lb[0]!;
    expect(alice.won).toBe(2);
    expect(alice.lost).toBe(0);
    expect(alice.winRate).toBe(1);
    expect(alice.avgWonOdds).toBeCloseTo(1.65, 6);
    expect(alice.avgLostOdds).toBeNull();
    expect(alice.maxWonOdds).toBe(1.8);
    expect(alice.minLostOdds).toBeNull();
    expect(alice.wonOddsMultiplier).toBeCloseTo(1.5 * 1.8, 6);
    expect(alice.lostOddsMultiplier).toBeNull();
    expect(alice.uniqueMarkets).toBe(1);
    expect(alice.uniqueClubs).toBe(3);
    expect(alice.uniqueCompetitions).toBe(1);

    const dave = lb[2]!;
    expect(dave.avgWonOdds).toBe(1.25);
    expect(dave.avgLostOdds).toBe(2.35);
    expect(dave.maxWonOdds).toBe(1.25);
    expect(dave.minLostOdds).toBe(2.35);
    expect(dave.wonOddsMultiplier).toBe(1.25);
    expect(dave.lostOddsMultiplier).toBe(2.35);
    expect(dave.uniqueMarkets).toBe(2);
    expect(dave.uniqueClubs).toBe(3);
    expect(dave.uniqueCompetitions).toBe(1);

    const bob = lb[3]!;
    expect(bob.won).toBe(0);
    expect(bob.lost).toBe(1);
    expect(bob.push).toBe(1);
    expect(bob.winRate).toBe(0);
    expect(bob.avgWonOdds).toBeNull();
    expect(bob.avgLostOdds).toBe(1.4);
    expect(bob.maxWonOdds).toBeNull();
    expect(bob.minLostOdds).toBe(1.4);
    expect(bob.wonOddsMultiplier).toBeNull();
    expect(bob.lostOddsMultiplier).toBe(1.4);
    expect(bob.uniqueMarkets).toBe(1);
    expect(bob.uniqueClubs).toBe(3);
    expect(bob.uniqueCompetitions).toBe(2);

    // Multi-loss case: verify avgLostOdds, minLostOdds, and lostOddsMultiplier across 2+ losses
    const multiLossDs: Dataset = {
      ...ds,
      seasons: [
        {
          ...s,
          rounds: [
            ...s.rounds,
            {
              number: 3,
              status: 'settled',
              opensAt: null,
              closesAt: null,
              draw: { seed: null, A: ['alice', 'bob'], B: ['carol', 'dave'] },
              tips: [
                {
                  player: 'dave',
                  multiple: 'B',
                  competition: 'premier-league',
                  home: 'sc-braga',
                  away: 'sl-benfica',
                  market: 'golos',
                  period: 'TR',
                  selection: 'Acima 2.5',
                  odds: 1.45,
                  kickoffAt: null,
                  note: null,
                  status: 'lost',
                },
              ],
              lateFines: [],
            },
          ],
        },
      ],
    };
    const daveMulti = computePlayerStats(multiLossDs, 's-test', 'dave');
    expect(daveMulti.summary.avgLostOdds).toBeCloseTo((2.35 + 1.45) / 2, 6);
    expect(daveMulti.summary.minLostOdds).toBe(1.45);
    expect(daveMulti.summary.lostOddsMultiplier).toBeCloseTo(2.35 * 1.45, 6);
    expect(daveMulti.summary.uniqueMarkets).toBe(daveMulti.markets.length);
    expect(daveMulti.summary.uniqueClubs).toBe(daveMulti.clubs.length);
    expect(daveMulti.summary.uniqueCompetitions).toBe(daveMulti.competitions.length);
  });

  it('parses matchResult goals and aggregates total and average goals per player and globally', () => {
    expect(parseMatchGoals('2-1')).toEqual({ home: 2, away: 1, total: 3 });
    expect(parseMatchGoals(' 0 – 0 ')).toEqual({ home: 0, away: 0, total: 0 });
    expect(parseMatchGoals('3:2')).toEqual({ home: 3, away: 2, total: 5 });
    expect(parseMatchGoals(null)).toBeNull();
    expect(parseMatchGoals(undefined)).toBeNull();
    expect(parseMatchGoals('postponed')).toBeNull();

    const goalsDs: Dataset = {
      ...ds,
      seasons: [
        {
          ...s,
          rounds: [
            {
              ...s.rounds[0]!,
              tips: s.rounds[0]!.tips.map((tip) =>
                tip.status === 'no_bet'
                  ? tip
                  : tip.player === 'alice'
                    ? { ...tip, matchResult: '2-1' }
                    : tip.player === 'bob'
                      ? { ...tip, matchResult: '3-2' }
                      : tip.player === 'carol'
                        ? { ...tip, matchResult: '0-0' }
                        : { ...tip, matchResult: null },
              ),
            },
            {
              ...s.rounds[1]!,
              tips: s.rounds[1]!.tips.map((tip) =>
                tip.status === 'no_bet'
                  ? tip
                  : tip.player === 'alice'
                    ? { ...tip, matchResult: '4-1' }
                    : tip.player === 'bob'
                      ? { ...tip, matchResult: '1-0' }
                      : { ...tip, matchResult: '2-2' },
              ),
            },
          ],
        },
      ],
    };

    const g = computeGlobalStats(goalsDs.seasons[0]!);
    // 3 + 5 + 0 + (null) + 5 + 1 + 4 = 18 across 6 matches with scores
    expect(g.totalGoals).toBe(18);
    expect(g.matchesWithGoals).toBe(6);
    expect(g.avgGoalsPerMatch).toBe(3);

    const byId = new Map(computeLeaderboard(goalsDs, 's-test').map((r) => [r.playerId, r]));
    expect(byId.get('alice')).toMatchObject({
      totalGoals: 8,
      matchesWithGoals: 2,
      avgGoalsPerMatch: 4,
    });
    expect(byId.get('bob')).toMatchObject({
      totalGoals: 6,
      matchesWithGoals: 2,
      avgGoalsPerMatch: 3,
    });
    expect(byId.get('carol')).toMatchObject({
      totalGoals: 0,
      matchesWithGoals: 1,
      avgGoalsPerMatch: 0,
    });
    expect(byId.get('dave')).toMatchObject({
      totalGoals: 4,
      matchesWithGoals: 1,
      avgGoalsPerMatch: 4,
    });
  });

  it('computes club, market, competition, odds-range, round, and single-player breakdowns', () => {
    const clubs = computeClubBreakdown(ds, 's-test');
    const sporting = clubs.find((c) => c.teamId === 'sporting-cp')!;
    expect(sporting.bets).toBe(4);
    expect(sporting.home).toBe(2);
    expect(sporting.away).toBe(2);
    expect(sporting.greens).toBe(4);
    expect(sporting.reds).toBe(0);
    expect(sporting.bestWonOdd).toBe(3.2);

    const markets = computeMarketBreakdown(ds, 's-test');
    expect(markets[0]).toMatchObject({ marketId: 'resultado', bets: 4, greens: 4, reds: 0 });
    expect(markets[1]).toMatchObject({ marketId: 'golos', bets: 3, greens: 0, reds: 2, pushes: 1 });

    const comps = computeCompetitionBreakdown(ds, 's-test');
    expect(comps[0]).toMatchObject({ competitionId: 'primeira-liga', bets: 5 });
    expect(comps[1]).toMatchObject({ competitionId: 'premier-league', bets: 2 });

    const ranges = computeOddsRangeBreakdown(ds, 's-test');
    expect(ranges).toHaveLength(7);
    expect(ranges.find((r) => r.label === '1.00–1.29')?.bets).toBe(1); // 1.25
    expect(ranges.find((r) => r.label === '1.30–1.49')?.bets).toBe(1); // 1.40
    expect(ranges.find((r) => r.label === '1.50–1.69')?.bets).toBe(1); // 1.50
    expect(ranges.find((r) => r.label === '1.70–1.89')?.bets).toBe(1); // 1.80
    expect(ranges.find((r) => r.label === '1.90–2.09')?.bets).toBe(0);
    expect(ranges.find((r) => r.label === '2.10–2.99')?.bets).toBe(2); // 2.10, 2.35
    expect(ranges.find((r) => r.label === '3.00+')?.bets).toBe(1); // 3.20

    const rounds = computeRoundBreakdown(ds, 's-test');
    expect(rounds).toHaveLength(2);
    expect(rounds[0]).toMatchObject({
      roundNumber: 1,
      tips: 4,
      won: 2,
      lost: 1,
      push: 1,
      uniqueCompetitions: 2,
      fines: 11.75,
      lateFinesCount: 1,
    });

    const aliceBundle = computePlayerStats(ds, 's-test', 'alice');
    expect(aliceBundle.summary.bets).toBe(2);
    expect(aliceBundle.clubs.find((c) => c.teamId === 'sporting-cp')?.home).toBe(2);

    const master = indexMasterData(ds);
    expect(formatTipLabel(s.rounds[0]!.tips[0]!, master.marketsById)).toBe('Resultado | TR | Casa');
    expect(formatTipLabel(s.rounds[1]!.tips[1]!, master.marketsById)).toBe('No bet');
  });

  it('computes last-5 form, green/red streaks, and global trend series (§7.4)', () => {
    const aliceForm = computePlayerFormAndStreaks(s, 'alice');
    expect(aliceForm.last5).toEqual(['won', 'won']);
    expect(aliceForm.currentStreak).toEqual({ type: 'won', length: 2 });
    expect(aliceForm.longestGreenStreak).toBe(2);
    expect(aliceForm.longestRedStreak).toBe(0);
    expect(aliceForm.winRateSeries).toHaveLength(2);
    expect(aliceForm.winRateSeries[1]?.winRatePct).toBe(100);

    const trend = computeGlobalTrendSeries(s);
    expect(trend).toHaveLength(2);
    expect(trend[0]!.cumulativeProfit).toBe(0); // R1: +14 - 14
    expect(trend[1]!.cumulativeProfit).toBe(-2.8); // R2: +11.20 - 14
  });

  it('computes multiples lost by 1 game overall and per player', () => {
    const summary = computeMultiplesLostByOne(ds, 's-test');
    expect(summary.total).toBe(2);
    expect(summary.multiplesLost).toBe(2);
    // R1B: 14 * (3.2 * 2.35) = 105.28; R2B: 14 * (1.4 * 1.25) = 24.50
    expect(summary.totalPotentialReturn).toBe(129.78);

    // Sorted by count desc, then missed return desc -> Dave before Bob
    expect(summary.byPlayer.map((p) => p.playerId)).toEqual(['dave', 'bob']);
    expect(summary.byPlayer[0]).toMatchObject({
      playerId: 'dave',
      count: 1,
      totalPotentialReturn: 105.28,
      multiples: [{ roundNumber: 1, letter: 'B' }],
    });
    expect(summary.byPlayer[1]).toMatchObject({
      playerId: 'bob',
      count: 1,
      totalPotentialReturn: 24.5,
      multiples: [{ roundNumber: 2, letter: 'B' }],
    });

    // Items sorted by round desc
    expect(summary.items.map((i) => `R${i.roundNumber}${i.letter}`)).toEqual(['R2B', 'R1B']);

    // Leaderboard reflects per-player multiplesLostByOne
    const lb = computeLeaderboard(ds, 's-test');
    const lbById = new Map(lb.map((r) => [r.playerId, r]));
    expect(lbById.get('dave')?.multiplesLostByOne).toBe(1);
    expect(lbById.get('bob')?.multiplesLostByOne).toBe(1);
    expect(lbById.get('alice')?.multiplesLostByOne).toBe(0);
    expect(lbById.get('carol')?.multiplesLostByOne).toBe(0);

    // Player stats bundle includes lostByOne breakdown
    const daveBundle = computePlayerStats(ds, 's-test', 'dave');
    expect(daveBundle.lostByOne).toMatchObject({
      count: 1,
      totalGroupCount: 2,
      totalPotentialReturn: 105.28,
    });
    expect(daveBundle.lostByOne.items).toHaveLength(1);
    expect(daveBundle.lostByOne.items[0]?.roundNumber).toBe(1);

    const aliceBundle = computePlayerStats(ds, 's-test', 'alice');
    expect(aliceBundle.lostByOne).toMatchObject({
      count: 0,
      totalGroupCount: 2,
      totalPotentialReturn: 0,
      items: [],
    });
  });
});
