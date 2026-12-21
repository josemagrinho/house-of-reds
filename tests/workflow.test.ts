import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { Round, Tip } from '../schema';
import {
  canRedrawRound,
  closeRound,
  createNextRound,
  formatDebtMessage,
  formatRoundOpenMessage,
  markAllPaidForPlayer,
  paymentsFilePath,
  redrawRound,
  reopenRound,
  roundFilePath,
  runSeededDraw,
  seasonFilePath,
  serializeJson,
  setManualDraw,
  setPlayerMultipleInRound,
  settleRound,
  summarizeSettlePreview,
  togglePaymentRecord,
  validateRepoFiles,
} from '@/admin';

function readAllDataFiles(dataDir: string): Record<string, string> {
  const files: Record<string, string> = {};
  const masterDir = join(dataDir, 'master');
  for (const name of readdirSync(masterDir)) {
    if (!name.endsWith('.json')) continue;
    files[`data/master/${name}`] = readFileSync(join(masterDir, name), 'utf8');
  }

  const s4Dir = join(dataDir, 'seasons', 's4');
  files['data/seasons/s4/season.json'] = readFileSync(join(s4Dir, 'season.json'), 'utf8');
  files['data/seasons/s4/payments.json'] = readFileSync(join(s4Dir, 'payments.json'), 'utf8');

  const roundsDir = join(s4Dir, 'rounds');
  for (const name of readdirSync(roundsDir)) {
    if (!name.endsWith('.json')) continue;
    files[`data/seasons/s4/rounds/${name}`] = readFileSync(join(roundsDir, name), 'utf8');
  }

  return files;
}

