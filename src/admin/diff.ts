export interface DiffLine {
  type: 'context' | 'add' | 'remove';
  text: string;
}

export interface FileDiff {
  path: string;
  status: 'added' | 'modified' | 'deleted';
  lines: DiffLine[];
  additions: number;
  deletions: number;
}

/**
 * Computes a concise line-level diff preview for changed files (with 2 lines of context).
 */
export function computeFileDiffs(
  baseFiles: Record<string, string>,
  nextFiles: Record<string, string>,
): FileDiff[] {
  const allPaths = [...new Set([...Object.keys(baseFiles), ...Object.keys(nextFiles)])].sort();
  const diffs: FileDiff[] = [];

  for (const path of allPaths) {
    const before = baseFiles[path];
    const after = nextFiles[path];
    if (before === after) continue;

    if (before === undefined && after !== undefined) {
      const afterLines = after.split('\n');
      diffs.push({
        path,
        status: 'added',
        lines: afterLines.map((text) => ({ type: 'add', text })),
        additions: afterLines.length,
        deletions: 0,
      });
      continue;
    }

    if (before !== undefined && after === undefined) {
      const beforeLines = before.split('\n');
      diffs.push({
        path,
        status: 'deleted',
        lines: beforeLines.map((text) => ({ type: 'remove', text })),
        additions: 0,
        deletions: beforeLines.length,
      });
      continue;
    }

    const oldLines = (before ?? '').split('\n');
    const newLines = (after ?? '').split('\n');
    const rawDiff = lcsDiff(oldLines, newLines);

    // Keep changed lines plus 2 lines of surrounding context
    const keep = new Array<boolean>(rawDiff.length).fill(false);
    for (let i = 0; i < rawDiff.length; i++) {
      if (rawDiff[i]!.type !== 'context') {
        const start = Math.max(0, i - 2);
        const end = Math.min(rawDiff.length - 1, i + 2);
        for (let j = start; j <= end; j++) keep[j] = true;
      }
    }

    const lines: DiffLine[] = [];
    let additions = 0;
    let deletions = 0;
    for (let i = 0; i < rawDiff.length; i++) {
      const line = rawDiff[i]!;
      if (!keep[i]) continue;
      lines.push(line);
      if (line.type === 'add') additions += 1;
      else if (line.type === 'remove') deletions += 1;
    }

    diffs.push({
      path,
      status: 'modified',
      lines,
      additions,
      deletions,
    });
  }

  return diffs;
}

function lcsDiff(a: string[], b: string[]): DiffLine[] {
  // Trim common prefix and suffix to keep DP tiny on large JSON files
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) {
    start += 1;
  }

  let endA = a.length - 1;
  let endB = b.length - 1;
  while (endA >= start && endB >= start && a[endA] === b[endB]) {
    endA -= 1;
    endB -= 1;
  }

  const prefix: DiffLine[] = a.slice(0, start).map((text) => ({ type: 'context', text }));
  const suffix: DiffLine[] = a.slice(endA + 1).map((text) => ({ type: 'context', text }));

  const midA = a.slice(start, endA + 1);
  const midB = b.slice(start, endB + 1);

  // Fallback for very large changed regions
  if (midA.length * midB.length > 250_000) {
    return [
      ...prefix,
      ...midA.map((text): DiffLine => ({ type: 'remove', text })),
      ...midB.map((text): DiffLine => ({ type: 'add', text })),
      ...suffix,
    ];
  }

  const m = midA.length;
  const n = midB.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));

  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (midA[i] === midB[j]) {
        dp[i]![j] = 1 + dp[i + 1]![j + 1]!;
      } else {
        dp[i]![j] = Math.max(dp[i + 1]![j]!, dp[i]![j + 1]!);
      }
    }
  }

  const middle: DiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (midA[i] === midB[j]) {
      middle.push({ type: 'context', text: midA[i]! });
      i += 1;
      j += 1;
    } else if (dp[i + 1]![j]! >= dp[i]![j + 1]!) {
      middle.push({ type: 'remove', text: midA[i]! });
      i += 1;
    } else {
      middle.push({ type: 'add', text: midB[j]! });
      j += 1;
    }
  }
  while (i < m) {
    middle.push({ type: 'remove', text: midA[i]! });
    i += 1;
  }
  while (j < n) {
    middle.push({ type: 'add', text: midB[j]! });
    j += 1;
  }

  return [...prefix, ...middle, ...suffix];
}
