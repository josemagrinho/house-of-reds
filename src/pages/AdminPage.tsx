import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  CheckSquare,
  Database,
  Dices,
  KeyRound,
  ListChecks,
  LogOut,
  MessageSquare,
  RefreshCw,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import {
  clearStoredToken,
  createGitHubClient,
  loadStoredToken,
  readDatasetFromRepo,
  REPO_NAME,
  REPO_OWNER,
  saveStoredToken,
  validateRepoFiles,
  verifyToken,
  type GitHubApiClient,
  type RepoSnapshot,
  type VerifiedSession,
} from '@/admin';
import { MasterDataScreen } from '@/admin/screens/MasterDataScreen';
import { MessagesScreen } from '@/admin/screens/MessagesScreen';
import { MoneyAdminScreen } from '@/admin/screens/MoneyAdminScreen';
import { RoundSetupScreen } from '@/admin/screens/RoundSetupScreen';
import { SettleScreen } from '@/admin/screens/SettleScreen';
import { TipEntryScreen } from '@/admin/screens/TipEntryScreen';
import { PageHeader } from '@/components/PageState';
import { Button } from '@/components/ui/button';

type AdminTab = 'round' | 'messages' | 'tips' | 'settle' | 'money' | 'master';

const ADMIN_TABS: Array<{ id: AdminTab; label: string; icon: typeof Dices }> = [
  { id: 'round', label: 'Round & Draw', icon: Dices },
  { id: 'messages', label: 'Messages', icon: MessageSquare },
  { id: 'tips', label: 'Tip Entry', icon: ListChecks },
  { id: 'settle', label: 'Settle', icon: CheckSquare },
  { id: 'money', label: 'Money', icon: Wallet },
  { id: 'master', label: 'Master Data', icon: Database },
];

export function AdminPage() {
  const [tokenInput, setTokenInput] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isChecking, setIsChecking] = useState(() => loadStoredToken() !== null);

  const [client, setClient] = useState<GitHubApiClient | null>(null);
  const [session, setSession] = useState<VerifiedSession | null>(null);
  const [snapshot, setSnapshot] = useState<RepoSnapshot | null>(null);
  const [isLoadingRepo, setIsLoadingRepo] = useState(false);
  const [activeTab, setActiveTab] = useState<AdminTab>('round');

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
    const validated = validateRepoFiles(nextFiles);
    setSnapshot({
      headSha: newHeadSha,
      files: nextFiles,
      dataset: validated.dataset,
      errors: validated.errors,
      warnings: validated.warnings,
    });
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

  const dataset = snapshot?.dataset;
  const seasonDataset = dataset?.seasons.find((s) => s.season.id === 's4') ?? dataset?.seasons[0];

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

      {/* Mobile-friendly scrollable tab bar */}
      <nav
        aria-label="Admin workflow sections"
        className="flex gap-1.5 overflow-x-auto border-b border-border pb-2"
      >
        {ADMIN_TABS.map(({ id, label, icon: Icon }) => (
          <Button
            key={id}
            type="button"
            size="sm"
            variant={activeTab === id ? 'default' : 'ghost'}
            onClick={() => setActiveTab(id)}
            className="shrink-0"
          >
            <Icon className="mr-1.5 h-4 w-4" />
            {label}
          </Button>
        ))}
      </nav>

      {isLoadingRepo && !snapshot ? (
        <div className="rounded-lg border border-border bg-card p-6 text-sm text-muted-foreground">
          Loading latest data files from <code className="font-mono">main</code>…
        </div>
      ) : snapshot && dataset && seasonDataset ? (
        <div>
          {activeTab === 'round' ? (
            <RoundSetupScreen
              key={`round-${snapshot.headSha}`}
              client={client}
              snapshot={snapshot}
              seasonDataset={seasonDataset}
              onCommitted={handleCommitted}
              onReload={() => void handleReloadRepo()}
              isReloading={isLoadingRepo}
            />
          ) : null}

          {activeTab === 'messages' ? (
            <MessagesScreen dataset={dataset} seasonDataset={seasonDataset} />
          ) : null}

          {activeTab === 'tips' ? (
            <TipEntryScreen
              key={`tips-${snapshot.headSha}`}
              client={client}
              snapshot={snapshot}
              dataset={dataset}
              seasonDataset={seasonDataset}
              onCommitted={handleCommitted}
              onReload={() => void handleReloadRepo()}
              isReloading={isLoadingRepo}
            />
          ) : null}

          {activeTab === 'settle' ? (
            <SettleScreen
              key={`settle-${snapshot.headSha}`}
              client={client}
              snapshot={snapshot}
              dataset={dataset}
              seasonDataset={seasonDataset}
              onCommitted={handleCommitted}
              onReload={() => void handleReloadRepo()}
              isReloading={isLoadingRepo}
            />
          ) : null}

          {activeTab === 'money' ? (
            <MoneyAdminScreen
              key={`money-${snapshot.headSha}`}
              client={client}
              snapshot={snapshot}
              dataset={dataset}
              seasonDataset={seasonDataset}
              onCommitted={handleCommitted}
              onReload={() => void handleReloadRepo()}
              isReloading={isLoadingRepo}
            />
          ) : null}

          {activeTab === 'master' ? (
            <MasterDataScreen
              key={`master-${snapshot.headSha}`}
              client={client}
              snapshot={snapshot}
              dataset={dataset}
              onCommitted={handleCommitted}
              onReload={() => void handleReloadRepo()}
              isReloading={isLoadingRepo}
            />
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
