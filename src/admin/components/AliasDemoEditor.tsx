import { useMemo, useState } from 'react';
import { CheckCircle2, Plus, Save, X, XCircle } from 'lucide-react';
import type { Player } from '../../../schema';
import { Button } from '@/components/ui/button';
import { commitRepoChanges, type CommitResult } from '../commitEngine';
import { computeFileDiffs } from '../diff';
import type { GitHubApiClient, RepoSnapshot } from '../github';
import { validateRepoFiles } from '../validation';
import { ConflictBanner } from './ConflictBanner';
import { DiffPreview } from './DiffPreview';
import { PublishStatusBanner } from './PublishStatusBanner';

const PLAYERS_PATH = 'data/master/players.json';

export function AliasDemoEditor({
  client,
  snapshot,
  onCommitted,
  onReload,
  isReloading,
}: {
  client: GitHubApiClient;
  snapshot: RepoSnapshot;
  onCommitted: (nextFiles: Record<string, string>, newHeadSha: string) => void;
  onReload: () => void;
  isReloading: boolean;
}) {
  const initialPlayers = useMemo<Player[]>(
    () => snapshot.dataset?.players.players ?? [],
    [snapshot.dataset],
  );

  const [players, setPlayers] = useState<Player[]>(initialPlayers);
  const [selectedId, setSelectedId] = useState<string>(initialPlayers[0]?.id ?? '');
  const [newAlias, setNewAlias] = useState('');
  const [commitMessage, setCommitMessage] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [lastError, setLastError] = useState<string | null>(null);
  const [lastCommit, setLastCommit] = useState<{ sha: string; retried: boolean } | null>(null);
  const [conflict, setConflict] = useState<{
    conflictingPaths: string[];
    latestHeadSha: string;
  } | null>(null);

  const selectedPlayer = players.find((p) => p.id === selectedId) ?? players[0];

  const nextFiles = useMemo<Record<string, string>>(() => {
    const serialized = `${JSON.stringify({ players }, null, 2)}\n`;
    return {
      ...snapshot.files,
      [PLAYERS_PATH]: serialized,
    };
  }, [players, snapshot.files]);

  const diffs = useMemo(
    () => computeFileDiffs(snapshot.files, nextFiles),
    [snapshot.files, nextFiles],
  );

  const validation = useMemo(() => validateRepoFiles(nextFiles), [nextFiles]);

  const effectiveMessage =
    commitMessage.trim() ||
    (selectedPlayer
      ? `master: update aliases for ${selectedPlayer.name}`
      : 'master: update player aliases');

  function handleAddAlias() {
    const trimmed = newAlias.trim();
    if (!trimmed || !selectedPlayer) return;
    setPlayers((prev) =>
      prev.map((p) =>
        p.id === selectedPlayer.id ? { ...p, aliases: [...p.aliases, trimmed] } : p,
      ),
    );
    setNewAlias('');
    setConflict(null);
    setLastError(null);
  }

  function handleRemoveAlias(aliasToRemove: string) {
    if (!selectedPlayer) return;
    setPlayers((prev) =>
      prev.map((p) =>
        p.id === selectedPlayer.id
          ? { ...p, aliases: p.aliases.filter((a) => a !== aliasToRemove) }
          : p,
      ),
    );
    setConflict(null);
    setLastError(null);
  }

  function handleDiscard() {
    setPlayers(initialPlayers);
    setNewAlias('');
    setCommitMessage('');
    setConflict(null);
    setLastError(null);
  }

  async function handleSave() {
    setIsSaving(true);
    setLastError(null);
    setConflict(null);
    try {
      const result: CommitResult = await commitRepoChanges({
        client,
        baseHeadSha: snapshot.headSha,
        baseFiles: snapshot.files,
        nextFiles,
        commitMessage: effectiveMessage,
      });

      if (result.status === 'committed') {
        setLastCommit({ sha: result.commitSha, retried: result.retried });
        setCommitMessage('');
        onCommitted(nextFiles, result.commitSha);
      } else if (result.status === 'conflict') {
        setConflict({
          conflictingPaths: result.conflictingPaths,
          latestHeadSha: result.latestHeadSha,
        });
      } else if (result.status === 'invalid') {
        setLastError(result.errors.join('\n'));
      }
    } catch (err) {
      setLastError(err instanceof Error ? err.message : 'Unexpected error while saving.');
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      {lastCommit ? (
        <PublishStatusBanner
          client={client}
          commitSha={lastCommit.sha}
          retried={lastCommit.retried}
        />
      ) : null}

      {conflict ? (
        <ConflictBanner
          conflictingPaths={conflict.conflictingPaths}
          latestHeadSha={conflict.latestHeadSha}
          onReload={onReload}
          isReloading={isReloading}
        />
      ) : null}

      <div className="space-y-4 rounded-lg border border-border bg-card p-4 shadow-xs">
        <div>
          <h2 className="text-base font-semibold tracking-tight">
            Player Alias Editor (M4 Commit Engine Demo)
          </h2>
          <p className="text-xs text-muted-foreground">
            Edit any player&apos;s aliases in <code className="font-mono">{PLAYERS_PATH}</code>,
            verify live M1 Zod &amp; invariant checks, inspect the diff, and commit atomically to{' '}
            <code className="font-mono">main</code>.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="space-y-1 text-xs font-medium text-muted-foreground">
            <span>Select player</span>
            <select
              value={selectedPlayer?.id ?? ''}
              onChange={(e) => setSelectedId(e.target.value)}
              className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {players.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.aliases.length} alias{p.aliases.length === 1 ? '' : 'es'})
                </option>
              ))}
            </select>
          </label>

          <div className="space-y-1">
            <label htmlFor="new-alias-input" className="text-xs font-medium text-muted-foreground">
              Add alias
            </label>
            <div className="flex gap-2">
              <input
                id="new-alias-input"
                type="text"
                value={newAlias}
                onChange={(e) => setNewAlias(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddAlias();
                  }
                }}
                placeholder="e.g. Zé Magrinho"
                className="h-9 flex-1 rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
              <Button type="button" size="sm" variant="outline" onClick={handleAddAlias}>
                <Plus className="mr-1 h-4 w-4" />
                Add
              </Button>
            </div>
          </div>
        </div>

        {selectedPlayer ? (
          <div className="space-y-1.5">
            <div className="text-xs font-medium text-muted-foreground">
              Current aliases for <strong className="text-foreground">{selectedPlayer.name}</strong>
            </div>
            {selectedPlayer.aliases.length === 0 ? (
              <p className="text-xs text-muted-foreground italic">No aliases yet.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {selectedPlayer.aliases.map((alias) => (
                  <span
                    key={alias}
                    className="inline-flex items-center gap-1 rounded-full border border-border bg-muted/50 px-2.5 py-0.5 text-xs font-medium"
                  >
                    {alias}
                    <button
                      type="button"
                      onClick={() => handleRemoveAlias(alias)}
                      aria-label={`Remove alias ${alias}`}
                      className="rounded-full p-0.5 text-muted-foreground hover:text-destructive"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
        ) : null}

        {/* Live M1 validation status */}
        <div
          className={`flex items-start gap-2 rounded-md border px-3 py-2 text-xs ${
            validation.valid
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
              : 'border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300'
          }`}
        >
          {validation.valid ? (
            <>
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>All M1 Zod schemas and cross-file invariants pass.</span>
            </>
          ) : (
            <>
              <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <ul className="space-y-0.5">
                {validation.errors.map((err, i) => (
                  <li key={i}>{err}</li>
                ))}
              </ul>
            </>
          )}
        </div>

        {/* Diff preview */}
        <div className="space-y-2">
          <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            Diff Preview
          </h3>
          <DiffPreview diffs={diffs} />
        </div>

        {/* Commit controls */}
        <div className="flex flex-col gap-3 border-t border-border pt-3 sm:flex-row sm:items-end">
          <label className="flex-1 space-y-1 text-xs font-medium text-muted-foreground">
            <span>Commit message</span>
            <input
              type="text"
              value={commitMessage}
              onChange={(e) => setCommitMessage(e.target.value)}
              placeholder={effectiveMessage}
              className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </label>
          <div className="flex items-center gap-2">
            {diffs.length > 0 ? (
              <Button type="button" variant="outline" size="sm" onClick={handleDiscard}>
                Discard
              </Button>
            ) : null}
            <Button
              type="button"
              size="sm"
              disabled={diffs.length === 0 || !validation.valid || isSaving}
              onClick={() => void handleSave()}
            >
              <Save className="mr-1.5 h-4 w-4" />
              {isSaving ? 'Committing…' : 'Commit to main'}
            </Button>
          </div>
        </div>

        {lastError ? (
          <p role="alert" className="text-xs whitespace-pre-wrap text-destructive">
            {lastError}
          </p>
        ) : null}
      </div>
    </div>
  );
}
