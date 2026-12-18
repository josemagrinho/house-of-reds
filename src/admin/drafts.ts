import type { Round } from '../../schema';

const DRAFT_PREFIX = 'hor_admin_draft_round_';

export function saveRoundDraft(seasonId: string, round: Round): void {
  try {
    window.localStorage.setItem(
      `${DRAFT_PREFIX}${seasonId}_${round.number}`,
      JSON.stringify(round),
    );
  } catch {
    // Ignore storage quota / privacy errors
  }
}

export function loadRoundDraft(seasonId: string, roundNumber: number): Round | null {
  try {
    const raw = window.localStorage.getItem(`${DRAFT_PREFIX}${seasonId}_${roundNumber}`);
    if (!raw) return null;
    return JSON.parse(raw) as Round;
  } catch {
    return null;
  }
}

export function clearRoundDraft(seasonId: string, roundNumber: number): void {
  try {
    window.localStorage.removeItem(`${DRAFT_PREFIX}${seasonId}_${roundNumber}`);
  } catch {
    // Ignore storage errors
  }
}
