import { useEffect, useState } from 'react';
import { CheckCircle2, ExternalLink, Loader2, XCircle } from 'lucide-react';
import {
  pollDeployStatus,
  REPO_NAME,
  REPO_OWNER,
  type DeployPollResult,
  type GitHubApiClient,
} from '../github';

export function PublishStatusBanner({
  client,
  commitSha,
  retried,
}: {
  client: GitHubApiClient;
  commitSha: string;
  retried: boolean;
}) {
  const [poll, setPoll] = useState<DeployPollResult>({ state: 'queued' });

  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;

    async function check() {
      const res = await pollDeployStatus(client, commitSha);
      if (!active) return;
      setPoll(res);
      if (res.state === 'queued' || res.state === 'in_progress') {
        timer = setTimeout(() => {
          void check();
        }, 4000);
      }
    }

    void check();
    return () => {
      active = false;
      if (timer) clearTimeout(timer);
    };
  }, [client, commitSha]);

  const shortSha = commitSha.slice(0, 7);
  const commitUrl = `https://github.com/${REPO_OWNER}/${REPO_NAME}/commit/${commitSha}`;

  return (
    <div
      role="status"
      className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card px-4 py-3 text-sm shadow-xs"
    >
      <div className="flex items-center gap-2">
        {poll.state === 'live' ? (
          <>
            <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            <span className="font-semibold text-emerald-700 dark:text-emerald-300">Live ✓</span>
          </>
        ) : poll.state === 'failed' ? (
          <>
            <XCircle className="h-4 w-4 text-red-600 dark:text-red-400" />
            <span className="font-semibold text-red-700 dark:text-red-300">
              Deploy workflow failed
            </span>
          </>
        ) : poll.state === 'unavailable' ? (
          <>
            <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            <span className="font-medium">
              Saved to <code className="font-mono">{shortSha}</code> (add <em>Actions: Read</em>{' '}
              permission to poll live deploy status)
            </span>
          </>
        ) : (
          <>
            <Loader2 className="h-4 w-4 animate-spin text-primary" />
            <span className="font-medium">
              Saved ({shortSha}) — publishing…
              {retried ? ' (auto-rebased onto latest main)' : ''}
            </span>
          </>
        )}
      </div>

      <div className="flex items-center gap-3 text-xs">
        <a
          href={commitUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
        >
          Commit {shortSha}
          <ExternalLink className="h-3 w-3" />
        </a>
        {poll.runUrl ? (
          <a
            href={poll.runUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
          >
            Deploy run
            <ExternalLink className="h-3 w-3" />
          </a>
        ) : null}
      </div>
    </div>
  );
}
