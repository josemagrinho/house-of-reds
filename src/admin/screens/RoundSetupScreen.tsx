import { useMemo, useState } from 'react';
import { Dices, Hand, Lock, LockOpen, PlusCircle } from 'lucide-react';
import type { MultipleLetter, Round, Season, SeasonDataset } from '../../../schema';
import { StatusBadge } from '@/components/StatusBadge';
import { Button } from '@/components/ui/button';
import { indexMasterData } from '@/domain';
import { AdminCommitBar } from '../components/AdminCommitBar';
import type { GitHubApiClient, RepoSnapshot } from '../github';
import {
  canRedrawRound,
  closeRound,
  createNextRound,
  generateDrawSeed,
  redrawRound,
  reopenRound,
  roundFilePath,
  seasonFilePath,
  serializeJson,
  setManualDraw,
} from '../workflow';

function toLocalDateTimeInput(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function makeDefaultAssignments(
  players: readonly string[],
  existingDraw?: { A: readonly string[]; B: readonly string[] },
): Record<string, MultipleLetter> {
  const map: Record<string, MultipleLetter> = {};
  if (existingDraw) {
    for (const id of existingDraw.A) map[id] = 'A';
    for (const id of existingDraw.B) map[id] = 'B';
    return map;
  }
  const half = Math.floor(players.length / 2);
  players.forEach((id, idx) => {
    map[id] = idx < half ? 'A' : 'B';
  });
  return map;
}

function ManualDrawPicker({
  players,
  assignments,
  onChange,
  playerName,
  targetPerMultiple,
}: {
  players: readonly string[];
  assignments: Record<string, MultipleLetter>;
  onChange: (playerId: string, multiple: MultipleLetter) => void;
  playerName: (id: string) => string;
  targetPerMultiple: number;
}) {
  const countA = players.filter((id) => assignments[id] === 'A').length;
  const countB = players.filter((id) => assignments[id] === 'B').length;
  const isBalanced = countA === targetPerMultiple && countB === targetPerMultiple;

  return (
    <div className="space-y-3 rounded-md border border-border bg-muted/20 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-semibold">Assign each player to Multiple A or B</span>
        <span
          className={`font-semibold tabular-nums ${
            isBalanced
              ? 'text-emerald-600 dark:text-emerald-400'
              : 'text-amber-600 dark:text-amber-400'
          }`}
        >
          A: {countA}/{targetPerMultiple} · B: {countB}/{targetPerMultiple}
        </span>
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        {[...players]
          .sort((a, b) => playerName(a).localeCompare(playerName(b), 'pt'))
          .map((id) => {
            const current = assignments[id] ?? 'A';
            return (
              <div
                key={id}
                className="flex items-center justify-between gap-2 rounded-md border border-border bg-card px-3 py-1.5 text-xs"
              >
                <span className="truncate font-medium">{playerName(id)}</span>
                <div className="flex shrink-0 items-center gap-1">
                  {(['A', 'B'] as const).map((letter) => (
                    <Button
                      key={letter}
                      type="button"
                      size="sm"
                      variant={current === letter ? 'default' : 'outline'}
                      onClick={() => onChange(id, letter)}
                      className="h-7 w-8 px-0 text-xs font-bold"
                    >
                      {letter}
                    </Button>
                  ))}
                </div>
              </div>
            );
          })}
      </div>
    </div>
  );
}

export function RoundSetupScreen({
  client,
  snapshot,
  seasonDataset,
  onCommitted,
  onReload,
  isReloading,
}: {
  client: GitHubApiClient;
  snapshot: RepoSnapshot;
  seasonDataset: SeasonDataset;
  onCommitted: (nextFiles: Record<string, string>, newHeadSha: string) => void;
  onReload: () => void;
  isReloading: boolean;
}) {
  const seasonId = seasonDataset.season.id;
  const targetPerMultiple = seasonDataset.season.rules.tipsPerMultiple;
  const master = useMemo(
    () => (snapshot.dataset ? indexMasterData(snapshot.dataset) : null),
    [snapshot.dataset],
  );
  const sortedRounds = useMemo(
    () => [...seasonDataset.rounds].sort((a, b) => b.number - a.number),
    [seasonDataset.rounds],
  );

  const nextRoundNum = (sortedRounds[0]?.number ?? 0) + 1;
  const [mode, setMode] = useState<'existing' | 'create'>('existing');
  const [selectedRoundNum, setSelectedRoundNum] = useState<number>(sortedRounds[0]?.number ?? 1);

  // Create-new-round form state
  const [newClosesAt, setNewClosesAt] = useState('');
  const [createDrawMode, setCreateDrawMode] = useState<'seeded' | 'manual'>('seeded');
  const [newSeed, setNewSeed] = useState(() => generateDrawSeed(nextRoundNum));
  const [manualAssignments, setManualAssignments] = useState<Record<string, MultipleLetter>>(() =>
    makeDefaultAssignments(seasonDataset.season.players),
  );

  // Existing-round manual draw editor toggle
  const [showExistingManual, setShowExistingManual] = useState(false);

  // Pending modification state
  const [stagedRound, setStagedRound] = useState<Round | null>(null);
  const [stagedSeason, setStagedSeason] = useState<Season | null>(null);
  const [defaultMessage, setDefaultMessage] = useState('');
  const [reopenReason, setReopenReason] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);

  const currentRound =
    stagedRound ??
    seasonDataset.rounds.find((r) => r.number === selectedRoundNum) ??
    sortedRounds[0];

  const nextFiles = useMemo<Record<string, string>>(() => {
    const out = { ...snapshot.files };
    if (stagedSeason) {
      out[seasonFilePath(seasonId)] = serializeJson(stagedSeason);
    }
    if (stagedRound) {
      out[roundFilePath(seasonId, stagedRound.number)] = serializeJson(stagedRound);
    }
    return out;
  }, [snapshot.files, stagedSeason, stagedRound, seasonId]);

  function clearStaged() {
    setStagedRound(null);
    setStagedSeason(null);
    setDefaultMessage('');
    setReopenReason('');
    setActionError(null);
    setShowExistingManual(false);
  }

  const manualA = seasonDataset.season.players.filter((id) => manualAssignments[id] === 'A');
  const manualB = seasonDataset.season.players.filter((id) => manualAssignments[id] === 'B');
  const isManualBalanced =
    manualA.length === targetPerMultiple && manualB.length === targetPerMultiple;

  function handleStageCreateRound() {
    setActionError(null);
    try {
      const opensAt = new Date().toISOString();
      const closesAt = newClosesAt ? new Date(newClosesAt).toISOString() : null;
      const created =
        createDrawMode === 'manual'
          ? createNextRound(seasonDataset, {
              opensAt,
              closesAt,
              manualDraw: { A: manualA, B: manualB },
              initialStatus: 'open',
            })
          : createNextRound(seasonDataset, {
              opensAt,
              closesAt,
              seed: newSeed,
              initialStatus: 'open',
            });

      setStagedSeason(created.season);
      setStagedRound(created.round);
      setDefaultMessage(
        createDrawMode === 'manual'
          ? `round ${created.round.number}: open + manual draw`
          : `round ${created.round.number}: open + draw (seed ${newSeed})`,
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to create round.');
    }
  }

  function handleRedraw() {
    if (!currentRound) return;
    setActionError(null);
    try {
      const freshSeed = generateDrawSeed(currentRound.number);
      const updated = redrawRound(currentRound, seasonDataset.season.players, freshSeed);
      setStagedRound(updated);
      setShowExistingManual(false);
      setDefaultMessage(`round ${updated.number}: redraw (seed ${freshSeed})`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Cannot redraw.');
    }
  }

  function handleApplyExistingManualDraw() {
    if (!currentRound) return;
    setActionError(null);
    try {
      const updated = setManualDraw(currentRound, seasonDataset.season.players, manualA, manualB);
      setStagedRound(updated);
      setShowExistingManual(false);
      setDefaultMessage(`round ${updated.number}: manual draw`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Cannot apply manual draw.');
    }
  }

  function handleCloseRound() {
    if (!currentRound) return;
    setActionError(null);
    try {
      const expected = targetPerMultiple * 2;
      const closed = closeRound(currentRound, expected);
      setStagedRound(closed);
      setDefaultMessage(`round ${closed.number}: close entry`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Cannot close round.');
    }
  }

  function handleReopenRound() {
    if (!currentRound) return;
    setActionError(null);
    try {
      const res = reopenRound(currentRound, reopenReason);
      setStagedRound(res.round);
      setDefaultMessage(res.commitMessage);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Cannot reopen round.');
    }
  }

  function handleUpdateClosesAt(value: string) {
    if (!currentRound || currentRound.status === 'settled') return;
    const closesAt = value ? new Date(value).toISOString() : null;
    setStagedRound({ ...currentRound, closesAt });
    setDefaultMessage(`round ${currentRound.number}: update closing date`);
  }

  const playerName = (id: string) => master?.playersById.get(id)?.name ?? id;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          size="sm"
          variant={mode === 'existing' ? 'default' : 'outline'}
          onClick={() => {
            setMode('existing');
            clearStaged();
          }}
        >
          Manage Existing Round
        </Button>
        <Button
          type="button"
          size="sm"
          variant={mode === 'create' ? 'default' : 'outline'}
          onClick={() => {
            setMode('create');
            clearStaged();
            setNewSeed(generateDrawSeed(nextRoundNum));
            setManualAssignments(makeDefaultAssignments(seasonDataset.season.players));
          }}
        >
          <PlusCircle className="mr-1.5 h-4 w-4" />
          Create Round {nextRoundNum}
        </Button>
      </div>

      {mode === 'create' ? (
        <div className="space-y-4 rounded-lg border border-border bg-card p-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold">Create Round {nextRoundNum}</h2>
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                size="sm"
                variant={createDrawMode === 'seeded' ? 'default' : 'outline'}
                onClick={() => setCreateDrawMode('seeded')}
              >
                <Dices className="mr-1.5 h-3.5 w-3.5" />
                Random (Seeded)
              </Button>
              <Button
                type="button"
                size="sm"
                variant={createDrawMode === 'manual' ? 'default' : 'outline'}
                onClick={() => setCreateDrawMode('manual')}
              >
                <Hand className="mr-1.5 h-3.5 w-3.5" />
                Manual Pick
              </Button>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1 text-xs font-medium text-muted-foreground">
              <span>Closing date &amp; time (optional)</span>
              <input
                type="datetime-local"
                value={newClosesAt}
                onChange={(e) => setNewClosesAt(e.target.value)}
                className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-sm text-foreground"
              />
            </label>

            {createDrawMode === 'seeded' ? (
              <div className="space-y-1">
                <label
                  htmlFor="draw-seed-input"
                  className="text-xs font-medium text-muted-foreground"
                >
                  Draw seed
                </label>
                <div className="flex gap-2">
                  <input
                    id="draw-seed-input"
                    type="text"
                    value={newSeed}
                    onChange={(e) => setNewSeed(e.target.value)}
                    className="h-9 flex-1 rounded-md border border-input bg-background px-2.5 font-mono text-sm text-foreground"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setNewSeed(generateDrawSeed(nextRoundNum))}
                  >
                    <Dices className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ) : null}
          </div>

          {createDrawMode === 'manual' ? (
            <ManualDrawPicker
              players={seasonDataset.season.players}
              assignments={manualAssignments}
              onChange={(playerId, letter) =>
                setManualAssignments((prev) => ({ ...prev, [playerId]: letter }))
              }
              playerName={playerName}
              targetPerMultiple={targetPerMultiple}
            />
          ) : null}

          <Button
            type="button"
            size="sm"
            disabled={createDrawMode === 'manual' && !isManualBalanced}
            onClick={handleStageCreateRound}
          >
            {createDrawMode === 'manual' ? (
              <>
                <Hand className="mr-1.5 h-4 w-4" />
                Stage Round {nextRoundNum} with Manual Draw
              </>
            ) : (
              <>
                <Dices className="mr-1.5 h-4 w-4" />
                Generate Round {nextRoundNum} &amp; Preview Draw
              </>
            )}
          </Button>
        </div>
      ) : (
        <div className="space-y-4 rounded-lg border border-border bg-card p-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="flex items-center gap-2 text-sm font-medium">
              <span>Round:</span>
              <select
                value={selectedRoundNum}
                onChange={(e) => {
                  setSelectedRoundNum(Number(e.target.value));
                  clearStaged();
                }}
                className="h-9 rounded-md border border-input bg-background px-2.5 text-sm"
              >
                {sortedRounds.map((r) => (
                  <option key={r.number} value={r.number}>
                    Round {r.number} ({r.status})
                  </option>
                ))}
              </select>
            </label>
            {currentRound ? <StatusBadge status={currentRound.status} /> : null}
          </div>

          {currentRound ? (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="space-y-1 text-xs font-medium text-muted-foreground">
                  <span>Closing date &amp; time</span>
                  <input
                    type="datetime-local"
                    disabled={currentRound.status === 'settled'}
                    value={toLocalDateTimeInput(currentRound.closesAt)}
                    onChange={(e) => handleUpdateClosesAt(e.target.value)}
                    className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-sm text-foreground disabled:opacity-50"
                  />
                </label>
                <div className="flex flex-wrap items-end gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={!canRedrawRound(currentRound)}
                    onClick={handleRedraw}
                  >
                    <Dices className="mr-1.5 h-4 w-4" />
                    Random Redraw
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={showExistingManual ? 'default' : 'outline'}
                    disabled={!canRedrawRound(currentRound)}
                    onClick={() => {
                      setManualAssignments(
                        makeDefaultAssignments(seasonDataset.season.players, currentRound.draw),
                      );
                      setShowExistingManual((v) => !v);
                    }}
                  >
                    <Hand className="mr-1.5 h-4 w-4" />
                    Manual Pick
                  </Button>
                  {currentRound.status === 'open' || currentRound.status === 'draft' ? (
                    <Button type="button" size="sm" variant="outline" onClick={handleCloseRound}>
                      <Lock className="mr-1.5 h-4 w-4" />
                      Close entry
                    </Button>
                  ) : null}
                  {currentRound.status === 'closed' ? (
                    <Button type="button" size="sm" variant="outline" onClick={handleReopenRound}>
                      <LockOpen className="mr-1.5 h-4 w-4" />
                      Reopen for tip editing
                    </Button>
                  ) : null}
                </div>
              </div>

              {showExistingManual && canRedrawRound(currentRound) ? (
                <div className="space-y-3">
                  <ManualDrawPicker
                    players={seasonDataset.season.players}
                    assignments={manualAssignments}
                    onChange={(playerId, letter) =>
                      setManualAssignments((prev) => ({ ...prev, [playerId]: letter }))
                    }
                    playerName={playerName}
                    targetPerMultiple={targetPerMultiple}
                  />
                  <Button
                    type="button"
                    size="sm"
                    disabled={!isManualBalanced}
                    onClick={handleApplyExistingManualDraw}
                  >
                    Apply Manual Draw
                  </Button>
                </div>
              ) : null}

              {currentRound.status === 'settled' ? (
                <div className="space-y-2 rounded-md border border-amber-500/30 bg-amber-500/10 p-3">
                  <div className="text-xs font-semibold text-amber-800 dark:text-amber-200">
                    Settled round is locked (plan §8.4)
                  </div>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <input
                      type="text"
                      value={reopenReason}
                      onChange={(e) => setReopenReason(e.target.value)}
                      placeholder="Reason to reopen (recorded in git commit message)"
                      className="h-9 flex-1 rounded-md border border-input bg-background px-3 text-xs"
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={!reopenReason.trim()}
                      onClick={handleReopenRound}
                    >
                      <LockOpen className="mr-1.5 h-3.5 w-3.5" />
                      Reopen round
                    </Button>
                  </div>
                </div>
              ) : null}
            </>
          ) : null}
        </div>
      )}

      {actionError ? (
        <p role="alert" className="text-xs text-destructive">
          {actionError}
        </p>
      ) : null}

      {/* Draw A / B display */}
      {currentRound ? (
        <div className="rounded-lg border border-border bg-card p-4 shadow-xs">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold">
              Round {currentRound.number} Draw ({currentRound.tips.length} tips entered)
            </h3>
            <span className="font-mono text-xs text-muted-foreground">
              seed: {currentRound.draw.seed ?? 'null (manual / imported)'}
            </span>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <div className="mb-1.5 text-xs font-semibold text-muted-foreground uppercase">
                Multiple A ({currentRound.draw.A.length})
              </div>
              <ol className="list-decimal space-y-1 pl-5 text-sm">
                {[...currentRound.draw.A]
                  .sort((a, b) => playerName(a).localeCompare(playerName(b), 'pt'))
                  .map((id) => (
                    <li key={id}>{playerName(id)}</li>
                  ))}
              </ol>
            </div>
            <div>
              <div className="mb-1.5 text-xs font-semibold text-muted-foreground uppercase">
                Multiple B ({currentRound.draw.B.length})
              </div>
              <ol className="list-decimal space-y-1 pl-5 text-sm">
                {[...currentRound.draw.B]
                  .sort((a, b) => playerName(a).localeCompare(playerName(b), 'pt'))
                  .map((id) => (
                    <li key={id}>{playerName(id)}</li>
                  ))}
              </ol>
            </div>
          </div>
        </div>
      ) : null}

      {stagedRound ? (
        <AdminCommitBar
          client={client}
          snapshot={snapshot}
          nextFiles={nextFiles}
          defaultMessage={defaultMessage || `round ${stagedRound.number}: update`}
          onCommitted={(files, sha) => {
            onCommitted(files, sha);
            setSelectedRoundNum(stagedRound.number);
            setMode('existing');
            clearStaged();
          }}
          onReload={onReload}
          isReloading={isReloading}
          onDiscard={clearStaged}
        />
      ) : null}
    </div>
  );
}
