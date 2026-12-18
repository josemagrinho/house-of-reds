import { useMemo, useState } from 'react';
import { Dices, Lock, LockOpen, PlusCircle } from 'lucide-react';
import type { Round, Season, SeasonDataset } from '../../../schema';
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
} from '../workflow';

function toLocalDateTimeInput(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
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
  const [newSeed, setNewSeed] = useState(() => generateDrawSeed(nextRoundNum));

  // Pending modification state (for existing round actions or newly staged round)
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
  }

  function handleStageCreateRound() {
    setActionError(null);
    try {
      const opensAt = new Date().toISOString();
      const closesAt = newClosesAt ? new Date(newClosesAt).toISOString() : null;
      const created = createNextRound(seasonDataset, {
        opensAt,
        closesAt,
        seed: newSeed,
        initialStatus: 'open',
      });
      setStagedSeason(created.season);
      setStagedRound(created.round);
      setDefaultMessage(`round ${created.round.number}: open + draw (seed ${newSeed})`);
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
      setDefaultMessage(`round ${updated.number}: redraw (seed ${freshSeed})`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Cannot redraw.');
    }
  }

  function handleCloseRound() {
    if (!currentRound) return;
    setActionError(null);
    try {
      const expected = seasonDataset.season.rules.tipsPerMultiple * 2;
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
          }}
        >
          <PlusCircle className="mr-1.5 h-4 w-4" />
          Create Round {nextRoundNum}
        </Button>
      </div>

      {mode === 'create' ? (
        <div className="space-y-4 rounded-lg border border-border bg-card p-4 shadow-xs">
          <h2 className="text-base font-semibold">Create Round {nextRoundNum} + Seeded Draw</h2>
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
          </div>

          <Button type="button" size="sm" onClick={handleStageCreateRound}>
            <Dices className="mr-1.5 h-4 w-4" />
            Generate Round {nextRoundNum} &amp; Preview Draw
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
                    Redraw A/B
                  </Button>
                  {currentRound.status === 'open' || currentRound.status === 'draft' ? (
                    <Button type="button" size="sm" variant="outline" onClick={handleCloseRound}>
                      <Lock className="mr-1.5 h-4 w-4" />
                      Close entry
                    </Button>
                  ) : null}
                </div>
              </div>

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
              seed: {currentRound.draw.seed ?? 'null (imported)'}
            </span>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <div className="mb-1.5 text-xs font-semibold text-muted-foreground uppercase">
                Multiple A ({currentRound.draw.A.length})
              </div>
              <ol className="list-decimal space-y-1 pl-5 text-sm">
                {currentRound.draw.A.map((id) => (
                  <li key={id}>{playerName(id)}</li>
                ))}
              </ol>
            </div>
            <div>
              <div className="mb-1.5 text-xs font-semibold text-muted-foreground uppercase">
                Multiple B ({currentRound.draw.B.length})
              </div>
              <ol className="list-decimal space-y-1 pl-5 text-sm">
                {currentRound.draw.B.map((id) => (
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
