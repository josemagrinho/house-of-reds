import {
  isActiveTip,
  type Dataset,
  type MultipleLetter,
  type Payment,
  type PaymentKind,
  type PaymentsFile,
  type Round,
  type Season,
  type SeasonDataset,
} from '../../schema';
import { calcMoneySummary, calcMultipleOutcome, calcTipLossFine, indexMasterData } from '@/domain';

/** Lowercase ASCII kebab-case slug helper matching M1 schema rules. */
export function slugify(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** Deterministic 32-bit FNV-1a hash for seeding Mulberry32. */
function hashSeed(seed: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Deterministic Mulberry32 PRNG. */
function mulberry32(initial: number): () => number {
  let a = initial >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateDrawSeed(roundNumber: number): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `s4-r${roundNumber}-${rand}`;
}

/**
 * Deterministic seeded Fisher-Yates shuffle splitting players evenly into Multiples A and B.
 */
export function runSeededDraw(
  players: readonly string[],
  seed: string,
): { seed: string; A: string[]; B: string[] } {
  const trimmedSeed = seed.trim();
  if (!trimmedSeed) {
    throw new Error('Draw seed must not be empty');
  }
  if (players.length % 2 !== 0) {
    throw new Error(`Expected an even number of players for A/B draw, got ${players.length}`);
  }

  const copy = [...players];
  const rng = mulberry32(hashSeed(trimmedSeed));
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = copy[i]!;
    copy[i] = copy[j]!;
    copy[j] = tmp;
  }

  const half = copy.length / 2;
  return {
    seed: trimmedSeed,
    A: copy.slice(0, half),
    B: copy.slice(half),
  };
}

/**
 * WhatsApp "Round open" message in Portuguese (plan §8.5).
 */
export function formatRoundOpenMessage(roundNumber: number, closesAt: string | null): string {
  let closeLabel = 'TBD';
  if (closesAt) {
    const d = new Date(closesAt);
    if (!Number.isNaN(d.getTime())) {
      const dd = String(d.getDate()).padStart(2, '0');
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const hh = String(d.getHours()).padStart(2, '0');
      const min = String(d.getMinutes()).padStart(2, '0');
      closeLabel = `${dd}/${mm}, ${hh}:${min}`;
    }
  }

  return [
    '🔴 *HOUSE OF REDS T4* 🔴',
    `Janela *Aposta ${roundNumber}* aberta!`,
    `⏰ Fecho: ${closeLabel}`,
    'Enviem as vossas tips! 🎯',
  ].join('\n');
}

/**
 * WhatsApp "Livro do Judeu" debt message in Portuguese (plan §8.5).
 */
export function formatDebtMessage(dataset: Dataset, seasonId: string): string {
  const seasonDataset = dataset.seasons.find((s) => s.season.id === seasonId);
  if (!seasonDataset) {
    return '*Livro do Judeu:*\nNenhuma dívida pendente!';
  }

  const master = indexMasterData(dataset);
  const summary = calcMoneySummary(seasonDataset);

  const lines = summary.players
    .filter((p) => p.combinedTotalOwed > 0)
    .map((p) => {
      const name = master.playersById.get(p.playerId)?.name ?? p.playerId;
      const latePart =
        p.unpaidLateFines > 0
          ? `€${p.unpaidLateFines.toFixed(2)} (${p.unpaidLateFinesCount}x) multa atraso`
          : '';
      if (p.pendingDebt > 0 && latePart) {
        return { name, line: `${name} - €${p.pendingDebt.toFixed(2)} + ${latePart}` };
      }
      if (p.pendingDebt > 0) {
        return { name, line: `${name} - €${p.pendingDebt.toFixed(2)}` };
      }
      return { name, line: `${name} - ${latePart}` };
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'pt'))
    .map((item) => item.line);

  if (lines.length === 0) {
    return '*Livro do Judeu:*\nNenhuma dívida pendente!';
  }

  return ['*Livro do Judeu:*', ...lines].join('\n');
}

export function roundFilePath(seasonId: string, roundNumber: number): string {
  return `data/seasons/${seasonId}/rounds/${String(roundNumber).padStart(2, '0')}.json`;
}

export function seasonFilePath(seasonId: string): string {
  return `data/seasons/${seasonId}/season.json`;
}

export function paymentsFilePath(seasonId: string): string {
  return `data/seasons/${seasonId}/payments.json`;
}

export function serializeJson(value: unknown): string {
  return `${JSON.stringify(value, null, 2)}\n`;
}

export function canRedrawRound(round: Round): boolean {
  return (round.status === 'draft' || round.status === 'open') && round.tips.length === 0;
}

export function canEditRoundTips(round: Round): boolean {
  return round.status === 'draft' || round.status === 'open';
}

export function validateManualDraw(
  players: readonly string[],
  A: readonly string[],
  B: readonly string[],
): { seed: null; A: string[]; B: string[] } {
  if (players.length % 2 !== 0) {
    throw new Error(`Expected an even number of players for A/B draw, got ${players.length}`);
  }
  const half = players.length / 2;
  if (A.length !== half || B.length !== half) {
    throw new Error(
      `Manual draw must assign ${half} players to A and ${half} to B (got A=${A.length}, B=${B.length}).`,
    );
  }
  const playerSet = new Set(players);
  const combined = new Set([...A, ...B]);
  if (combined.size !== players.length) {
    throw new Error('Manual draw has duplicate or missing players.');
  }
  for (const id of combined) {
    if (!playerSet.has(id)) {
      throw new Error(`Unknown player "${id}" in manual draw.`);
    }
  }
  return { seed: null, A: [...A], B: [...B] };
}

export function createNextRound(
  seasonDataset: SeasonDataset,
  options: {
    opensAt: string | null;
    closesAt: string | null;
    seed?: string;
    manualDraw?: { A: readonly string[]; B: readonly string[] };
    initialStatus?: 'draft' | 'open';
  },
): { season: Season; round: Round } {
  const maxRound = seasonDataset.season.rounds.reduce((max, n) => Math.max(max, n), 0);
  const nextNumber = maxRound + 1;
  const draw = options.manualDraw
    ? validateManualDraw(seasonDataset.season.players, options.manualDraw.A, options.manualDraw.B)
    : runSeededDraw(seasonDataset.season.players, options.seed ?? generateDrawSeed(nextNumber));

  const round: Round = {
    number: nextNumber,
    status: options.initialStatus ?? 'open',
    opensAt: options.opensAt,
    closesAt: options.closesAt,
    draw,
    tips: [],
    lateFines: [],
  };

  const season: Season = {
    ...seasonDataset.season,
    rounds: [...seasonDataset.season.rounds, nextNumber],
  };

  return { season, round };
}

export function redrawRound(round: Round, players: readonly string[], seed: string): Round {
  if (!canRedrawRound(round)) {
    throw new Error('Cannot redraw once tips have been entered or round is closed/settled.');
  }
  return {
    ...round,
    draw: runSeededDraw(players, seed),
  };
}

export function setManualDraw(
  round: Round,
  players: readonly string[],
  A: readonly string[],
  B: readonly string[],
): Round {
  if (!canRedrawRound(round)) {
    throw new Error('Cannot edit draw once tips have been entered or round is closed/settled.');
  }
  return {
    ...round,
    draw: validateManualDraw(players, A, B),
  };
}

export function closeRound(round: Round, expectedTips: number): Round {
  if (round.status !== 'open' && round.status !== 'draft') {
    throw new Error(`Only draft or open rounds can be closed (current: ${round.status}).`);
  }
  if (round.tips.length !== expectedTips) {
    throw new Error(`Cannot close round: has ${round.tips.length} tips, expected ${expectedTips}.`);
  }
  return {
    ...round,
    status: 'closed',
  };
}

export function settleRound(round: Round): {
  round: Round;
  won: number;
  lost: number;
  push: number;
  noBet: number;
} {
  if (round.status !== 'closed' && round.status !== 'open') {
    throw new Error(`Only open or closed rounds can be settled (current: ${round.status}).`);
  }
  const hasPending = round.tips.some((tip) => tip.status === 'pending');
  if (hasPending) {
    throw new Error('Cannot settle round while any tip is still pending.');
  }

  let won = 0;
  let lost = 0;
  let push = 0;
  let noBet = 0;
  for (const tip of round.tips) {
    if (!isActiveTip(tip)) noBet += 1;
    else if (tip.status === 'won') won += 1;
    else if (tip.status === 'lost') lost += 1;
    else if (tip.status === 'push') push += 1;
  }

  return {
    round: { ...round, status: 'settled' },
    won,
    lost,
    push,
    noBet,
  };
}

export function reopenRound(round: Round, reason: string): { round: Round; commitMessage: string } {
  if (round.status !== 'settled' && round.status !== 'closed') {
    throw new Error('Only closed or settled rounds can be reopened.');
  }
  const trimmed = reason.trim();
  if (round.status === 'settled' && !trimmed) {
    throw new Error('A reason is required to reopen a settled round.');
  }
  return {
    round: { ...round, status: 'open' },
    commitMessage: trimmed
      ? `round ${round.number}: reopen (${trimmed})`
      : `round ${round.number}: reopen entry`,
  };
}

export function summarizeSettlePreview(round: Round, season: Season) {
  const multipleA = calcMultipleOutcome(round, 'A', season.rules);
  const multipleB = calcMultipleOutcome(round, 'B', season.rules);
  const totalLossFines = round.tips.reduce(
    (acc, tip) => acc + calcTipLossFine(tip, season.rules),
    0,
  );
  return { multipleA, multipleB, totalLossFines };
}

export function togglePaymentRecord(
  paymentsFile: PaymentsFile,
  entry: { player: string; round: number; kind: PaymentKind },
  paid: boolean,
  paidAt: string | null = new Date().toISOString().slice(0, 10),
): PaymentsFile {
  const exists = paymentsFile.payments.some(
    (p) => p.player === entry.player && p.round === entry.round && p.kind === entry.kind,
  );

  if (paid && !exists) {
    const next: Payment = {
      player: entry.player,
      round: entry.round,
      kind: entry.kind,
      paidAt,
    };
    return { payments: [...paymentsFile.payments, next] };
  }

  if (!paid && exists) {
    return {
      payments: paymentsFile.payments.filter(
        (p) => !(p.player === entry.player && p.round === entry.round && p.kind === entry.kind),
      ),
    };
  }

  return paymentsFile;
}

/** One-tap "Mark all paid" for a single player (plan §8.2). */
export function markAllPaidForPlayer(
  seasonDataset: SeasonDataset,
  playerId: string,
  paidAt: string | null = new Date().toISOString().slice(0, 10),
): PaymentsFile {
  const summary = calcMoneySummary(seasonDataset);
  const playerMoney = summary.players.find((p) => p.playerId === playerId);
  if (!playerMoney || playerMoney.unpaidItems.length === 0) {
    return seasonDataset.payments;
  }

  let next = seasonDataset.payments;
  for (const item of playerMoney.unpaidItems) {
    next = togglePaymentRecord(
      next,
      { player: playerId, round: item.roundNumber, kind: item.kind },
      true,
      paidAt,
    );
  }
  return next;
}

export function getPlayerMultipleFromDraw(round: Round, playerId: string): MultipleLetter {
  return round.draw.A.includes(playerId) ? 'A' : 'B';
}

/**
 * Moves a player between Multiple A and B inside an open/draft round,
 * keeping `round.draw` and any existing tip's `multiple` field in sync.
 */
export function setPlayerMultipleInRound(
  round: Round,
  playerId: string,
  target: MultipleLetter,
): Round {
  if (!canEditRoundTips(round)) {
    throw new Error('Cannot change multiple assignment on a closed or settled round.');
  }
  const inA = round.draw.A.includes(playerId);
  const inB = round.draw.B.includes(playerId);
  if ((target === 'A' && inA) || (target === 'B' && inB)) {
    return round;
  }

  const nextA =
    target === 'A'
      ? [...round.draw.A.filter((id) => id !== playerId), playerId]
      : round.draw.A.filter((id) => id !== playerId);
  const nextB =
    target === 'B'
      ? [...round.draw.B.filter((id) => id !== playerId), playerId]
      : round.draw.B.filter((id) => id !== playerId);

  const nextTips = round.tips.map((tip) =>
    tip.player === playerId ? { ...tip, multiple: target } : tip,
  );

  return {
    ...round,
    draw: {
      seed: null,
      A: nextA,
      B: nextB,
    },
    tips: nextTips,
  };
}
