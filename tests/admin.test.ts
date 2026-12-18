import { describe, expect, it, vi } from 'vitest';
import {
  commitRepoChanges,
  computeFileDiffs,
  pollDeployStatus,
  validateRepoFiles,
  verifyToken,
  type GitHubApiClient,
} from '@/admin';

function makeValidRepoFiles(): Record<string, string> {
  return {
    'data/master/players.json': `${JSON.stringify(
      {
        players: [
          { id: 'alice', name: 'Alice', slug: 'alice', aliases: [] },
          { id: 'bob', name: 'Bob', slug: 'bob', aliases: [] },
        ],
      },
      null,
      2,
    )}\n`,
    'data/master/teams.json': `${JSON.stringify(
      {
        teams: [
          { id: 'sporting-cp', name: 'Sporting CP', aliases: [] },
          { id: 'sl-benfica', name: 'SL Benfica', aliases: [] },
        ],
      },
      null,
      2,
    )}\n`,
    'data/master/competitions.json': `${JSON.stringify(
      {
        competitions: [
          { id: 'primeira-liga', name: 'Primeira Liga', country: 'Portugal', aliases: [] },
        ],
      },
      null,
      2,
    )}\n`,
    'data/master/markets.json': `${JSON.stringify(
      {
        markets: [
          {
            id: 'resultado',
            label: 'Resultado',
            aliases: [],
            allowedPeriods: ['TR'],
            selections: ['Casa', 'Fora'],
          },
        ],
      },
      null,
      2,
    )}\n`,
    'data/seasons/s1/season.json': `${JSON.stringify(
      {
        id: 's1',
        name: 'Season 1',
        currency: 'EUR',
        players: ['alice', 'bob'],
        rounds: [1],
        rules: {
          feePerTip: 2,
          stakePerMultiple: 14,
          tipsPerMultiple: 1,
          fine: { min: 5, oddsThreshold: 2, multiplier: 5 },
          lateFine: 5,
          pushOdds: 1,
        },
      },
      null,
      2,
    )}\n`,
    'data/seasons/s1/rounds/01.json': `${JSON.stringify(
      {
        number: 1,
        status: 'settled',
        opensAt: null,
        closesAt: null,
        draw: { seed: null, A: ['alice'], B: ['bob'] },
        tips: [
          {
            player: 'alice',
            multiple: 'A',
            competition: 'primeira-liga',
            home: 'sporting-cp',
            away: 'sl-benfica',
            market: 'resultado',
            period: 'TR',
            selection: 'Casa',
            odds: 1.5,
            kickoffAt: null,
            note: null,
            status: 'won',
          },
          {
            player: 'bob',
            multiple: 'B',
            competition: 'primeira-liga',
            home: 'sl-benfica',
            away: 'sporting-cp',
            market: 'resultado',
            period: 'TR',
            selection: 'Fora',
            odds: 2.1,
            kickoffAt: null,
            note: null,
            status: 'lost',
          },
        ],
        lateFines: [],
      },
      null,
      2,
    )}\n`,
    'data/seasons/s1/payments.json': `${JSON.stringify(
      {
        payments: [{ player: 'alice', round: 1, kind: 'fee', paidAt: null }],
      },
      null,
      2,
    )}\n`,
  };
}