describe('Seeded draw and WhatsApp messages (plan §8.2, §8.5)', () => {
  const players = Array.from({ length: 14 }, (_, i) => `player-${i + 1}`);

  it('produces a deterministic 7/7 A/B draw for a given seed', () => {
    const draw1 = runSeededDraw(players, 's4-r20-seed');
    const draw2 = runSeededDraw(players, 's4-r20-seed');
    const draw3 = runSeededDraw(players, 's4-r20-other');

    expect(draw1).toEqual(draw2);
    expect(draw1.A).toHaveLength(7);
    expect(draw1.B).toHaveLength(7);
    expect(new Set([...draw1.A, ...draw1.B]).size).toBe(14);
    expect(draw1.A).not.toEqual(draw3.A);
  });

  it('supports manual A/B draw on round creation and redraw, rejecting unbalanced splits', () => {
    const dataDir = resolve(import.meta.dirname, '..', 'data');
    const files = readAllDataFiles(dataDir);
    const { dataset } = validateRepoFiles(files);
    const s4 = dataset!.seasons.find((s) => s.season.id === 's4')!;

    const manualA = s4.season.players.slice(0, 7);
    const manualB = s4.season.players.slice(7, 14);

    const created = createNextRound(s4, {
      opensAt: '2026-12-19T10:00:00Z',
      closesAt: null,
      manualDraw: { A: manualA, B: manualB },
    });
    expect(created.round.draw.seed).toBeNull();
    expect(created.round.draw.A).toEqual(manualA);
    expect(created.round.draw.B).toEqual(manualB);

    // Unbalanced 8/6 split must throw
    expect(() =>
      setManualDraw(
        created.round,
        s4.season.players,
        s4.season.players.slice(0, 8),
        s4.season.players.slice(8, 14),
      ),
    ).toThrow(/7 players to A and 7 to B/i);

    // Valid swapped manual draw succeeds
    const swapped = setManualDraw(created.round, s4.season.players, manualB, manualA);
    expect(swapped.draw.seed).toBeNull();
    expect(swapped.draw.A).toEqual(manualB);

    // Moving a player's multiple at tip-entry level keeps draw and tip.multiple in sync
    const pFromA = swapped.draw.A[0]!;
    const pFromB = swapped.draw.B[0]!;
    const withOneTip: Round = {
      ...swapped,
      tips: [{ player: pFromA, multiple: 'A', status: 'no_bet' }],
    };
    const moved1 = setPlayerMultipleInRound(withOneTip, pFromA, 'B');
    expect(moved1.draw.B).toContain(pFromA);
    expect(moved1.tips[0]?.multiple).toBe('B');
    const moved2 = setPlayerMultipleInRound(moved1, pFromB, 'A');
    expect(moved2.draw.A).toHaveLength(7);
    expect(moved2.draw.B).toHaveLength(7);
    expect(moved2.draw.A).toContain(pFromB);
  });

  it('formats Portuguese Round Open and Livro do Judeu messages', () => {
    const openMsg = formatRoundOpenMessage(20, '2026-12-20T14:30:00');
    expect(openMsg).toContain('🔴 *HOUSE OF REDS T4* 🔴');
    expect(openMsg).toContain('Janela *Aposta 20* aberta!');
    expect(openMsg).toContain('⏰ Fecho: 20/12, 14:30');
    expect(openMsg).toContain('Enviem as vossas tips! 🎯');

    const dataDir = resolve(import.meta.dirname, '..', 'data');
    const files = readAllDataFiles(dataDir);
    const { dataset } = validateRepoFiles(files);
    const s4 = dataset!.seasons.find((s) => s.season.id === 's4')!;
    const r19Rounds = s4.rounds.filter((r) => r.number <= 19);
    const allPaid = r19Rounds.flatMap((round) => [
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

    const makeDatasetWithPayments = (payments: typeof allPaid) => ({
      ...dataset!,
      seasons: dataset!.seasons.map((s) =>
        s.season.id === 's4'
          ? {
              season: { ...s4.season, rounds: s4.season.rounds.filter((n) => n <= 19) },
              rounds: r19Rounds,
              payments: { payments },
            }
          : s,
      ),
    });

    const unpaidKeys = new Set([
      'jose-magrinho:18:fee',
      'jose-magrinho:19:fee',
      'jose-magrinho:19:late_fine',
      'pedro-gaitas:1:fee',
      'pedro-gaitas:1:fine',
    ]);
    const debtMsg = formatDebtMessage(
      makeDatasetWithPayments(
        allPaid.filter((p) => !unpaidKeys.has(`${p.player}:${p.round}:${p.kind}`)),
      ),
      's4',
    );

    expect(debtMsg).toContain('*Livro do Judeu:*');
    expect(debtMsg).toContain('José Magrinho - €4.00 + €5.00 (1x) multa atraso');
    expect(debtMsg).toContain('Pedro Gaitas - €7.00');

    const settledMsg = formatDebtMessage(makeDatasetWithPayments(allPaid), 's4');
    expect(settledMsg).toBe('*Livro do Judeu:*\nNenhuma dívida pendente!');
  });
});

describe('Full Round 20 lifecycle end-to-end (create -> draw -> tips -> close -> settle -> reopen -> money)', () => {
  const dataDir = resolve(import.meta.dirname, '..', 'data');
  const baseFiles = readAllDataFiles(dataDir);
  const baseValidated = validateRepoFiles(baseFiles);
  const dataset = baseValidated.dataset!;
  const s4 = dataset.seasons.find((s) => s.season.id === 's4')!;

  it('runs a full next-round lifecycle from start to finish and passes M1 validation at every step', () => {
    const expectedNextNum = Math.max(...s4.season.rounds) + 1;

    // 1. Create next round with seeded draw
    const created = createNextRound(s4, {
      opensAt: '2026-12-19T10:00:00Z',
      closesAt: '2026-12-20T14:00:00Z',
      seed: 'next-round-test-seed',
    });
    expect(created.round.number).toBe(expectedNextNum);
    expect(created.round.status).toBe('open');
    expect(canRedrawRound(created.round)).toBe(true);

    // 2. Redraw is allowed while 0 tips exist
    const redrawn = redrawRound(created.round, s4.season.players, 'r20-second-seed');
    expect(redrawn.draw.seed).toBe('r20-second-seed');

    // Closing with 0 tips must throw
    expect(() => closeRound(redrawn, 14)).toThrow(/expected 14/i);

    // 3. Enter 14 tips (13 active + 1 no_bet, plus late fine, note, kickoffAt, and booster override)
    const teams = dataset.teams.teams;
    const tips: Tip[] = [];
    const ordered = [
      ...redrawn.draw.A.map((player) => ({ player, multiple: 'A' as const })),
      ...redrawn.draw.B.map((player) => ({ player, multiple: 'B' as const })),
    ];

    ordered.forEach(({ player, multiple }, idx) => {
      if (idx === 13) {
        tips.push({ player, multiple, status: 'no_bet' });
      } else {
        tips.push({
          player,
          multiple,
          competition: 'primeira-liga',
          home: teams[idx * 2]!.id,
          away: teams[idx * 2 + 1]!.id,
          market: 'resultado',
          period: 'TR',
          selection: 'Casa',
          odds: 1.5,
          kickoffAt: '2026-12-20T16:00:00Z',
          note: idx === 0 ? 'Gyökeres' : null,
          status: 'pending',
        });
      }
    });

    const withTips: Round = {
      ...redrawn,
      tips,
      lateFines: [{ player: ordered[13]!.player }],
      multipleOverrides: {
        A: { totalOdds: 18.5, reason: 'bookmaker booster' },
      },
    };
    expect(canRedrawRound(withTips)).toBe(false);

    // 4. Close Round 20
    const closed = closeRound(withTips, 14);
    expect(closed.status).toBe('closed');

    // Settling while tips are still pending must throw
    expect(() => settleRound(closed)).toThrow(/pending/i);

    // 5. Mark results and settle Round 20 (10 won, 3 lost, 1 no_bet)
    const marked: Round = {
      ...closed,
      tips: closed.tips.map((tip, idx) =>
        tip.status === 'no_bet' ? tip : { ...tip, status: idx < 10 ? 'won' : 'lost' },
      ),
    };
    const preview = summarizeSettlePreview(marked, created.season);
    expect(preview.multipleA.isOverridden).toBe(true);
    expect(preview.multipleA.effectiveOdds).toBe(18.5);
    expect(preview.multipleA.status).toBe('won');
    expect(preview.multipleB.status).toBe('lost');
    expect(preview.totalLossFines).toBe(15); // 3 lost @ 1.50 -> 3 × €5

    const settled = settleRound(marked);
    expect(settled.round.status).toBe('settled');
    expect(settled.won).toBe(10);
    expect(settled.lost).toBe(3);
    expect(settled.noBet).toBe(1);

    // 6. Reopen requires a non-empty reason for settled rounds and unlocks back to open
    expect(() => reopenRound(settled.round, '   ')).toThrow(/reason/i);
    const reopened = reopenRound(settled.round, 'fix wrong odds on tip 3');
    expect(reopened.round.status).toBe('open');
    expect(reopened.commitMessage).toBe(
      `round ${expectedNextNum}: reopen (fix wrong odds on tip 3)`,
    );

    // Reopening a closed round also returns to open (reason optional)
    const reclosed = closeRound(reopened.round, 14);
    const reopenedFromClosed = reopenRound(reclosed, '');
    expect(reopenedFromClosed.round.status).toBe('open');

    // 7. Re-settle and mark payments paid for one player
    const resettled = settleRound(reopened.round).round;
    const nextPayments = togglePaymentRecord(
      markAllPaidForPlayer(s4, 'jose-magrinho', '2026-12-21'),
      { player: ordered[13]!.player, round: expectedNextNum, kind: 'late_fine' },
      true,
      '2026-12-21',
    );

    const nextFiles: Record<string, string> = {
      ...baseFiles,
      [seasonFilePath('s4')]: serializeJson(created.season),
      [roundFilePath('s4', expectedNextNum)]: serializeJson(resettled),
      [paymentsFilePath('s4')]: serializeJson(nextPayments),
    };

    const validation = validateRepoFiles(nextFiles);
    expect(validation.errors).toEqual([]);
    expect(validation.valid).toBe(true);
  });
});
