import { Octokit } from '@octokit/rest';
import type { Dataset } from '../../schema';
import { validateRepoFiles } from './validation';

export const REPO_OWNER = 'josemagrinho';
export const REPO_NAME = 'house-of-reds';
export const DEFAULT_BRANCH = 'main';

export interface VerifiedSession {
  login: string;
  avatarUrl: string;
  repoFullName: string;
  canPush: boolean;
}

export interface RepoSnapshot {
  headSha: string;
  files: Record<string, string>;
  dataset: Dataset | null;
  errors: string[];
  warnings: string[];
}

export type DeployPollState = 'queued' | 'in_progress' | 'live' | 'failed' | 'unavailable';

export interface DeployPollResult {
  state: DeployPollState;
  runUrl?: string;
}

/**
 * Minimal Octokit surface used by the admin shell and commit engine.
 * Kept narrow so tests can inject a lightweight mock without casting.
 */
export interface GitHubApiClient {
  users: {
    getAuthenticated: () => Promise<{ data: { login: string; avatar_url: string } }>;
  };
  repos: {
    get: (params: { owner: string; repo: string }) => Promise<{
      data: { full_name: string; permissions?: { push?: boolean } };
    }>;
    compareCommitsWithBasehead: (params: {
      owner: string;
      repo: string;
      basehead: string;
    }) => Promise<{ data: { files?: Array<{ filename: string }> } }>;
  };
  git: {
    getRef: (params: {
      owner: string;
      repo: string;
      ref: string;
    }) => Promise<{ data: { object: { sha: string } } }>;
    getCommit: (params: {
      owner: string;
      repo: string;
      commit_sha: string;
    }) => Promise<{ data: { sha: string; tree: { sha: string } } }>;
    getTree: (params: {
      owner: string;
      repo: string;
      tree_sha: string;
      recursive?: string;
    }) => Promise<{
      data: { tree: Array<{ path?: string; type?: string; sha?: string }> };
    }>;
    getBlob: (params: {
      owner: string;
      repo: string;
      file_sha: string;
    }) => Promise<{ data: { content: string; encoding: string } }>;
    createBlob: (params: {
      owner: string;
      repo: string;
      content: string;
      encoding: 'utf-8';
    }) => Promise<{ data: { sha: string } }>;
    createTree: (params: {
      owner: string;
      repo: string;
      base_tree: string;
      tree: Array<{
        path: string;
        mode: '100644';
        type: 'blob';
        sha: string | null;
      }>;
    }) => Promise<{ data: { sha: string } }>;
    createCommit: (params: {
      owner: string;
      repo: string;
      message: string;
      tree: string;
      parents: string[];
    }) => Promise<{ data: { sha: string } }>;
    updateRef: (params: {
      owner: string;
      repo: string;
      ref: string;
      sha: string;
      force: boolean;
    }) => Promise<{ data: { object: { sha: string } } }>;
  };
  actions: {
    listWorkflowRuns: (params: {
      owner: string;
      repo: string;
      workflow_id: string;
      head_sha: string;
      per_page: number;
    }) => Promise<{
      data: {
        workflow_runs: Array<{
          status: string | null;
          conclusion: string | null;
          html_url: string;
        }>;
      };
    }>;
  };
}

export function createGitHubClient(token: string): GitHubApiClient {
  return new Octokit({
    auth: token.trim(),
    request: {
      fetch: (url: RequestInfo | URL, init?: RequestInit) =>
        globalThis.fetch(url, { ...init, cache: 'no-store' }),
    },
  });
}

export function decodeBase64Utf8(base64: string): string {
  const cleaned = base64.replace(/\s+/g, '');
  const binary = atob(cleaned);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder('utf-8').decode(bytes);
}

export async function verifyToken(client: GitHubApiClient): Promise<VerifiedSession> {
  const [userRes, repoRes] = await Promise.all([
    client.users.getAuthenticated(),
    client.repos.get({ owner: REPO_OWNER, repo: REPO_NAME }),
  ]);

  const canPush = repoRes.data.permissions?.push === true;
  if (!canPush) {
    throw new Error(
      `Signed in as "${userRes.data.login}", but this token does not have push (Contents: Read and write) access to ${repoRes.data.full_name}.`,
    );
  }

  return {
    login: userRes.data.login,
    avatarUrl: userRes.data.avatar_url,
    repoFullName: repoRes.data.full_name,
    canPush,
  };
}

export async function readDatasetFromRepo(client: GitHubApiClient): Promise<RepoSnapshot> {
  const refRes = await client.git.getRef({
    owner: REPO_OWNER,
    repo: REPO_NAME,
    ref: `heads/${DEFAULT_BRANCH}`,
  });
  const headSha = refRes.data.object.sha;

  const treeRes = await client.git.getTree({
    owner: REPO_OWNER,
    repo: REPO_NAME,
    tree_sha: headSha,
    recursive: '1',
  });

  const dataEntries = treeRes.data.tree.filter(
    (entry): entry is { path: string; type: string; sha: string } =>
      entry.type === 'blob' &&
      typeof entry.path === 'string' &&
      typeof entry.sha === 'string' &&
      entry.path.startsWith('data/') &&
      entry.path.endsWith('.json'),
  );

  const files: Record<string, string> = {};
  await Promise.all(
    dataEntries.map(async (entry) => {
      const blobRes = await client.git.getBlob({
        owner: REPO_OWNER,
        repo: REPO_NAME,
        file_sha: entry.sha,
      });
      files[entry.path] =
        blobRes.data.encoding === 'base64'
          ? decodeBase64Utf8(blobRes.data.content)
          : blobRes.data.content;
    }),
  );

  const validation = validateRepoFiles(files);
  return {
    headSha,
    files,
    dataset: validation.dataset,
    errors: validation.errors,
    warnings: validation.warnings,
  };
}

export async function pollDeployStatus(
  client: GitHubApiClient,
  commitSha: string,
): Promise<DeployPollResult> {
  try {
    const res = await client.actions.listWorkflowRuns({
      owner: REPO_OWNER,
      repo: REPO_NAME,
      workflow_id: 'deploy.yml',
      head_sha: commitSha,
      per_page: 1,
    });

    const run = res.data.workflow_runs[0];
    if (!run) {
      return { state: 'queued' };
    }

    if (run.status === 'completed') {
      return {
        state: run.conclusion === 'success' ? 'live' : 'failed',
        runUrl: run.html_url,
      };
    }

    return {
      state: run.status === 'in_progress' ? 'in_progress' : 'queued',
      runUrl: run.html_url,
    };
  } catch {
    return { state: 'unavailable' };
  }
}
