import { useMemo, useState } from 'react';
import { GitMerge, Plus, X } from 'lucide-react';
import {
  isActiveTip,
  type Competition,
  type Dataset,
  type Market,
  type Player,
  type Round,
  type Team,
} from '../../../schema';
import { Button } from '@/components/ui/button';
import { AdminCommitBar } from '../components/AdminCommitBar';
import type { GitHubApiClient, RepoSnapshot } from '../github';
import { roundFilePath, serializeJson, slugify } from '../workflow';

type MasterTab = 'players' | 'teams' | 'competitions' | 'markets';

export function MasterDataScreen({
  client,
  snapshot,
  dataset,
  onCommitted,
  onReload,
  isReloading,
}: {
  client: GitHubApiClient;
  snapshot: RepoSnapshot;
  dataset: Dataset;
  onCommitted: (nextFiles: Record<string, string>, newHeadSha: string) => void;
  onReload: () => void;
  isReloading: boolean;
}) {
  const [tab, setTab] = useState<MasterTab>('teams');
  const [players, setPlayers] = useState<Player[]>(dataset.players.players);
  const [teams, setTeams] = useState<Team[]>(dataset.teams.teams);
  const [competitions, setCompetitions] = useState<Competition[]>(
    dataset.competitions.competitions,
  );
  const [markets, setMarkets] = useState<Market[]>(dataset.markets.markets);
  const [rewrittenRounds, setRewrittenRounds] = useState<Record<string, Round>>({});

  // Quick add states
  const [newName, setNewName] = useState('');
  const [newCountry, setNewCountry] = useState('');
  const [selectedId, setSelectedId] = useState('');
  const [aliasInput, setAliasInput] = useState('');
  const [mergeSourceId, setMergeSourceId] = useState('');
  const [mergeTargetId, setMergeTargetId] = useState('');

  const nextFiles = useMemo<Record<string, string>>(() => {
    const out: Record<string, string> = {
      ...snapshot.files,
      'data/master/players.json': serializeJson({ players }),
      'data/master/teams.json': serializeJson({ teams }),
      'data/master/competitions.json': serializeJson({ competitions }),
      'data/master/markets.json': serializeJson({ markets }),
    };
    for (const [path, round] of Object.entries(rewrittenRounds)) {
      out[path] = serializeJson(round);
    }
    return out;
  }, [snapshot.files, players, teams, competitions, markets, rewrittenRounds]);

  function resetAll() {
    setPlayers(dataset.players.players);
    setTeams(dataset.teams.teams);
    setCompetitions(dataset.competitions.competitions);
    setMarkets(dataset.markets.markets);
    setRewrittenRounds({});
    setNewName('');
    setNewCountry('');
    setAliasInput('');
  }

  function handleAddEntity() {
    const name = newName.trim();
    if (!name) return;
    const id = slugify(name);
    if (!id) return;

    if (tab === 'players') {
      if (players.some((p) => p.id === id)) return;
      setPlayers((prev) => [...prev, { id, name, slug: id, aliases: [] }]);
    } else if (tab === 'teams') {
      if (teams.some((t) => t.id === id)) return;
      setTeams((prev) =>
        [...prev, { id, name, aliases: [] }].sort((a, b) => a.name.localeCompare(b.name, 'pt')),
      );
    } else if (tab === 'competitions') {
      if (competitions.some((c) => c.id === id)) return;
      setCompetitions((prev) => [
        ...prev,
        { id, name, country: newCountry.trim() || 'International', aliases: [] },
      ]);
    } else if (tab === 'markets') {
      if (markets.some((m) => m.id === id)) return;
      setMarkets((prev) => [
        ...prev,
        { id, label: name, aliases: [], allowedPeriods: ['TR', null], selections: [null] },
      ]);
    }

    setNewName('');
    setNewCountry('');
    setSelectedId(id);
  }

  function handleAddAlias(id: string) {
    const alias = aliasInput.trim();
    if (!alias || !id) return;

    if (tab === 'players') {
      setPlayers((prev) =>
        prev.map((p) => (p.id === id ? { ...p, aliases: [...p.aliases, alias] } : p)),
      );
    } else if (tab === 'teams') {
      setTeams((prev) =>
        prev.map((t) => (t.id === id ? { ...t, aliases: [...t.aliases, alias] } : t)),
      );
    } else if (tab === 'competitions') {
      setCompetitions((prev) =>
        prev.map((c) => (c.id === id ? { ...c, aliases: [...c.aliases, alias] } : c)),
      );
    } else if (tab === 'markets') {
      setMarkets((prev) =>
        prev.map((m) => (m.id === id ? { ...m, aliases: [...m.aliases, alias] } : m)),
      );
    }
    setAliasInput('');
  }

  function handleRemoveAlias(id: string, alias: string) {
    if (tab === 'players') {
      setPlayers((prev) =>
        prev.map((p) =>
          p.id === id ? { ...p, aliases: p.aliases.filter((a) => a !== alias) } : p,
        ),
      );
    } else if (tab === 'teams') {
      setTeams((prev) =>
        prev.map((t) =>
          t.id === id ? { ...t, aliases: t.aliases.filter((a) => a !== alias) } : t,
        ),
      );
    } else if (tab === 'competitions') {
      setCompetitions((prev) =>
        prev.map((c) =>
          c.id === id ? { ...c, aliases: c.aliases.filter((a) => a !== alias) } : c,
        ),
      );
    } else if (tab === 'markets') {
      setMarkets((prev) =>
        prev.map((m) =>
          m.id === id ? { ...m, aliases: m.aliases.filter((a) => a !== alias) } : m,
        ),
      );
    }
  }

  function handleMergeTeams() {
    if (!mergeSourceId || !mergeTargetId || mergeSourceId === mergeTargetId) return;
    const src = teams.find((t) => t.id === mergeSourceId);
    const dst = teams.find((t) => t.id === mergeTargetId);
    if (!src || !dst) return;

    const mergedAliases = [...new Set([...dst.aliases, src.name, ...src.aliases])];
    setTeams((prev) =>
      prev
        .filter((t) => t.id !== src.id)
        .map((t) => (t.id === dst.id ? { ...t, aliases: mergedAliases } : t)),
    );

    // Rewrite any historical round references from src.id -> dst.id atomically
    const updatedRounds: Record<string, Round> = { ...rewrittenRounds };
    for (const seasonData of dataset.seasons) {
      for (const round of seasonData.rounds) {
        const path = roundFilePath(seasonData.season.id, round.number);
        const cur = updatedRounds[path] ?? round;
        let touched = false;
        const nextTips = cur.tips.map((tip) => {
          if (!isActiveTip(tip)) return tip;
          if (tip.home === src.id || tip.away === src.id) {
            touched = true;
            return {
              ...tip,
              home: tip.home === src.id ? dst.id : tip.home,
              away: tip.away === src.id ? dst.id : tip.away,
            };
          }
          return tip;
        });
        if (touched) {
          updatedRounds[path] = { ...cur, tips: nextTips };
        }
      }
    }
    setRewrittenRounds(updatedRounds);
    setMergeSourceId('');
  }

  const currentList: Array<{ id: string; label: string; aliases: string[] }> =
    tab === 'players'
      ? [...players]
          .sort((a, b) => a.name.localeCompare(b.name, 'pt'))
          .map((p) => ({ id: p.id, label: p.name, aliases: p.aliases }))
      : tab === 'teams'
        ? teams.map((t) => ({ id: t.id, label: t.name, aliases: t.aliases }))
        : tab === 'competitions'
          ? competitions.map((c) => ({
              id: c.id,
              label: `${c.name} (${c.country})`,
              aliases: c.aliases,
            }))
          : markets.map((m) => ({ id: m.id, label: m.label, aliases: m.aliases }));

  const activeItem = currentList.find((i) => i.id === selectedId) ?? currentList[0];

  const inputClass =
    'h-9 w-full rounded-md border border-input bg-background px-2.5 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        {(['players', 'teams', 'competitions', 'markets'] as const).map((k) => (
          <Button
            key={k}
            type="button"
            size="sm"
            variant={tab === k ? 'default' : 'outline'}
            onClick={() => {
              setTab(k);
              setSelectedId('');
              setAliasInput('');
            }}
            className="capitalize"
          >
            {k}
          </Button>
        ))}
      </div>

      {/* Add new item */}
      <div className="space-y-3 rounded-lg border border-border bg-card p-4 shadow-xs">
        <h3 className="text-sm font-semibold capitalize">Add new {tab.slice(0, -1)}</h3>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder={`New ${tab.slice(0, -1)} name…`}
            className={inputClass}
          />
          {tab === 'competitions' ? (
            <input
              type="text"
              value={newCountry}
              onChange={(e) => setNewCountry(e.target.value)}
              placeholder="Country (e.g. Portugal)"
              className={inputClass}
            />
          ) : null}
          <Button type="button" size="sm" variant="outline" onClick={handleAddEntity}>
            <Plus className="mr-1 h-4 w-4" />
            Add
          </Button>
        </div>
      </div>

      {/* Edit aliases on existing item */}
      <div className="space-y-3 rounded-lg border border-border bg-card p-4 shadow-xs">
        <h3 className="text-sm font-semibold capitalize">Edit {tab.slice(0, -1)} aliases</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          <select
            value={activeItem?.id ?? ''}
            onChange={(e) => setSelectedId(e.target.value)}
            className={inputClass}
          >
            {currentList.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label} ({item.aliases.length})
              </option>
            ))}
          </select>

          <div className="flex gap-2">
            <input
              type="text"
              value={aliasInput}
              onChange={(e) => setAliasInput(e.target.value)}
              placeholder="Add alias…"
              className={inputClass}
            />
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => activeItem && handleAddAlias(activeItem.id)}
            >
              <Plus className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {activeItem ? (
          <div className="flex flex-wrap gap-2">
            {activeItem.aliases.length === 0 ? (
              <span className="text-xs text-muted-foreground italic">No aliases.</span>
            ) : (
              activeItem.aliases.map((alias) => (
                <span
                  key={alias}
                  className="inline-flex items-center gap-1 rounded-full border border-border bg-muted/40 px-2.5 py-0.5 text-xs"
                >
                  {alias}
                  <button
                    type="button"
                    onClick={() => handleRemoveAlias(activeItem.id, alias)}
                    aria-label={`Remove alias ${alias}`}
                    className="text-muted-foreground hover:text-destructive"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))
            )}
          </div>
        ) : null}
      </div>

      {/* Team Duplicate Merge */}
      {tab === 'teams' ? (
        <div className="space-y-3 rounded-lg border border-border bg-card p-4 shadow-xs">
          <h3 className="text-sm font-semibold">Merge Duplicate Team Into Canonical Team</h3>
          <p className="text-xs text-muted-foreground">
            Moves the duplicate team&apos;s name into the target&apos;s aliases and rewrites any
            historical round references atomically.
          </p>
          <div className="grid gap-2 sm:grid-cols-3">
            <select
              value={mergeSourceId}
              onChange={(e) => setMergeSourceId(e.target.value)}
              className={inputClass}
            >
              <option value="">Duplicate team (to remove)…</option>
              {teams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
            <select
              value={mergeTargetId}
              onChange={(e) => setMergeTargetId(e.target.value)}
              className={inputClass}
            >
              <option value="">Canonical team (to keep)…</option>
              {teams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={!mergeSourceId || !mergeTargetId || mergeSourceId === mergeTargetId}
              onClick={handleMergeTeams}
            >
              <GitMerge className="mr-1.5 h-4 w-4" />
              Merge team
            </Button>
          </div>
        </div>
      ) : null}

      <AdminCommitBar
        client={client}
        snapshot={snapshot}
        nextFiles={nextFiles}
        defaultMessage={`master: update ${tab}`}
        onCommitted={(files, sha) => {
          setRewrittenRounds({});
          onCommitted(files, sha);
        }}
        onReload={onReload}
        isReloading={isReloading}
        onDiscard={resetAll}
      />
    </div>
  );
}
