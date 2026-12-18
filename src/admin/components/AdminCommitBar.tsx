import { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, ChevronDown, ChevronUp, Save, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { commitRepoChanges, type CommitResult } from '../commitEngine';
import { computeFileDiffs } from '../diff';
import type { GitHubApiClient, RepoSnapshot } from '../github';
import { validateRepoFiles } from '../validation';
import { ConflictBanner } from './ConflictBanner';
import { DiffPreview } from './DiffPreview';
import { PublishStatusBanner } from './PublishStatusBanner';

export interface AdminCommitBarProps {
  client: GitHubApiClient;
  snapshot: RepoSnapshot;
  nextFiles: Record<string, string>;
  defaultMessage: string;
  onCommitted: (nextFiles: Record<string, string>, newHeadSha: string) => void;
  onReload: () => void;
  isReloading: boolean;
  onDiscard?: () => void;
  disabled?: boolean;
  commitLabel?: string;
}

export function AdminCommitBar({
  client,
  snapshot,
  nextFiles,
  defaultMessage,
  onCommitted,
  onReload,
  isReloading,
  onDiscard,
  disabled = false,
  commitLabel = 'Commit to main',
}: AdminCommitBarProps) {
  const [customMessage, setCustomMessage] = useState('');
  const [showDiff, setShowDiff] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [lastError, setLastError] = useState<string | null>(null);
  const [lastCommit, setLastCommit] = useState<{ sha: string; retried: boolean } | null>(null);
  const [conflict, setConflict] = useState<{
    conflictingPaths: string[];
    latestHeadSha: string;
  } | null>(null);

  const diffs = useMemo(
    () => computeFileDiffs(snapshot.files, nextFiles),
    [snapshot.files, nextFiles],
  );
  const validation = useMemo(() => validateRepoFiles(nextFiles), [nextFiles]);
  const effectiveMessage = customMessage.trim() || defaultMessage;

  async function handleCommit() {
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
        setCustomMessage('');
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
    <div className="space-y-3">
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

      <div className="space-y-3 rounded-lg border border-border bg-card p-4 shadow-xs">
        {/* Validation banner */}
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
              <span>All M1 schemas and invariants pass.</span>
            </>
          ) : (
            <>
              <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <ul className="space-y-0.5">
                {validation.errors.slice(0, 8).map((err, i) => (
                  <li key={i}>{err}</li>
                ))}
                {validation.errors.length > 8 ? (
                  <li className="italic">…and {validation.errors.length - 8} more error(s)</li>
                ) : null}
              </ul>
            </>
          )}
        </div>

        {/* Non-blocking warnings (e.g. duplicate match in same round) */}
        {validation.warnings.length > 0 ? (
          <div className="flex items-start gap-2 rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <ul className="space-y-0.5">
              {validation.warnings.map((w, i) => (
                <li key={i}>{w}</li>
              ))}
            </ul>
          </div>
        ) : null}

        {/* Diff toggle */}
        <div className="space-y-2">
          <button
            type="button"
            onClick={() => setShowDiff((s) => !s)}
            className="inline-flex items-center gap-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase hover:text-foreground"
          >
            {showDiff ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
            Diff Preview ({diffs.length} file{diffs.length === 1 ? '' : 's'})
          </button>
          {showDiff ? <DiffPreview diffs={diffs} /> : null}
        </div>

        {/* Commit message + action buttons */}
        <div className="flex flex-col gap-3 border-t border-border pt-3 sm:flex-row sm:items-end">
          <label className="flex-1 space-y-1 text-xs font-medium text-muted-foreground">
            <span>Commit message</span>
            <input
              type="text"
              value={customMessage}
              onChange={(e) => setCustomMessage(e.target.value)}
              placeholder={defaultMessage}
              className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </label>
          <div className="flex items-center gap-2">
            {onDiscard && diffs.length > 0 ? (
              <Button type="button" variant="outline" size="sm" onClick={onDiscard}>
                Discard
              </Button>
            ) : null}
            <Button
              type="button"
              size="sm"
              disabled={disabled || diffs.length === 0 || !validation.valid || isSaving}
              onClick={() => void handleCommit()}
            >
              <Save className="mr-1.5 h-4 w-4" />
              {isSaving ? 'Committing…' : commitLabel}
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
