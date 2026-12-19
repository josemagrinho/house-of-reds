import {
  isActiveTip,
  type ActiveTip,
  type MultipleLetter,
  type PaymentKind,
  type Round,
  type SeasonDataset,
  type SeasonRules,
  type Tip,
} from '../../schema';

export function roundCents(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/** Win rate = greens / (greens + reds) everywhere (Decision D-2). Returns null when 0 decided bets. */
export function calcWinRate(greens: number, reds: number): number | null {
  const decided = greens + reds;
  return decided === 0 ? null : greens / decided;
}

/**
 * Loss fine for a single tip (§6.6):
 * - lost: if odds >= fine.oddsThreshold (2.0) then odds * fine.multiplier (5), else fine.min (5), rounded to cents.
 * - won / push / no_bet / pending: 0.
 */
export function calcTipLossFine(tip: Tip, rules: SeasonRules): number {
  if (!isActiveTip(tip) || tip.status !== 'lost') {
    return 0;
  }
  const raw =
    tip.odds >= rules.fine.oddsThreshold ? tip.odds * rules.fine.multiplier : rules.fine.min;
  return roundCents(raw);
}

export type MultipleStatus = 'won' | 'lost' | 'pending' | 'void';

export interface MultipleOutcome {
  roundNumber: number;
  letter: MultipleLetter;
  tips: Tip[];
  activeTipsCount: number;
  status: MultipleStatus;
  /** The sole losing active tip when a settled multiple lost by exactly 1 game (with >= 1 won leg and 0 pending legs). */
  lostByOneTip: ActiveTip | null;
  rawOdds: number;
  effectiveOdds: number;
  isOverridden: boolean;
  overrideReason: string | null;
  stake: number;
  returnAmount: number;
  profit: number;
}

/**
 * Derived outcome for a single multiple (A or B) in a round (§6.6, Decision D-5):
 * - Status: lost if any tip lost; pending if any tip pending (and none lost);
 *   won if all tips are won/push/no_bet with at least one won; void otherwise.
 * - Odds: uses multipleOverrides[letter].totalOdds when set; otherwise product of tip odds
 *   with push = rules.pushOdds (1.0) and no_bet = 1.0.
 * - Return: stake * effectiveOdds if won, else 0 (rounded to cents).
 * - Profit: return - stake (rounded to cents).
 */
export function calcMultipleOutcome(
  round: Round,
  letter: MultipleLetter,
  rules: SeasonRules,
): MultipleOutcome {
  const tips = round.tips.filter((t) => t.multiple === letter);
  const activeTips = tips.filter(isActiveTip);

  const lostTips: ActiveTip[] = [];
  let hasPending = false;
  let hasWon = false;
  let rawOdds = 1;

  for (const tip of activeTips) {
    if (tip.status === 'lost') {
      lostTips.push(tip);
      rawOdds *= tip.odds;
    } else if (tip.status === 'pending') {
      hasPending = true;
      rawOdds *= tip.odds;
    } else if (tip.status === 'won') {
      hasWon = true;
      rawOdds *= tip.odds;
    } else {
      // push counts as rules.pushOdds (1.0)
      rawOdds *= rules.pushOdds;
    }
  }

  const hasLost = lostTips.length > 0;
  let status: MultipleStatus;
  if (hasLost) {
    status = 'lost';
  } else if (hasPending) {
    status = 'pending';
  } else if (hasWon) {
    status = 'won';
  } else {
    status = 'void';
  }

  const lostByOneTip = !hasPending && hasWon && lostTips.length === 1 ? lostTips[0]! : null;

  const override = round.multipleOverrides?.[letter];
  const isOverridden = override !== undefined;
  const effectiveOdds = override ? override.totalOdds : rawOdds;
  const stake = rules.stakePerMultiple;
  const returnAmount = status === 'won' ? roundCents(stake * effectiveOdds) : 0;
  const profit = roundCents(returnAmount - stake);

  return {
    roundNumber: round.number,
    letter,
    tips,
    activeTipsCount: activeTips.length,
    status,
    lostByOneTip,
    rawOdds,
    effectiveOdds,
    isOverridden,
    overrideReason: override?.reason ?? null,
    stake,
    returnAmount,
    profit,
  };
}

export interface UnpaidItem {
  roundNumber: number;
  kind: PaymentKind;
  amount: number;
}

export interface PlayerMoney {
  playerId: string;
  feesOwed: number;
  feesPaid: number;
  unpaidFees: number;
  lossFinesOwed: number;
  lossFinesPaid: number;
  unpaidLossFines: number;
  lateFinesCount: number;
  lateFinesOwed: number;
  lateFinesPaidCount: number;
  lateFinesPaid: number;
  unpaidLateFinesCount: number;
  unpaidLateFines: number;
  /** Unpaid fees + unpaid loss fines (Decision D-6). */
  pendingDebt: number;
  /** Pending debt + unpaid late fines (Decision D-6). */
  combinedTotalOwed: number;
  unpaidItems: UnpaidItem[];
}

export interface MoneySummary {
  players: PlayerMoney[];
  totalFeesOwed: number;
  totalFeesPaid: number;
  totalUnpaidFees: number;
  totalLossFinesOwed: number;
  /** Paid loss fines — matches the sheet's "Group bank" (€585.30 in S4, §6.6). */
  groupBank: number;
  totalUnpaidLossFines: number;
  totalLateFinesCount: number;
  totalLateFinesOwed: number;
  paidLateFinesCount: number;
  paidLateFines: number;
  unpaidLateFinesCount: number;
  unpaidLateFines: number;
  /** Group bank + paid late fines (€590.30 in S4, §6.6). */
  combinedBank: number;
  totalPendingDebt: number;
  totalCombinedOwed: number;
}

function paymentKey(playerId: string, roundNumber: number, kind: PaymentKind): string {
  return `${playerId}:${roundNumber}:${kind}`;
}

export function buildPaymentKeySet(seasonDataset: SeasonDataset): Set<string> {
  const keys = new Set<string>();
  for (const p of seasonDataset.payments.payments) {
    keys.add(paymentKey(p.player, p.round, p.kind));
  }
  return keys;
}

export function calcPlayerMoney(
  playerId: string,
  seasonDataset: SeasonDataset,
  paidKeys: Set<string> = buildPaymentKeySet(seasonDataset),
): PlayerMoney {
  const { rules } = seasonDataset.season;
  let feesOwed = 0;
  let feesPaid = 0;
  let lossFinesOwed = 0;
  let lossFinesPaid = 0;
  let lateFinesCount = 0;
  let lateFinesPaidCount = 0;
  const unpaidItems: UnpaidItem[] = [];

  for (const round of seasonDataset.rounds) {
    const tip = round.tips.find((t) => t.player === playerId);
    const isInRound = tip !== undefined || seasonDataset.season.players.includes(playerId);

    if (isInRound) {
      feesOwed = roundCents(feesOwed + rules.feePerTip);
      if (paidKeys.has(paymentKey(playerId, round.number, 'fee'))) {
        feesPaid = roundCents(feesPaid + rules.feePerTip);
      } else {
        unpaidItems.push({ roundNumber: round.number, kind: 'fee', amount: rules.feePerTip });
      }
    }

    if (tip) {
      const fine = calcTipLossFine(tip, rules);
      if (fine > 0) {
        lossFinesOwed = roundCents(lossFinesOwed + fine);
        if (paidKeys.has(paymentKey(playerId, round.number, 'fine'))) {
          lossFinesPaid = roundCents(lossFinesPaid + fine);
        } else {
          unpaidItems.push({ roundNumber: round.number, kind: 'fine', amount: fine });
        }
      }
    }

    const hasLateFine = round.lateFines.some((lf) => lf.player === playerId);
    if (hasLateFine) {
      lateFinesCount += 1;
      if (paidKeys.has(paymentKey(playerId, round.number, 'late_fine'))) {
        lateFinesPaidCount += 1;
      } else {
        unpaidItems.push({ roundNumber: round.number, kind: 'late_fine', amount: rules.lateFine });
      }
    }
  }

  const unpaidFees = roundCents(feesOwed - feesPaid);
  const unpaidLossFines = roundCents(lossFinesOwed - lossFinesPaid);
  const lateFinesOwed = roundCents(lateFinesCount * rules.lateFine);
  const lateFinesPaid = roundCents(lateFinesPaidCount * rules.lateFine);
  const unpaidLateFinesCount = lateFinesCount - lateFinesPaidCount;
  const unpaidLateFines = roundCents(lateFinesOwed - lateFinesPaid);
  const pendingDebt = roundCents(unpaidFees + unpaidLossFines);
  const combinedTotalOwed = roundCents(pendingDebt + unpaidLateFines);

  return {
    playerId,
    feesOwed,
    feesPaid,
    unpaidFees,
    lossFinesOwed,
    lossFinesPaid,
    unpaidLossFines,
    lateFinesCount,
    lateFinesOwed,
    lateFinesPaidCount,
    lateFinesPaid,
    unpaidLateFinesCount,
    unpaidLateFines,
    pendingDebt,
    combinedTotalOwed,
    unpaidItems,
  };
}

export function calcMoneySummary(seasonDataset: SeasonDataset): MoneySummary {
  const paidKeys = buildPaymentKeySet(seasonDataset);
  const players = seasonDataset.season.players.map((playerId) =>
    calcPlayerMoney(playerId, seasonDataset, paidKeys),
  );

  let totalFeesOwed = 0;
  let totalFeesPaid = 0;
  let totalUnpaidFees = 0;
  let totalLossFinesOwed = 0;
  let groupBank = 0;
  let totalUnpaidLossFines = 0;
  let totalLateFinesCount = 0;
  let totalLateFinesOwed = 0;
  let paidLateFinesCount = 0;
  let paidLateFines = 0;
  let unpaidLateFinesCount = 0;
  let unpaidLateFines = 0;
  let totalPendingDebt = 0;
  let totalCombinedOwed = 0;

  for (const p of players) {
    totalFeesOwed = roundCents(totalFeesOwed + p.feesOwed);
    totalFeesPaid = roundCents(totalFeesPaid + p.feesPaid);
    totalUnpaidFees = roundCents(totalUnpaidFees + p.unpaidFees);
    totalLossFinesOwed = roundCents(totalLossFinesOwed + p.lossFinesOwed);
    groupBank = roundCents(groupBank + p.lossFinesPaid);
    totalUnpaidLossFines = roundCents(totalUnpaidLossFines + p.unpaidLossFines);
    totalLateFinesCount += p.lateFinesCount;
    totalLateFinesOwed = roundCents(totalLateFinesOwed + p.lateFinesOwed);
    paidLateFinesCount += p.lateFinesPaidCount;
    paidLateFines = roundCents(paidLateFines + p.lateFinesPaid);
    unpaidLateFinesCount += p.unpaidLateFinesCount;
    unpaidLateFines = roundCents(unpaidLateFines + p.unpaidLateFines);
    totalPendingDebt = roundCents(totalPendingDebt + p.pendingDebt);
    totalCombinedOwed = roundCents(totalCombinedOwed + p.combinedTotalOwed);
  }

  return {
    players,
    totalFeesOwed,
    totalFeesPaid,
    totalUnpaidFees,
    totalLossFinesOwed,
    groupBank,
    totalUnpaidLossFines,
    totalLateFinesCount,
    totalLateFinesOwed,
    paidLateFinesCount,
    paidLateFines,
    unpaidLateFinesCount,
    unpaidLateFines,
    combinedBank: roundCents(groupBank + paidLateFines),
    totalPendingDebt,
    totalCombinedOwed,
  };
}