function makeMockClient(overrides: Partial<GitHubApiClient> = {}): GitHubApiClient {
  return {
    users: {
      getAuthenticated: vi.fn().mockResolvedValue({
        data: { login: 'josemagrinho', avatar_url: 'https://example.com/avatar.png' },
      }),
    },
    repos: {
      get: vi.fn().mockResolvedValue({
        data: { full_name: 'josemagrinho/house-of-reds', permissions: { push: true } },
      }),
      compareCommitsWithBasehead: vi.fn().mockResolvedValue({ data: { files: [] } }),
    },
    git: {
      getRef: vi.fn().mockResolvedValue({ data: { object: { sha: 'sha-head-1' } } }),
      getCommit: vi.fn().mockResolvedValue({
        data: { sha: 'sha-head-1', tree: { sha: 'sha-tree-base' } },
      }),
      getTree: vi.fn().mockResolvedValue({ data: { tree: [] } }),
      getBlob: vi.fn().mockResolvedValue({ data: { content: '', encoding: 'utf-8' } }),
      createBlob: vi.fn().mockResolvedValue({ data: { sha: 'sha-blob-new' } }),
      createTree: vi.fn().mockResolvedValue({ data: { sha: 'sha-tree-new' } }),
      createCommit: vi.fn().mockResolvedValue({ data: { sha: 'sha-commit-new' } }),
      updateRef: vi.fn().mockResolvedValue({ data: { object: { sha: 'sha-commit-new' } } }),
    },
    actions: {
      listWorkflowRuns: vi.fn().mockResolvedValue({
        data: {
          workflow_runs: [
            {
              status: 'completed',
              conclusion: 'success',
              html_url: 'https://github.com/josemagrinho/house-of-reds/actions/runs/1',
            },
          ],
        },
      }),
    },
    ...overrides,
  };
}

describe('Admin token verification and deploy polling', () => {
  it('accepts a token with push permission', async () => {
    const client = makeMockClient();
    const session = await verifyToken(client);
    expect(session.login).toBe('josemagrinho');
    expect(session.canPush).toBe(true);
  });

  it('rejects a read-only token without push permission', async () => {
    const client = makeMockClient();
    vi.mocked(client.repos.get).mockResolvedValueOnce({
      data: { full_name: 'josemagrinho/house-of-reds', permissions: { push: false } },
    });
    await expect(verifyToken(client)).rejects.toThrow(/push/i);
  });

  it('polls deploy.yml status and falls back gracefully when Actions API is unavailable', async () => {
    const client = makeMockClient();
    const live = await pollDeployStatus(client, 'sha-commit-new');
    expect(live.state).toBe('live');
    expect(live.runUrl).toContain('/actions/runs/1');

    vi.mocked(client.actions.listWorkflowRuns).mockRejectedValueOnce(new Error('403 Forbidden'));
    const unavail = await pollDeployStatus(client, 'sha-commit-new');
    expect(unavail.state).toBe('unavailable');
  });
});

describe('Diff preview & repo validation', () => {
  it('computes concise line diffs for modified files', () => {
    const base = makeValidRepoFiles();
    const next = {
      ...base,
      'data/master/players.json': base['data/master/players.json']!.replace(
        '"aliases": []',
        '"aliases": ["Ali"]',
      ),
    };

    const diffs = computeFileDiffs(base, next);
    expect(diffs).toHaveLength(1);
    expect(diffs[0]!.path).toBe('data/master/players.json');
    expect(diffs[0]!.additions).toBe(1);
    expect(diffs[0]!.deletions).toBe(1);
  });

  it('validates repo files using M1 Zod schemas and invariants', () => {
    const files = makeValidRepoFiles();
    expect(validateRepoFiles(files).valid).toBe(true);

    // Colliding alias between Alice and Bob must fail
    const invalid = {
      ...files,
      'data/master/players.json': files['data/master/players.json']!.replace(
        '"aliases": []',
        '"aliases": ["Bob"]',
      ),
    };
    const res = validateRepoFiles(invalid);
    expect(res.valid).toBe(false);
    expect(res.errors.some((e) => /collid|collision/i.test(e))).toBe(true);
  });
});

