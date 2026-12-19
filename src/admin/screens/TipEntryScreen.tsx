import { useMemo, useState } from 'react';
import { Lock, Plus, Trash2, X } from 'lucide-react';
import {
  isActiveTip,
  type ActiveTip,
  type Competition,
  type Dataset,
  type Market,
  type MultipleLetter,
  type MultipleOverrides,
  type Round,
  type SeasonDataset,
  type Team,
  type Tip,
} from '../../../schema';
import { SearchableSelect } from '@/components/SearchableSelect';
import { StatusBadge } from '@/components/StatusBadge';
import { Button } from '@/components/ui/button';
import { indexMasterData } from '@/domain';
import { AdminCommitBar } from '../components/AdminCommitBar';
import { clearRoundDraft, loadRoundDraft, saveRoundDraft } from '../drafts';
import type { GitHubApiClient, RepoSnapshot } from '../github';
import {
  canEditRoundTips,
  roundFilePath,
  serializeJson,
  setPlayerMultipleInRound,
  slugify,
} from '../workflow';

const ADD_NEW_SENTINEL = '__add_new__';

type QuickAddTarget =
  | { playerId: string; multiple: MultipleLetter; kind: 'competition' }
  | { playerId: string; multiple: MultipleLetter; kind: 'home' | 'away' }
  | { playerId: string; multiple: MultipleLetter; kind: 'market' }
  | { playerId: string; multiple: MultipleLetter; kind: 'period' | 'selection'; marketId: string };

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

  // Local working master lists so newly added clubs/competitions/markets commit atomically with the round
  const [teams, setTeams] = useState<Team[]>(dataset.teams.teams);
  const [competitions, setCompetitions] = useState<Competition[]>(
    dataset.competitions.competitions,
  );
  const [markets, setMarkets] = useState<Market[]>(dataset.markets.markets);

  // Inline quick-add form state
  const [quickAdd, setQuickAdd] = useState<QuickAddTarget | null>(null);
  const [qaValue, setQaValue] = useState('');
  const [qaExtra, setQaExtra] = useState('');
  const [qaExtra2, setQaExtra2] = useState('');

  const marketsById = useMemo(() => new Map(markets.map((m) => [m.id, m])), [markets]);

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
    setTeams(dataset.teams.teams);
    setCompetitions(dataset.competitions.competitions);
    setMarkets(dataset.markets.markets);
    setQuickAdd(null);
  }

  const nextFiles = useMemo<Record<string, string>>(() => {
    if (!activeRound) return snapshot.files;
    const out: Record<string, string> = {
      ...snapshot.files,
      [roundFilePath(seasonId, activeRound.number)]: serializeJson(activeRound),
    };
    if (teams !== dataset.teams.teams) {
      out['data/master/teams.json'] = serializeJson({ teams });
    }
    if (competitions !== dataset.competitions.competitions) {
      out['data/master/competitions.json'] = serializeJson({ competitions });
    }
    if (markets !== dataset.markets.markets) {
      out['data/master/markets.json'] = serializeJson({ markets });
    }
    return out;
  }, [
    snapshot.files,
    activeRound,
    seasonId,
    teams,
    competitions,
    markets,
    dataset.teams.teams,
    dataset.competitions.competitions,
    dataset.markets.markets,
  ]);

  if (!activeRound) {
    return <p className="text-sm text-muted-foreground">No rounds available.</p>;
  }

  const locked = !canEditRoundTips(activeRound);
  const targetPerMultiple = seasonDataset.season.rules.tipsPerMultiple;
  const countA = activeRound.draw.A.length;
  const countB = activeRound.draw.B.length;
  const isBalanced = countA === targetPerMultiple && countB === targetPerMultiple;

  const orderedPlayers: Array<{ playerId: string; multiple: MultipleLetter }> = [
    ...seasonDataset.season.players,
  ]
    .sort((a, b) => {
      const nameA = master.playersById.get(a)?.name ?? a;
      const nameB = master.playersById.get(b)?.name ?? b;
      return nameA.localeCompare(nameB, 'pt');
    })
    .map((playerId) => ({
      playerId,
      multiple: activeRound.draw.A.includes(playerId) ? 'A' : 'B',
    }));

  function handleChangeMultiple(playerId: string, target: MultipleLetter) {
    if (locked) return;
    updateRound((prev) => setPlayerMultipleInRound(prev, playerId, target));
  }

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

  function openQuickAdd(target: QuickAddTarget, initialValue = '') {
    setQuickAdd(target);
    setQaValue(initialValue);
    setQaExtra('');
    setQaExtra2('');
  }

  function handleSubmitQuickAdd(activeTip: ActiveTip) {
    if (!quickAdd) return;
    const primary = qaValue.trim();
    if (!primary) return;

    if (quickAdd.kind === 'home' || quickAdd.kind === 'away') {
      const id = slugify(primary);
      if (!id) return;
      if (!teams.some((t) => t.id === id)) {
        setTeams((prev) =>
          [...prev, { id, name: primary, aliases: [] }].sort((a, b) =>
            a.name.localeCompare(b.name, 'pt'),
          ),
        );
      }
      upsertTip(quickAdd.playerId, quickAdd.multiple, {
        ...activeTip,
        [quickAdd.kind]: id,
      });
    } else if (quickAdd.kind === 'competition') {
      const id = slugify(primary);
      if (!id) return;
      if (!competitions.some((c) => c.id === id)) {
        setCompetitions((prev) => [
          ...prev,
          { id, name: primary, country: qaExtra.trim() || 'International', aliases: [] },
        ]);
      }
      upsertTip(quickAdd.playerId, quickAdd.multiple, {
        ...activeTip,
        competition: id,
      });
    } else if (quickAdd.kind === 'market') {
      const id = slugify(primary);
      if (!id) return;
      const periodVal = qaExtra.trim() || null;
      const selectionVal = qaExtra2.trim() || null;
      if (!markets.some((m) => m.id === id)) {
        setMarkets((prev) =>
          [
            ...prev,
            {
              id,
              label: primary,
              aliases: [],
              allowedPeriods: periodVal ? [periodVal, null] : [null],
              selections: selectionVal ? [selectionVal, null] : [null],
            },
          ].sort((a, b) => a.label.localeCompare(b.label, 'pt')),
        );
      }
      upsertTip(quickAdd.playerId, quickAdd.multiple, {
        ...activeTip,
        market: id,
        period: periodVal,
        selection: selectionVal,
      });
    } else if (quickAdd.kind === 'period') {
      setMarkets((prev) =>
        prev.map((m) =>
          m.id === quickAdd.marketId && !m.allowedPeriods.includes(primary)
            ? { ...m, allowedPeriods: [...m.allowedPeriods, primary] }
            : m,
        ),
      );
      upsertTip(quickAdd.playerId, quickAdd.multiple, {
        ...activeTip,
        period: primary,
      });
    } else if (quickAdd.kind === 'selection') {
      setMarkets((prev) =>
        prev.map((m) =>
          m.id === quickAdd.marketId && !m.selections.includes(primary)
            ? { ...m, selections: [...m.selections, primary] }
            : m,
        ),
      );
      upsertTip(quickAdd.playerId, quickAdd.multiple, {
        ...activeTip,
        selection: primary,
      });
    }

    setQuickAdd(null);
    setQaValue('');
    setQaExtra('');
    setQaExtra2('');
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
          <span
            className={`text-xs font-semibold tabular-nums ${
              isBalanced
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-amber-600 dark:text-amber-400'
            }`}
          >
            A: {countA}/{targetPerMultiple} · B: {countB}/{targetPerMultiple}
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
          const marketObj = activeTip ? marketsById.get(activeTip.market) : undefined;
          const isQuickAddHere = quickAdd?.playerId === playerId;

          return (
            <div
              key={playerId}
              className="space-y-3 rounded-lg border border-border bg-card p-3.5 shadow-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div
                    className="inline-flex items-center gap-0.5"
                    role="group"
                    aria-label={`Multiple for ${playerName}`}
                  >
                    {(['A', 'B'] as const).map((letter) => (
                      <button
                        key={letter}
                        type="button"
                        disabled={locked}
                        onClick={() => handleChangeMultiple(playerId, letter)}
                        className={`inline-flex h-6 w-6 items-center justify-center rounded text-xs font-bold transition-colors disabled:opacity-50 ${
                          multiple === letter
                            ? 'bg-primary text-primary-foreground'
                            : 'border border-border bg-muted/40 text-muted-foreground hover:text-foreground'
                        }`}
                      >
                        {letter}
                      </button>
                    ))}
                  </div>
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
                <>
                  {isQuickAddHere && quickAdd ? (
                    <div className="space-y-2 rounded-md border border-primary/40 bg-primary/5 p-3">
                      <div className="flex items-center justify-between text-xs font-semibold">
                        <span>
                          Add new{' '}
                          {quickAdd.kind === 'home' || quickAdd.kind === 'away'
                            ? `club (${quickAdd.kind})`
                            : quickAdd.kind}
                        </span>
                        <button
                          type="button"
                          onClick={() => setQuickAdd(null)}
                          className="text-muted-foreground hover:text-foreground"
                          aria-label="Cancel add new"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <div className="flex flex-col gap-2 sm:flex-row">
                        <input
                          type="text"
                          value={qaValue}
                          onChange={(e) => setQaValue(e.target.value)}
                          placeholder={
                            quickAdd.kind === 'competition'
                              ? 'Competition name (e.g. Taça de Portugal)'
                              : quickAdd.kind === 'market'
                                ? 'Market label (e.g. Remates à Baliza)'
                                : quickAdd.kind === 'period'
                                  ? 'Period (e.g. 1a Parte, TR)'
                                  : quickAdd.kind === 'selection'
                                    ? 'Selection (e.g. Casa Acima 2.5)'
                                    : 'Club name (e.g. Alverca)'
                          }
                          className={selectClass}
                        />
                        {quickAdd.kind === 'competition' ? (
                          <input
                            type="text"
                            value={qaExtra}
                            onChange={(e) => setQaExtra(e.target.value)}
                            placeholder="Country (e.g. Portugal)"
                            className={selectClass}
                          />
                        ) : null}
                        {quickAdd.kind === 'market' ? (
                          <>
                            <input
                              type="text"
                              value={qaExtra}
                              onChange={(e) => setQaExtra(e.target.value)}
                              placeholder="Period (optional, e.g. TR)"
                              className={selectClass}
                            />
                            <input
                              type="text"
                              value={qaExtra2}
                              onChange={(e) => setQaExtra2(e.target.value)}
                              placeholder="Selection (optional, e.g. Sim)"
                              className={selectClass}
                            />
                          </>
                        ) : null}
                        <Button
                          type="button"
                          size="sm"
                          disabled={!qaValue.trim()}
                          onClick={() => handleSubmitQuickAdd(activeTip)}
                          className="shrink-0"
                        >
                          <Plus className="mr-1 h-3.5 w-3.5" />
                          Add &amp; Select
                        </Button>
                      </div>
                    </div>
                  ) : null}

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                    <div className="space-y-1 text-[11px] font-medium text-muted-foreground">
                      <span>Competition</span>
                      <SearchableSelect
                        disabled={locked}
                        value={activeTip.competition}
                        options={competitions.map((c) => ({
                          value: c.id,
                          label: c.name,
                          aliases: c.aliases,
                        }))}
                        searchPlaceholder="Search competition…"
                        addNewLabel="+ Add new competition"
                        onChange={(val) =>
                          upsertTip(playerId, multiple, { ...activeTip, competition: val })
                        }
                        onAddNew={(typed) =>
                          openQuickAdd({ playerId, multiple, kind: 'competition' }, typed)
                        }
                      />
                    </div>

                    <div className="space-y-1 text-[11px] font-medium text-muted-foreground">
                      <span>Home Team</span>
                      <SearchableSelect
                        disabled={locked}
                        value={activeTip.home}
                        options={teams.map((tm) => ({
                          value: tm.id,
                          label: tm.name,
                          aliases: tm.aliases,
                        }))}
                        searchPlaceholder="Search club (e.g. milan, united)…"
                        addNewLabel="+ Add new club"
                        onChange={(val) =>
                          upsertTip(playerId, multiple, { ...activeTip, home: val })
                        }
                        onAddNew={(typed) =>
                          openQuickAdd({ playerId, multiple, kind: 'home' }, typed)
                        }
                      />
                    </div>

                    <div className="space-y-1 text-[11px] font-medium text-muted-foreground">
                      <span>Away Team</span>
                      <SearchableSelect
                        disabled={locked}
                        value={activeTip.away}
                        options={teams.map((tm) => ({
                          value: tm.id,
                          label: tm.name,
                          aliases: tm.aliases,
                        }))}
                        searchPlaceholder="Search club (e.g. milan, united)…"
                        addNewLabel="+ Add new club"
                        onChange={(val) =>
                          upsertTip(playerId, multiple, { ...activeTip, away: val })
                        }
                        onAddNew={(typed) =>
                          openQuickAdd({ playerId, multiple, kind: 'away' }, typed)
                        }
                      />
                    </div>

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

                    <div className="space-y-1 text-[11px] font-medium text-muted-foreground">
                      <span>Market</span>
                      <SearchableSelect
                        disabled={locked}
                        value={activeTip.market}
                        options={markets.map((m) => ({
                          value: m.id,
                          label: m.label,
                          aliases: m.aliases,
                        }))}
                        searchPlaceholder="Search market…"
                        addNewLabel="+ Add new market"
                        onChange={(val) => {
                          const nextMarket = marketsById.get(val);
                          upsertTip(playerId, multiple, {
                            ...activeTip,
                            market: val,
                            period: nextMarket?.allowedPeriods[0] ?? null,
                            selection: nextMarket?.selections[0] ?? null,
                          });
                        }}
                        onAddNew={(typed) =>
                          openQuickAdd({ playerId, multiple, kind: 'market' }, typed)
                        }
                      />
                    </div>

                    <label className="space-y-1 text-[11px] font-medium text-muted-foreground">
                      <span>Period</span>
                      <select
                        disabled={locked}
                        value={activeTip.period ?? ''}
                        onChange={(e) => {
                          if (e.target.value === ADD_NEW_SENTINEL) {
                            openQuickAdd({
                              playerId,
                              multiple,
                              kind: 'period',
                              marketId: activeTip.market,
                            });
                            return;
                          }
                          upsertTip(playerId, multiple, {
                            ...activeTip,
                            period: e.target.value || null,
                          });
                        }}
                        className={selectClass}
                      >
                        {(marketObj?.allowedPeriods ?? [null]).map((p, idx) => (
                          <option key={idx} value={p ?? ''}>
                            {p ?? '— (none)'}
                          </option>
                        ))}
                        <option value={ADD_NEW_SENTINEL}>+ Add new period…</option>
                      </select>
                    </label>

                    <label className="space-y-1 text-[11px] font-medium text-muted-foreground">
                      <span>Selection</span>
                      <select
                        disabled={locked}
                        value={activeTip.selection ?? ''}
                        onChange={(e) => {
                          if (e.target.value === ADD_NEW_SENTINEL) {
                            openQuickAdd({
                              playerId,
                              multiple,
                              kind: 'selection',
                              marketId: activeTip.market,
                            });
                            return;
                          }
                          upsertTip(playerId, multiple, {
                            ...activeTip,
                            selection: e.target.value || null,
                          });
                        }}
                        className={selectClass}
                      >
                        {(marketObj?.selections ?? [null]).map((s, idx) => (
                          <option key={idx} value={s ?? ''}>
                            {s ?? '— (none)'}
                          </option>
                        ))}
                        <option value={ADD_NEW_SENTINEL}>+ Add new selection…</option>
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
                            kickoffAt: e.target.value
                              ? new Date(e.target.value).toISOString()
                              : null,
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
                      <span>Match link (optional zerozero URL)</span>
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
                        placeholder="https://www.zerozero.pt/jogo/..."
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
                </>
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
