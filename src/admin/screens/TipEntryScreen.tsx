import { useMemo, useState } from 'react';
import { Lock, Trash2 } from 'lucide-react';
import {
  isActiveTip,
  type ActiveTip,
  type Dataset,
  type MultipleLetter,
  type MultipleOverrides,
  type Round,
  type SeasonDataset,
  type Tip,
} from '../../../schema';
import { StatusBadge } from '@/components/StatusBadge';
import { Button } from '@/components/ui/button';
import { indexMasterData } from '@/domain';
import { AdminCommitBar } from '../components/AdminCommitBar';
import { clearRoundDraft, loadRoundDraft, saveRoundDraft } from '../drafts';
import type { GitHubApiClient, RepoSnapshot } from '../github';
import { canEditRoundTips, roundFilePath, serializeJson } from '../workflow';

function toLocalDateTime(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function makeDefaultActiveTip(
  playerId: string,
  multiple: MultipleLetter,
  dataset: Dataset,
): ActiveTip {
  const comp = dataset.competitions.competitions[0]?.id ?? 'primeira-liga';
  const home = dataset.teams.teams[0]?.id ?? 'sporting-cp';
  const away = dataset.teams.teams[1]?.id ?? 'benfica';
  const market = dataset.markets.markets[0];
  return {
    player: playerId,
    multiple,
    competition: comp,
    home,
    away,
    market: market?.id ?? 'resultado',
    period: market?.allowedPeriods[0] ?? null,
    selection: market?.selections[0] ?? null,
    odds: 1.5,
    kickoffAt: null,
    note: null,
    status: 'pending',
  };
}

export function TipEntryScreen({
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

  const defaultRound = sortedRounds.find((r) => canEditRoundTips(r)) ?? sortedRounds[0];

  const [selectedRoundNum, setSelectedRoundNum] = useState<number>(defaultRound?.number ?? 1);
  const baseRound =
    seasonDataset.rounds.find((r) => r.number === selectedRoundNum) ?? sortedRounds[0];

  const [draftRound, setDraftRound] = useState<Round | null>(() =>
    baseRound ? loadRoundDraft(seasonId, baseRound.number) : null,
  );

  const activeRound = draftRound ?? baseRound;

  function selectRound(roundNum: number) {
    setSelectedRoundNum(roundNum);
    setDraftRound(loadRoundDraft(seasonId, roundNum));
  }

  function updateRound(updater: (prev: Round) => Round) {
    if (!activeRound) return;
    const next = updater(activeRound);
    setDraftRound(next);
    saveRoundDraft(seasonId, next);
  }

  function handleDiscardDraft() {
    if (!baseRound) return;
    clearRoundDraft(seasonId, baseRound.number);
    setDraftRound(null);
  }

  const nextFiles = useMemo<Record<string, string>>(() => {
    if (!activeRound) return snapshot.files;
    return {
      ...snapshot.files,
      [roundFilePath(seasonId, activeRound.number)]: serializeJson(activeRound),
    };
  }, [snapshot.files, activeRound, seasonId]);

  if (!activeRound) {
    return <p className="text-sm text-muted-foreground">No rounds available.</p>;
  }

  const locked = !canEditRoundTips(activeRound);
  const orderedPlayers: Array<{ playerId: string; multiple: MultipleLetter }> = [
    ...activeRound.draw.A.map((playerId) => ({ playerId, multiple: 'A' as const })),
    ...activeRound.draw.B.map((playerId) => ({ playerId, multiple: 'B' as const })),
  ];

  function upsertTip(playerId: string, multiple: MultipleLetter, nextTip: Tip) {
    updateRound((prev) => {
      const exists = prev.tips.some((t) => t.player === playerId);
      const tips = exists
        ? prev.tips.map((t) => (t.player === playerId ? nextTip : t))
        : [...prev.tips, { ...nextTip, multiple }];
      return { ...prev, tips };
    });
  }

  function toggleLateFine(playerId: string, checked: boolean) {
    updateRound((prev) => {
      const exists = prev.lateFines.some((lf) => lf.player === playerId);
      if (checked && !exists) {
        return { ...prev, lateFines: [...prev.lateFines, { player: playerId }] };
      }
      if (!checked && exists) {
        return { ...prev, lateFines: prev.lateFines.filter((lf) => lf.player !== playerId) };
      }
      return prev;
    });
  }

  function updateOverride(
    letter: MultipleLetter,
    field: 'totalOdds' | 'reason' | 'clear',
    value: string,
  ) {
    updateRound((prev) => {
      const current: MultipleOverrides = { ...(prev.multipleOverrides ?? {}) };
      if (field === 'clear') {
        delete current[letter];
      } else {
        const existing = current[letter] ?? { totalOdds: 10, reason: 'bookmaker multiple booster' };
        if (field === 'totalOdds') {
          const parsed = Number(value);
          current[letter] = { ...existing, totalOdds: Number.isFinite(parsed) ? parsed : 1.01 };
        } else {
          current[letter] = { ...existing, reason: value };
        }
      }
      const hasAny = current.A !== undefined || current.B !== undefined;
      return { ...prev, multipleOverrides: hasAny ? current : undefined };
    });
  }

  const selectClass =
    'h-9 w-full rounded-md border border-input bg-background px-2 text-xs text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card p-4 shadow-xs">
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-sm font-medium">
            <span>Round:</span>
            <select
              value={selectedRoundNum}
              onChange={(e) => selectRound(Number(e.target.value))}
              className="h-9 rounded-md border border-input bg-background px-2.5 text-sm"
            >
              {sortedRounds.map((r) => (
                <option key={r.number} value={r.number}>
                  Round {r.number} ({r.status})
                </option>
              ))}
            </select>
          </label>
          <StatusBadge status={activeRound.status} />
          <span className="text-xs text-muted-foreground tabular-nums">
            {activeRound.tips.length} / {seasonDataset.season.players.length} tips entered
          </span>
        </div>

        {draftRound ? (
          <Button type="button" size="sm" variant="outline" onClick={handleDiscardDraft}>
            <Trash2 className="mr-1.5 h-3.5 w-3.5" />
            Clear local draft
          </Button>
        ) : null}
      </div>

      {locked ? (
        <div className="flex items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-800 dark:text-amber-200">
          <Lock className="h-4 w-4 shrink-0" />
          <span>
            Round {activeRound.number} is <strong>{activeRound.status}</strong> and read-only for
            tip entry. Use <strong>Round &amp; Draw → Reopen round</strong> if you need to edit a
            settled round.
          </span>
        </div>
      ) : null}

      {/* 14 Player Tip Cards */}
      <div className="space-y-3">
        {orderedPlayers.map(({ playerId, multiple }) => {
          const playerName = master.playersById.get(playerId)?.name ?? playerId;
          const tip = activeRound.tips.find((t) => t.player === playerId);
          const isLate = activeRound.lateFines.some((lf) => lf.player === playerId);
          const isNoBet = tip?.status === 'no_bet';
          const activeTip = tip && isActiveTip(tip) ? tip : null;
          const marketObj = activeTip ? master.marketsById.get(activeTip.market) : undefined;

          return (
            <div
              key={playerId}
              className="space-y-3 rounded-lg border border-border bg-card p-3.5 shadow-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                    {multiple}
                  </span>
                  <span className="text-sm font-semibold">{playerName}</span>
                  {tip ? (
                    <StatusBadge status={tip.status} />
                  ) : (
                    <span className="text-xs text-muted-foreground">Not entered</span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-3 text-xs">
                  <label className="inline-flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      disabled={locked}
                      checked={isLate}
                      onChange={(e) => toggleLateFine(playerId, e.target.checked)}
                      className="h-4 w-4 accent-primary"
                    />
                    <span>Late fine (€{seasonDataset.season.rules.lateFine})</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      disabled={locked}
                      checked={isNoBet}
                      onChange={(e) => {
                        if (e.target.checked) {
                          upsertTip(playerId, multiple, {
                            player: playerId,
                            multiple,
                            status: 'no_bet',
                          });
                        } else {
                          upsertTip(
                            playerId,
                            multiple,
                            makeDefaultActiveTip(playerId, multiple, dataset),
                          );
                        }
                      }}
                      className="h-4 w-4 accent-primary"
                    />
                    <span>No bet</span>
                  </label>
                  {!tip && !locked ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        upsertTip(
                          playerId,
                          multiple,
                          makeDefaultActiveTip(playerId, multiple, dataset),
                        )
                      }
                    >
                      + Enter tip
                    </Button>
                  ) : null}
                </div>
              </div>

              {activeTip ? (
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                  <label className="space-y-1 text-[11px] font-medium text-muted-foreground">
                    <span>Competition</span>
                    <select
                      disabled={locked}
                      value={activeTip.competition}
                      onChange={(e) =>
                        upsertTip(playerId, multiple, { ...activeTip, competition: e.target.value })
                      }
                      className={selectClass}
                    >
                      {dataset.competitions.competitions.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="space-y-1 text-[11px] font-medium text-muted-foreground">
                    <span>Home Team</span>
                    <select
                      disabled={locked}
                      value={activeTip.home}
                      onChange={(e) =>
                        upsertTip(playerId, multiple, { ...activeTip, home: e.target.value })
                      }
                      className={selectClass}
                    >
                      {dataset.teams.teams.map((tm) => (
                        <option key={tm.id} value={tm.id}>
                          {tm.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="space-y-1 text-[11px] font-medium text-muted-foreground">
                    <span>Away Team</span>
                    <select
                      disabled={locked}
                      value={activeTip.away}
                      onChange={(e) =>
                        upsertTip(playerId, multiple, { ...activeTip, away: e.target.value })
                      }
                      className={selectClass}
                    >
                      {dataset.teams.teams.map((tm) => (
                        <option key={tm.id} value={tm.id}>
                          {tm.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="space-y-1 text-[11px] font-medium text-muted-foreground">
                    <span>Odds (≥ 1.01)</span>
                    <input
                      type="number"
                      step="0.01"
                      min="1.01"
                      disabled={locked}
                      value={activeTip.odds}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        upsertTip(playerId, multiple, {
                          ...activeTip,
                          odds: Number.isFinite(val) ? val : 1.01,
                        });
                      }}
                      className={selectClass}
                    />
                  </label>

                  <label className="space-y-1 text-[11px] font-medium text-muted-foreground">
                    <span>Market</span>
                    <select
                      disabled={locked}
                      value={activeTip.market}
                      onChange={(e) => {
                        const nextMarket = master.marketsById.get(e.target.value);
                        upsertTip(playerId, multiple, {
                          ...activeTip,
                          market: e.target.value,
                          period: nextMarket?.allowedPeriods[0] ?? null,
                          selection: nextMarket?.selections[0] ?? null,
                        });
                      }}
                      className={selectClass}
                    >
                      {dataset.markets.markets.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="space-y-1 text-[11px] font-medium text-muted-foreground">
                    <span>Period</span>
                    <select
                      disabled={locked}
                      value={activeTip.period ?? ''}
                      onChange={(e) =>
                        upsertTip(playerId, multiple, {
                          ...activeTip,
                          period: e.target.value || null,
                        })
                      }
                      className={selectClass}
                    >
                      {(marketObj?.allowedPeriods ?? [null]).map((p, idx) => (
                        <option key={idx} value={p ?? ''}>
                          {p ?? '— (none)'}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="space-y-1 text-[11px] font-medium text-muted-foreground">
                    <span>Selection</span>
                    <select
                      disabled={locked}
                      value={activeTip.selection ?? ''}
                      onChange={(e) =>
                        upsertTip(playerId, multiple, {
                          ...activeTip,
                          selection: e.target.value || null,
                        })
                      }
                      className={selectClass}
                    >
                      {(marketObj?.selections ?? [null]).map((s, idx) => (
                        <option key={idx} value={s ?? ''}>
                          {s ?? '— (none)'}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="space-y-1 text-[11px] font-medium text-muted-foreground">
                    <span>Kickoff (optional)</span>
                    <input
                      type="datetime-local"
                      disabled={locked}
                      value={toLocalDateTime(activeTip.kickoffAt)}
                      onChange={(e) =>
                        upsertTip(playerId, multiple, {
                          ...activeTip,
                          kickoffAt: e.target.value ? new Date(e.target.value).toISOString() : null,
                        })
                      }
                      className={selectClass}
                    />
                  </label>

                  <label className="space-y-1 text-[11px] font-medium text-muted-foreground sm:col-span-2">
                    <span>Note (optional scorer / exact score)</span>
                    <input
                      type="text"
                      disabled={locked}
                      value={activeTip.note ?? ''}
                      onChange={(e) =>
                        upsertTip(playerId, multiple, {
                          ...activeTip,
                          note: e.target.value.trim() ? e.target.value : null,
                        })
                      }
                      placeholder="e.g. Gyökeres, 0-0"
                      className={selectClass}
                    />
                  </label>

                  <label className="space-y-1 text-[11px] font-medium text-muted-foreground">
                    <span>Match link (optional SofaScore URL)</span>
                    <input
                      type="url"
                      disabled={locked}
                      value={activeTip.matchUrl ?? ''}
                      onChange={(e) =>
                        upsertTip(playerId, multiple, {
                          ...activeTip,
                          matchUrl: e.target.value.trim() ? e.target.value.trim() : undefined,
                        })
                      }
                      placeholder="https://www.sofascore.com/..."
                      className={selectClass}
                    />
                  </label>

                  <label className="space-y-1 text-[11px] font-medium text-muted-foreground">
                    <span>Final score (optional)</span>
                    <input
                      type="text"
                      disabled={locked}
                      value={activeTip.matchResult ?? ''}
                      onChange={(e) =>
                        upsertTip(playerId, multiple, {
                          ...activeTip,
                          matchResult: e.target.value.trim() ? e.target.value.trim() : undefined,
                        })
                      }
                      placeholder="e.g. 2-1"
                      className={selectClass}
                    />
                  </label>
                </div>
              ) : null}
            </div>
          );
        })}
      </div>

      {/* Optional Multiple Booster Overrides (Decision D-5) */}
      <div className="space-y-3 rounded-lg border border-border bg-card p-4 shadow-xs">
        <h3 className="text-sm font-semibold">Multiple Booster Overrides (optional, D-5)</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          {(['A', 'B'] as const).map((letter) => {
            const ov = activeRound.multipleOverrides?.[letter];
            return (
              <div key={letter} className="space-y-2 rounded-md border border-border p-3">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span>Multiple {letter} Override</span>
                  {ov && !locked ? (
                    <button
                      type="button"
                      onClick={() => updateOverride(letter, 'clear', '')}
                      className="text-destructive hover:underline"
                    >
                      Remove
                    </button>
                  ) : null}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    step="0.01"
                    min="1.01"
                    disabled={locked}
                    value={ov?.totalOdds ?? ''}
                    onChange={(e) => updateOverride(letter, 'totalOdds', e.target.value)}
                    placeholder="Boosted odds"
                    className={selectClass}
                  />
                  <input
                    type="text"
                    disabled={locked}
                    value={ov?.reason ?? ''}
                    onChange={(e) => updateOverride(letter, 'reason', e.target.value)}
                    placeholder="Reason (e.g. booster)"
                    className={selectClass}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {!locked ? (
        <AdminCommitBar
          client={client}
          snapshot={snapshot}
          nextFiles={nextFiles}
          defaultMessage={`round ${activeRound.number}: update tips (${activeRound.tips.length}/${seasonDataset.season.players.length})`}
          onCommitted={(files, sha) => {
            clearRoundDraft(seasonId, activeRound.number);
            setDraftRound(null);
            onCommitted(files, sha);
          }}
          onReload={onReload}
          isReloading={isReloading}
          onDiscard={handleDiscardDraft}
        />
      ) : null}
    </div>
  );
}