describe('Atomic commit engine (happy path, invalid block, auto-retry, conflict)', () => {
  it('blocks invalid edits before making any GitHub API call', async () => {
    const client = makeMockClient();
    const base = makeValidRepoFiles();
    const invalid = {
      ...base,
      'data/master/players.json': base['data/master/players.json']!.replace(
        '"aliases": []',
        '"aliases": ["Bob"]',
      ),
    };

    const res = await commitRepoChanges({
      client,
      baseHeadSha: 'sha-head-1',
      baseFiles: base,
      nextFiles: invalid,
      commitMessage: 'invalid alias',
    });

    expect(res.status).toBe('invalid');
    expect(client.git.createBlob).not.toHaveBeenCalled();
    expect(client.git.updateRef).not.toHaveBeenCalled();
  });

  it('commits atomically via blobs -> tree -> commit -> updateRef (force: false)', async () => {
    const client = makeMockClient();
    const base = makeValidRepoFiles();
    const next = {
      ...base,
      'data/master/players.json': base['data/master/players.json']!.replace(
        '"aliases": []',
        '"aliases": ["Ali"]',
      ),
    };

    const res = await commitRepoChanges({
      client,
      baseHeadSha: 'sha-head-1',
      baseFiles: base,
      nextFiles: next,
      commitMessage: 'master: add alias for Alice',
    });

    expect(res).toEqual({
      status: 'committed',
      commitSha: 'sha-commit-new',
      changedPaths: ['data/master/players.json'],
      retried: false,
    });
    expect(client.git.createBlob).toHaveBeenCalledTimes(1);
    expect(client.git.createTree).toHaveBeenCalledTimes(1);
    expect(client.git.createCommit).toHaveBeenCalledTimes(1);
    expect(client.git.updateRef).toHaveBeenCalledWith({
      owner: 'josemagrinho',
      repo: 'house-of-reds',
      ref: 'heads/main',
      sha: 'sha-commit-new',
      force: false,
    });
  });

  it('auto-retries when main moved on a non-overlapping file', async () => {
    const client = makeMockClient();
    const fastForwardErr = Object.assign(new Error('Update is not a fast forward'), {
      status: 422,
    });

    vi.mocked(client.git.updateRef)
      .mockRejectedValueOnce(fastForwardErr)
      .mockResolvedValueOnce({ data: { object: { sha: 'sha-commit-rebased' } } });
    vi.mocked(client.git.getRef).mockResolvedValueOnce({
      data: { object: { sha: 'sha-head-2' } },
    });
    vi.mocked(client.repos.compareCommitsWithBasehead).mockResolvedValueOnce({
      data: { files: [{ filename: 'data/seasons/s1/payments.json' }] },
    });
    vi.mocked(client.git.createCommit)
      .mockResolvedValueOnce({ data: { sha: 'sha-commit-first' } })
      .mockResolvedValueOnce({ data: { sha: 'sha-commit-rebased' } });

    const base = makeValidRepoFiles();
    const next = {
      ...base,
      'data/master/players.json': base['data/master/players.json']!.replace(
        '"aliases": []',
        '"aliases": ["Ali"]',
      ),
    };

    const res = await commitRepoChanges({
      client,
      baseHeadSha: 'sha-head-1',
      baseFiles: base,
      nextFiles: next,
      commitMessage: 'master: add alias for Alice',
    });

    expect(res).toEqual({
      status: 'committed',
      commitSha: 'sha-commit-rebased',
      changedPaths: ['data/master/players.json'],
      retried: true,
    });
  });

  it('returns conflict when main moved on an overlapping file without force-pushing', async () => {
    const client = makeMockClient();
    const fastForwardErr = Object.assign(new Error('Update is not a fast forward'), {
      status: 422,
    });

    vi.mocked(client.git.updateRef).mockRejectedValueOnce(fastForwardErr);
    vi.mocked(client.git.getRef).mockResolvedValueOnce({
      data: { object: { sha: 'sha-head-2' } },
    });
    vi.mocked(client.repos.compareCommitsWithBasehead).mockResolvedValueOnce({
      data: { files: [{ filename: 'data/master/players.json' }] },
    });

    const base = makeValidRepoFiles();
    const next = {
      ...base,
      'data/master/players.json': base['data/master/players.json']!.replace(
        '"aliases": []',
        '"aliases": ["Ali"]',
      ),
    };

    const res = await commitRepoChanges({
      client,
      baseHeadSha: 'sha-head-1',
      baseFiles: base,
      nextFiles: next,
      commitMessage: 'master: add alias for Alice',
    });

    expect(res).toEqual({
      status: 'conflict',
      conflictingPaths: ['data/master/players.json'],
      latestHeadSha: 'sha-head-2',
    });
    expect(client.git.updateRef).toHaveBeenCalledTimes(1);
  });
});
