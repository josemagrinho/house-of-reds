import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { KeyRound, LogOut, RefreshCw, ShieldCheck } from 'lucide-react';
import {
  clearStoredToken,
  createGitHubClient,
  loadStoredToken,
  readDatasetFromRepo,
  REPO_NAME,
  REPO_OWNER,
  saveStoredToken,
  verifyToken,
  type GitHubApiClient,
  type RepoSnapshot,
  type VerifiedSession,
} from '@/admin';
import { AliasDemoEditor } from '@/admin/components/AliasDemoEditor';
import { PageHeader } from '@/components/PageState';
import { Button } from '@/components/ui/button';

export function AdminPage() {
  const [tokenInput, setTokenInput] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isChecking, setIsChecking] = useState(() => loadStoredToken() !== null);

  const [client, setClient] = useState<GitHubApiClient | null>(null);
  const [session, setSession] = useState<VerifiedSession | null>(null);
  const [snapshot, setSnapshot] = useState<RepoSnapshot | null>(null);
  const [isLoadingRepo, setIsLoadingRepo] = useState(false);

  const authenticate = useCallback(async (token: string, persist: boolean) => {
    setIsChecking(true);
    setAuthError(null);
    try {
      const gh = createGitHubClient(token);
      const verified = await verifyToken(gh);
      saveStoredToken(token, persist);
      setClient(gh);
      setSession(verified);

      setIsLoadingRepo(true);
      const snap = await readDatasetFromRepo(gh);
      setSnapshot(snap);
    } catch (err) {
      clearStoredToken();
      setClient(null);
      setSession(null);
      setSnapshot(null);
      setAuthError(err instanceof Error ? err.message : 'Failed to verify token with GitHub.');
    } finally {
      setIsChecking(false);
      setIsLoadingRepo(false);
    }
  }, []);

  useEffect(() => {
    const stored = loadStoredToken();
    if (!stored) return;
    let active = true;

    async function restoreSession(token: string, persist: boolean) {
      try {
        const gh = createGitHubClient(token);
        const verified = await verifyToken(gh);
        if (!active) return;
        saveStoredToken(token, persist);
        setClient(gh);
        setSession(verified);
        setIsLoadingRepo(true);
        const snap = await readDatasetFromRepo(gh);
        if (!active) return;
        setSnapshot(snap);
      } catch (err) {
        if (!active) return;
        clearStoredToken();
        setAuthError(err instanceof Error ? err.message : 'Failed to verify token with GitHub.');
      } finally {
        if (active) {
          setIsChecking(false);
          setIsLoadingRepo(false);
        }
      }
    }

    void restoreSession(stored.token, stored.remembered);
    return () => {
      active = false;
    };
  }, []);

  async function handleLoginSubmit(e: FormEvent) {
    e.preventDefault();
    if (!tokenInput.trim()) {
      setAuthError('Please paste a GitHub fine-grained personal access token.');
      return;
    }
    await authenticate(tokenInput.trim(), rememberMe);
    setTokenInput('');
  }

  function handleSignOut() {
    clearStoredToken();
    setClient(null);
    setSession(null);
    setSnapshot(null);
    setAuthError(null);
  }

  async function handleReloadRepo() {
    if (!client) return;
    setIsLoadingRepo(true);
    try {
      const snap = await readDatasetFromRepo(client);
      setSnapshot(snap);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Failed to reload repository data.');
    } finally {
      setIsLoadingRepo(false);
    }
  }

  function handleCommitted(nextFiles: Record<string, string>, newHeadSha: string) {
    setSnapshot((prev) =>
      prev
        ? {
            ...prev,
            headSha: newHeadSha,
            files: nextFiles,
          }
        : prev,
    );
  }

  if (!session || !client) {
    return (
      <div className="mx-auto max-w-md space-y-6 py-4">
        <PageHeader
          title="Admin"
          subtitle={`Sign in with a GitHub fine-grained PAT for ${REPO_OWNER}/${REPO_NAME}.`}
        />

        <form
          onSubmit={(e) => void handleLoginSubmit(e)}
          className="space-y-4 rounded-lg border border-border bg-card p-5 shadow-xs"
        >
          <div className="space-y-1.5">
            <label htmlFor="pat-input" className="text-xs font-medium text-muted-foreground">
              Personal Access Token (fine-grained)
            </label>
            <input
              id="pat-input"
              type="password"
              autoComplete="off"
              value={tokenInput}
              onChange={(e) => setTokenInput(e.target.value)}
              placeholder="github_pat_..."
              className="h-10 w-full rounded-md border border-input bg-background px-3 font-mono text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>

          <label className="flex items-center gap-2 text-xs text-muted-foreground">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="h-4 w-4 rounded border-input accent-primary"
            />
            <span>Remember token on this device (localStorage; uncheck for session only)</span>
          </label>

          {authError ? (
            <div
              role="alert"
              className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
            >
              {authError}
            </div>
          ) : null}

          <Button type="submit" className="w-full" disabled={isChecking}>
            <KeyRound className="mr-1.5 h-4 w-4" />
            {isChecking ? 'Verifying token…' : 'Sign in'}
          </Button>

          <p className="text-[11px] leading-relaxed text-muted-foreground">
            Required scope: <strong>Contents: Read and write</strong> on{' '}
            <code className="font-mono">
              {REPO_OWNER}/{REPO_NAME}
            </code>
            . Optional: <strong>Actions: Read</strong> to poll live deploy status. The token stays
            only in your browser.
          </p>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PageHeader
          title="Admin"
          subtitle={`Connected to ${session.repoFullName} as @${session.login}`}
        />

        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-300">
            <ShieldCheck className="h-3.5 w-3.5" />@{session.login}
            {snapshot ? ` · ${snapshot.headSha.slice(0, 7)}` : ''}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void handleReloadRepo()}
            disabled={isLoadingRepo}
          >
            <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${isLoadingRepo ? 'animate-spin' : ''}`} />
            Reload
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={handleSignOut}>
            <LogOut className="mr-1.5 h-3.5 w-3.5" />
            Sign out
          </Button>
        </div>
      </div>

      {isLoadingRepo && !snapshot ? (
        <div className="rounded-lg border border-border bg-card p-6 text-sm text-muted-foreground">
          Loading latest data files from <code className="font-mono">main</code>…
        </div>
      ) : snapshot ? (
        <AliasDemoEditor
          key={snapshot.headSha}
          client={client}
          snapshot={snapshot}
          onCommitted={handleCommitted}
          onReload={() => void handleReloadRepo()}
          isReloading={isLoadingRepo}
        />
      ) : null}

      <div className="rounded-lg border border-dashed border-border bg-muted/20 p-4 text-xs text-muted-foreground">
        <strong>Coming in M5 (Admin round workflow):</strong> Round setup, seeded A/B draw, WhatsApp
        message generator, tip entry, close &amp; settle, Money one-tap ledger, and full master-data
        editor.
      </div>
    </div>
  );
}
