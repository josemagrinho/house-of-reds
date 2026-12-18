import { DEFAULT_BRANCH, REPO_NAME, REPO_OWNER, type GitHubApiClient } from './github';
import { validateRepoFiles } from './validation';

export type CommitResult =
  | { status: 'noop' }
  | { status: 'invalid'; errors: string[]; warnings: string[] }
  | { status: 'committed'; commitSha: string; changedPaths: string[]; retried: boolean }
  | { status: 'conflict'; conflictingPaths: string[]; latestHeadSha: string };

export interface CommitRequest {
  client: GitHubApiClient;
  baseHeadSha: string;
  baseFiles: Record<string, string>;
  nextFiles: Record<string, string>;
  commitMessage: string;
}

function isNonFastForwardError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const maybe = err as { status?: number; message?: string };
  if (maybe.status === 422 || maybe.status === 409) return true;
  if (
    typeof maybe.message === 'string' &&
    /fast.?forward|reference already exists/i.test(maybe.message)
  ) {
    return true;
  }
  return false;
}

async function createAndAdvanceCommit(
  client: GitHubApiClient,
  parentSha: string,
  changedEntries: Array<{ path: string; content: string | null }>,
  commitMessage: string,
): Promise<string> {
  const parentCommit = await client.git.getCommit({
    owner: REPO_OWNER,
    repo: REPO_NAME,
    commit_sha: parentSha,
  });

  const treeEntries = await Promise.all(
    changedEntries.map(async ({ path, content }) => {
      if (content === null) {
        return {
          path,
          mode: '100644' as const,
          type: 'blob' as const,
          sha: null,
        };
      }
      const blob = await client.git.createBlob({
        owner: REPO_OWNER,
        repo: REPO_NAME,
        content,
        encoding: 'utf-8',
      });
      return {
        path,
        mode: '100644' as const,
        type: 'blob' as const,
        sha: blob.data.sha,
      };
    }),
  );

  const tree = await client.git.createTree({
    owner: REPO_OWNER,
    repo: REPO_NAME,
    base_tree: parentCommit.data.tree.sha,
    tree: treeEntries,
  });

  const commit = await client.git.createCommit({
    owner: REPO_OWNER,
    repo: REPO_NAME,
    message: commitMessage,
    tree: tree.data.sha,
    parents: [parentSha],
  });

  await client.git.updateRef({
    owner: REPO_OWNER,
    repo: REPO_NAME,
    ref: `heads/${DEFAULT_BRANCH}`,
    sha: commit.data.sha,
    force: false,
  });

  return commit.data.sha;
}

/**
 * Atomic single-commit engine via GitHub's Git Data API (plan §8.3):
 * 1. Validates all files against M1 Zod schemas + invariants before touching GitHub.
 * 2. Creates blobs -> tree -> commit -> advances `heads/main` (force: false).
 * 3. If `main` moved concurrently:
 *    - Checks if any of our changed files were touched on `main`.
 *    - If non-overlapping, replays the commit on the new `main` HEAD automatically.
 *    - If overlapping, returns `{ status: 'conflict', conflictingPaths, latestHeadSha }`.
 */
export async function commitRepoChanges(req: CommitRequest): Promise<CommitResult> {
  const { client, baseHeadSha, baseFiles, nextFiles, commitMessage } = req;

  const allPaths = [...new Set([...Object.keys(baseFiles), ...Object.keys(nextFiles)])].sort();
  const changedEntries: Array<{ path: string; content: string | null }> = [];

  for (const path of allPaths) {
    const before = baseFiles[path];
    const after = nextFiles[path];
    if (before === after) continue;
    changedEntries.push({ path, content: after ?? null });
  }

  if (changedEntries.length === 0) {
    return { status: 'noop' };
  }

  // Always run M1 validation hooks before writing to GitHub
  const validation = validateRepoFiles(nextFiles);
  if (!validation.valid) {
    return {
      status: 'invalid',
      errors: validation.errors,
      warnings: validation.warnings,
    };
  }

  const changedPaths = changedEntries.map((e) => e.path);

  try {
    const commitSha = await createAndAdvanceCommit(
      client,
      baseHeadSha,
      changedEntries,
      commitMessage,
    );
    return { status: 'committed', commitSha, changedPaths, retried: false };
  } catch (err) {
    if (!isNonFastForwardError(err)) {
      throw err;
    }

    // `main` moved while the admin was editing — inspect overlap
    const latestRef = await client.git.getRef({
      owner: REPO_OWNER,
      repo: REPO_NAME,
      ref: `heads/${DEFAULT_BRANCH}`,
    });
    const latestHeadSha = latestRef.data.object.sha;

    const comparison = await client.repos.compareCommitsWithBasehead({
      owner: REPO_OWNER,
      repo: REPO_NAME,
      basehead: `${baseHeadSha}...${latestHeadSha}`,
    });
    const remoteChanged = new Set((comparison.data.files ?? []).map((f) => f.filename));
    const conflictingPaths = changedPaths.filter((p) => remoteChanged.has(p));

    if (conflictingPaths.length > 0) {
      return { status: 'conflict', conflictingPaths, latestHeadSha };
    }

    // Non-overlapping concurrent edit — automatically replay onto latest main HEAD
    const commitSha = await createAndAdvanceCommit(
      client,
      latestHeadSha,
      changedEntries,
      commitMessage,
    );
    return { status: 'committed', commitSha, changedPaths, retried: true };
  }
}
