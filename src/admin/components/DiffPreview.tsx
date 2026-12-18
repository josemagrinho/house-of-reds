import type { FileDiff } from '../diff';

export function DiffPreview({ diffs }: { diffs: FileDiff[] }) {
  if (diffs.length === 0) {
    return (
      <div className="rounded-lg border border-border bg-muted/20 p-4 text-xs text-muted-foreground">
        No pending changes.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {diffs.map((diff) => (
        <div
          key={diff.path}
          className="overflow-hidden rounded-lg border border-border bg-card shadow-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/40 px-3 py-2 text-xs">
            <span className="font-mono font-medium text-foreground">{diff.path}</span>
            <div className="flex items-center gap-2 tabular-nums">
              <span className="text-emerald-600 dark:text-emerald-400">+{diff.additions}</span>
              <span className="text-red-600 dark:text-red-400">-{diff.deletions}</span>
            </div>
          </div>
          <pre className="overflow-x-auto p-3 font-mono text-xs leading-relaxed">
            {diff.lines.map((line, idx) => (
              <div
                key={idx}
                className={
                  line.type === 'add'
                    ? 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300'
                    : line.type === 'remove'
                      ? 'bg-red-500/15 text-red-800 dark:text-red-300'
                      : 'text-muted-foreground'
                }
              >
                <span className="inline-block w-4 select-none">
                  {line.type === 'add' ? '+' : line.type === 'remove' ? '-' : ' '}
                </span>
                {line.text}
              </div>
            ))}
          </pre>
        </div>
      ))}
    </div>
  );
}
