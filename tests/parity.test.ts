import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { isActiveTip, type MultipleLetter, type Round, type SeasonRules } from '../schema';
import { loadAndValidateDataDir } from '../scripts/validate';

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function calcLossFine(odds: number, rules: SeasonRules): number {
  return round2(odds >= rules.fine.oddsThreshold ? odds * rules.fine.multiplier : rules.fine.min);
}

function calcMultipleOutcome(
  round: Round,
  letter: MultipleLetter,
  rules: SeasonRules,
): { won: boolean; rawOdds: number; effectiveOdds: number; returnAmount: number } {
  const tips = round.tips.filter((t) => t.multiple === letter);
  const activeTips = tips.filter(isActiveTip);

  const hasLoss = activeTips.some((t) => t.status === 'lost');
  const rawOdds = activeTips.reduce(
    (acc, t) => acc * (t.status === 'push' ? rules.pushOdds : t.odds),
    1,
  );
  const override = round.multipleOverrides?.[letter];
  const effectiveOdds = override ? override.totalOdds : rawOdds;
  const won = !hasLoss && activeTips.length > 0;
  const returnAmount = won ? round2(rules.stakePerMultiple * effectiveOdds) : 0;

  return { won, rawOdds, effectiveOdds, returnAmount };
}

describe('Season 4 imported dataset parity (plan §12)', () => {
  const dataDir = resolve(import.meta.dirname, '..', 'data');
  const { dataset, errors, warnings } = loadAndValidateDataDir(dataDir);

  it('passes full schema and invariant validation with 0 errors', () => {
    expect(errors).toEqual([]);
    expect(warnings).toEqual([]);
    expect(dataset).not.toBeNull();
  });

  const s4 = dataset!.seasons.find((s) => s.season.id === 's4')!;
  const rules = s4.season.rules;
  const allTips = s4.rounds.flatMap((r) => r.tips);
  const activeTips = allTips.filter(isActiveTip);

  it('has 19 settled rounds with 14 tips each (266 total, 264 real bets, 3 pushes, 2 no-bets)', () => {
    expect(s4.rounds).toHaveLength(19);
    for (const round of s4.rounds) {
      expect(round.status).toBe('settled');
      expect(round.tips).toHaveLength(14);
    }

    const noBets = allTips.filter((t) => t.status === 'no_bet');
    const pushes = activeTips.filter((t) => t.status === 'push');

    expect(allTips).toHaveLength(266);
    expect(activeTips).toHaveLength(264);
    expect(noBets).toHaveLength(2);
    expect(pushes).toHaveLength(3);
  });

  it('matches greens, reds, and win rate (D-2: wins / (wins + losses))', () => {
    const greens = activeTips.filter((t) => t.status === 'won').length;
    const reds = activeTips.filter((t) => t.status === 'lost').length;
    const winRate = greens / (greens + reds);

    expect(greens).toBe(162);
    expect(reds).toBe(99);
    expect(winRate).toBeCloseTo(162 / 261, 6);
    expect(Number((winRate * 100).toFixed(1))).toBe(62.1);
  });

  it('matches Multiple 1A booster override (D-5) and total staked / returns / profit', () => {
    const round1 = s4.rounds.find((r) => r.number === 1)!;
    const m1a = calcMultipleOutcome(round1, 'A', rules);
    expect(round2(m1a.rawOdds)).toBe(17.26);
    expect(m1a.effectiveOdds).toBe(19.49);

    let totalStaked = 0;
    let totalReturns = 0;
    for (const round of s4.rounds) {
      for (const letter of ['A', 'B'] as const) {
        totalStaked += rules.stakePerMultiple;
        totalReturns += calcMultipleOutcome(round, letter, rules).returnAmount;
      }
    }

    totalStaked = round2(totalStaked);
    totalReturns = round2(totalReturns);
    const profit = round2(totalReturns - totalStaked);

    expect(totalStaked).toBe(532);
    expect(totalReturns).toBe(1620.43);
    expect(profit).toBe(1088.43);
  });

  it('matches total loss fines, paid loss fines (group bank), and late fines', () => {
    const paidKeys = new Set(s4.payments.payments.map((p) => `${p.player}:${p.round}:${p.kind}`));

    let totalLossFines = 0;
    let paidLossFines = 0;
    let totalLateFines = 0;
    let paidLateFines = 0;

    for (const round of s4.rounds) {
      for (const tip of round.tips) {
        if (isActiveTip(tip) && tip.status === 'lost') {
          const fine = calcLossFine(tip.odds, rules);
          totalLossFines = round2(totalLossFines + fine);
          if (paidKeys.has(`${tip.player}:${round.number}:fine`)) {
            paidLossFines = round2(paidLossFines + fine);
          }
        }
      }
      for (const lf of round.lateFines) {
        totalLateFines += 1;
        if (paidKeys.has(`${lf.player}:${round.number}:late_fine`)) {
          paidLateFines += 1;
        }
      }
    }

    expect(totalLossFines).toBe(664.15);
    expect(paidLossFines).toBe(585.3);
    expect(totalLateFines).toBe(3);
    expect(round2(totalLateFines * rules.lateFine)).toBe(15);
    expect(paidLateFines).toBe(1);
    expect(round2(paidLateFines * rules.lateFine)).toBe(5);
  });

  it('matches Sporting CP team breakdown', () => {
    const sportingTips = activeTips.filter(
      (t) => t.home === 'sporting-cp' || t.away === 'sporting-cp',
    );
    const homeCount = sportingTips.filter((t) => t.home === 'sporting-cp').length;
    const awayCount = sportingTips.filter((t) => t.away === 'sporting-cp').length;
    const greens = sportingTips.filter((t) => t.status === 'won').length;
    const reds = sportingTips.filter((t) => t.status === 'lost').length;

    expect(sportingTips).toHaveLength(17);
    expect(homeCount).toBe(9);
    expect(awayCount).toBe(8);
    expect(greens).toBe(8);
    expect(reds).toBe(9);
  });

  it('matches Round 1 breakdown', () => {
    const round1 = s4.rounds.find((r) => r.number === 1)!;
    const r1Active = round1.tips.filter(isActiveTip);
    const won = r1Active.filter((t) => t.status === 'won').length;
    const lost = r1Active.filter((t) => t.status === 'lost');
    const fines = round2(lost.reduce((acc, t) => acc + calcLossFine(t.odds, rules), 0));

    expect(round1.tips).toHaveLength(14);
    expect(won).toBe(11);
    expect(lost).toHaveLength(3);
    expect(fines).toBe(15);
  });

  it('matches pending debt (unpaid fees + unpaid loss fines) for benchmark players', () => {
    const paidKeys = new Set(s4.payments.payments.map((p) => `${p.player}:${p.round}:${p.kind}`));

    const pendingFeeAndFineByPlayer = new Map<string, number>();
    for (const playerId of s4.season.players) {
      pendingFeeAndFineByPlayer.set(playerId, 0);
    }

    for (const round of s4.rounds) {
      for (const tip of round.tips) {
        let owed = pendingFeeAndFineByPlayer.get(tip.player) ?? 0;
        if (!paidKeys.has(`${tip.player}:${round.number}:fee`)) {
          owed = round2(owed + rules.feePerTip);
        }
        if (
          isActiveTip(tip) &&
          tip.status === 'lost' &&
          !paidKeys.has(`${tip.player}:${round.number}:fine`)
        ) {
          owed = round2(owed + calcLossFine(tip.odds, rules));
        }
        pendingFeeAndFineByPlayer.set(tip.player, owed);
      }
    }

    expect(pendingFeeAndFineByPlayer.get('ricardo-pe-leve')).toBe(4);
    expect(pendingFeeAndFineByPlayer.get('joao-facas')).toBe(17.25);
    expect(pendingFeeAndFineByPlayer.get('filipe-galveias')).toBe(19.6);
    expect(pendingFeeAndFineByPlayer.get('miguel-fradinho')).toBe(14);
  });
});
