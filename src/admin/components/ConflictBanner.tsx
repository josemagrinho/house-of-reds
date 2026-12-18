import { AlertTriangle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function ConflictBanner({
  conflictingPaths,
  latestHeadSha,
  onReload,
  isReloading,
}: {
  conflictingPaths: string[];
  latestHeadSha: string;
  onReload: () => void;
  isReloading: boolean;
}) {
  return (
    <div
      role="alert"
      className="space-y-3 rounded-lg border border-amber-500/40 bg-amber-500/10 p-4 text-sm"
    >
      <div className="flex items-start gap-2">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
        <div className="space-y-1">
          <h3 className="font-semibold text-amber-800 dark:text-amber-200">
            Save conflict — main moved while you were editing
          </h3>
          <p className="text-xs text-muted-foreground">
            Another commit (<code className="font-mono">{latestHeadSha.slice(0, 7)}</code>) modified
            the same file(s) on <code className="font-mono">main</code>. Nothing was overwritten.
          </p>
        </div>
      </div>

      <ul className="list-disc space-y-0.5 pl-6 font-mono text-xs text-foreground">
        {conflictingPaths.map((p) => (
          <li key={p}>{p}</li>
        ))}
      </ul>

      <Button size="sm" variant="outline" onClick={onReload} disabled={isReloading}>
        <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${isReloading ? 'animate-spin' : ''}`} />
        Reload latest from main
      </Button>
    </div>
  );
}
