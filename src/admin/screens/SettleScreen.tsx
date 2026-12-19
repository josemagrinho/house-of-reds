import { useMemo, useState } from 'react';
import { Lock } from 'lucide-react';
import {
  isActiveTip,
  type ActiveTipStatus,
  type Dataset,
  type Round,
  type SeasonDataset,
} from '../../../schema';
import { BoostBadge, StatusBadge } from '@/components/StatusBadge';
import { Button } from '@/components/ui/button';
import { calcTipLossFine, formatTipLabel, indexMasterData } from '@/domain';
import { fmtEur, fmtOdds, fmtSignedEur } from '@/lib/format';
import { AdminCommitBar } from '../components/AdminCommitBar';
import type { GitHubApiClient, RepoSnapshot } from '../github';
import { roundFilePath, serializeJson, settleRound, summarizeSettlePreview } from '../workflow';

export function SettleScreen({
  client,
  snapshot,
  dataset,
  seasonDataset,
  onCommitted,
  onReload,
  isReloading,
}: {
  client: GitHubApiClient;
  snapshot: RepoSnapshot;
  dataset: Dataset;
  seasonDataset: SeasonDataset;
  onCommitted: (nextFiles: Record<string, string>, newHeadSha: string) => void;
  onReload: () => void;
  isReloading: boolean;
}) {
  const seasonId = seasonDataset.season.id;
  const master = useMemo(() => indexMasterData(dataset), [dataset]);
  const sortedRounds = useMemo(
    () => [...seasonDataset.rounds].sort((a, b) => b.number - a.number),
    [seasonDataset.rounds],
  );

  const defaultRound =
    sortedRounds.find((r) => r.status === 'closed' || r.status === 'open') ?? sortedRounds[0];

  const [selectedRoundNum, setSelectedRoundNum] = useState<number>(defaultRound?.number ?? 1);
  const baseRound =
    seasonDataset.rounds.find((r) => r.number === selectedRoundNum) ?? sortedRounds[0];

  const [editedRound, setEditedRound] = useState<Round | null>(null);
  const workingRound = editedRound ?? baseRound;

  const preview = useMemo(
    () => (workingRound ? summarizeSettlePreview(workingRound, seasonDataset.season) : null),
    [workingRound, seasonDataset.season],
  );

  const settledCandidate = useMemo(() => {
    if (!workingRound || workingRound.status === 'settled') return null;
    try {
      return settleRound(workingRound);
    } catch {
      return null;
    }
  }, [workingRound]);

  const nextFiles = useMemo<Record<string, string>>(() => {
    if (!workingRound) return snapshot.files;
    const roundToSave = settledCandidate ? settledCandidate.round : workingRound;
    return {
      ...snapshot.files,
      [roundFilePath(seasonId, roundToSave.number)]: serializeJson(roundToSave),
    };
  }, [snapshot.files, workingRound, settledCandidate, seasonId]);

  if (!workingRound) {
    return <p className="text-sm text-muted-foreground">No rounds available.</p>;
  }

  const isLocked = workingRound.status === 'settled';

  function setTipStatus(playerId: string, status: ActiveTipStatus) {
    if (!workingRound || isLocked) return;
    setEditedRound({
      ...workingRound,
      tips: workingRound.tips.map((tip) =>
        tip.player === playerId && isActiveTip(tip) ? { ...tip, status } : tip,
      ),
    });
  }

  function updateTipMatchMeta(
    playerId: string,
    patch: { matchResult?: string | undefined; matchUrl?: string | undefined },
  ) {
    if (!workingRound || isLocked) return;
    setEditedRound({
      ...workingRound,
      tips: workingRound.tips.map((tip) =>
        tip.player === playerId && isActiveTip(tip) ? { ...tip, ...patch } : tip,
      ),
    });
  }

  const commitMessage = settledCandidate
    ? `round ${workingRound.number}: settle (${settledCandidate.won} won, ${settledCandidate.lost} lost)`
    : `round ${workingRound.number}: update tip results`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card p-4 shadow-xs">
        <div className="flex items-center gap-3">
          <label className="flex items-center gap-2 text-sm font-medium">
            <span>Round:</span>
            <select
              value={selectedRoundNum}
              onChange={(e) => {
                setSelectedRoundNum(Number(e.target.value));
                setEditedRound(null);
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
          <StatusBadge status={workingRound.status} />
        </div>
      </div>

      {isLocked ? (
        <div className="flex items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-800 dark:text-amber-200">
          <Lock className="h-4 w-4 shrink-0" />
          <span>
            Round {workingRound.number} is already settled. Use{' '}
            <strong>Round &amp; Draw → Reopen round</strong> (with a reason) to modify results.
          </span>
        </div>
      ) : null}

      {/* Live Multiples + Fines Preview */}
      {preview ? (
        <div className="grid gap-3 sm:grid-cols-3">
          {(['A', 'B'] as const).map((letter) => {
            const m = letter === 'A' ? preview.multipleA : preview.multipleB;
            return (
              <div key={letter} className="rounded-lg border border-border bg-card p-3.5 shadow-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase">Multiple {letter}</span>
                  <div className="flex items-center gap-1.5">
                    {m.isOverridden ? (
                      <BoostBadge rawOdds={m.rawOdds} reason={m.overrideReason} />
                    ) : null}
                    <StatusBadge status={m.status} />
                  </div>
                </div>
                <div className="mt-2 flex items-baseline justify-between tabular-nums">
                  <span className="text-lg font-bold">{fmtOdds(m.effectiveOdds)}</span>
                  <span className="text-xs text-muted-foreground">
                    Ret {fmtEur(m.returnAmount)} · {fmtSignedEur(m.profit)}
                  </span>
                </div>
              </div>
            );
          })}

          <div className="rounded-lg border border-border bg-card p-3.5 shadow-xs">
            <div className="text-xs font-semibold text-muted-foreground uppercase">
              Round Loss Fines
            </div>
            <div className="mt-2 text-lg font-bold tabular-nums">
              {fmtEur(preview.totalLossFines)}
            </div>
          </div>
        </div>
      ) : null}

      {/* Per-tip settle buttons */}
      <div className="space-y-2">
        {[...workingRound.tips]
          .sort((a, b) => {
            const nameA = master.playersById.get(a.player)?.name ?? a.player;
            const nameB = master.playersById.get(b.player)?.name ?? b.player;
            return nameA.localeCompare(nameB, 'pt');
          })
          .map((tip) => {
            const playerName = master.playersById.get(tip.player)?.name ?? tip.player;
            if (!isActiveTip(tip)) {
              return (
                <div
                  key={tip.player}
                  className="flex items-center justify-between rounded-lg border border-border bg-muted/20 px-4 py-2.5 text-xs"
                >
                  <span className="font-medium">
                    [{tip.multiple}] {playerName}
                  </span>
                  <StatusBadge status="no_bet" />
                </div>
              );
            }

            const home = master.teamsById.get(tip.home)?.name ?? tip.home;
            const away = master.teamsById.get(tip.away)?.name ?? tip.away;
            const label = formatTipLabel(tip, master.marketsById);
            const fine = calcTipLossFine(tip, seasonDataset.season.rules);

            return (
              <div
                key={tip.player}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card px-4 py-3 shadow-xs"
              >
                <div className="min-w-0 flex-1 space-y-0.5 text-xs">
                  <div className="font-semibold text-foreground">
                    [{tip.multiple}] {playerName} · {home} vs {away}
                  </div>
                  <div className="text-muted-foreground">
                    {label} · <strong className="text-foreground">{fmtOdds(tip.odds)}</strong>
                    {fine > 0 ? (
                      <span className="ml-2 font-semibold text-red-600 dark:text-red-400">
                        Fine: {fmtEur(fine)}
                      </span>
                    ) : null}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <input
                    type="text"
                    disabled={isLocked}
                    value={tip.matchResult ?? ''}
                    onChange={(e) =>
                      updateTipMatchMeta(tip.player, {
                        matchResult: e.target.value.trim() ? e.target.value.trim() : undefined,
                      })
                    }
                    placeholder="Score (2-1)"
                    aria-label={`Score for ${playerName}`}
                    className="h-8 w-24 rounded-md border border-input bg-background px-2 text-xs tabular-nums"
                  />
                  <input
                    type="url"
                    disabled={isLocked}
                    value={tip.matchUrl ?? ''}
                    onChange={(e) =>
                      updateTipMatchMeta(tip.player, {
                        matchUrl: e.target.value.trim() ? e.target.value.trim() : undefined,
                      })
                    }
                    placeholder="https://www.zerozero.pt/jogo/..."
                    aria-label={`Match link for ${playerName}`}
                    className="h-8 w-40 rounded-md border border-input bg-background px-2 text-xs"
                  />
                  {(['won', 'lost', 'push', 'pending'] as const).map((st) => (
                    <Button
                      key={st}
                      type="button"
                      size="sm"
                      disabled={isLocked}
                      variant={tip.status === st ? 'default' : 'outline'}
                      onClick={() => setTipStatus(tip.player, st)}
                      className="h-8 px-2.5 text-xs capitalize"
                    >
                      {st}
                    </Button>
                  ))}
                </div>
              </div>
            );
          })}
      </div>

      {!isLocked ? (
        <AdminCommitBar
          client={client}
          snapshot={snapshot}
          nextFiles={nextFiles}
          defaultMessage={commitMessage}
          commitLabel={settledCandidate ? 'Settle & Commit' : 'Save Progress'}
          onCommitted={(files, sha) => {
            setEditedRound(null);
            onCommitted(files, sha);
          }}
          onReload={onReload}
          isReloading={isReloading}
          onDiscard={() => setEditedRound(null)}
        />
      ) : null}
    </div>
  );
}
