import { useMemo, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import type { Dataset, SeasonDataset } from '../../../schema';
import { Button } from '@/components/ui/button';
import { formatDebtMessage, formatRoundOpenMessage } from '../workflow';

export function MessagesScreen({
  dataset,
  seasonDataset,
}: {
  dataset: Dataset;
  seasonDataset: SeasonDataset;
}) {
  const sortedRounds = useMemo(
    () => [...seasonDataset.rounds].sort((a, b) => b.number - a.number),
    [seasonDataset.rounds],
  );
  const [selectedRoundNum, setSelectedRoundNum] = useState<number>(sortedRounds[0]?.number ?? 1);
  const [copiedKey, setCopiedKey] = useState<'open' | 'debt' | null>(null);

  const selectedRound = sortedRounds.find((r) => r.number === selectedRoundNum) ?? sortedRounds[0];
  const openMessage = useMemo(
    () =>
      selectedRound ? formatRoundOpenMessage(selectedRound.number, selectedRound.closesAt) : '',
    [selectedRound],
  );
  const debtMessage = useMemo(
    () => formatDebtMessage(dataset, seasonDataset.season.id),
    [dataset, seasonDataset.season.id],
  );

  async function copyText(key: 'open' | 'debt', text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((cur) => (cur === key ? null : cur)), 2000);
    } catch {
      // Clipboard API may be blocked in non-HTTPS contexts
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {/* Round Open Message */}
      <div className="space-y-3 rounded-lg border border-border bg-card p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold">Round Open (WhatsApp)</h2>
          <select
            value={selectedRoundNum}
            onChange={(e) => setSelectedRoundNum(Number(e.target.value))}
            className="h-8 rounded-md border border-input bg-background px-2 text-xs"
          >
            {sortedRounds.map((r) => (
              <option key={r.number} value={r.number}>
                Round {r.number}
              </option>
            ))}
          </select>
        </div>

        <pre className="overflow-x-auto rounded-md border border-border bg-muted/30 p-3 font-sans text-sm whitespace-pre-wrap">
          {openMessage}
        </pre>

        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => void copyText('open', openMessage)}
        >
          {copiedKey === 'open' ? (
            <>
              <Check className="mr-1.5 h-4 w-4 text-emerald-600" />
              Copied
            </>
          ) : (
            <>
              <Copy className="mr-1.5 h-4 w-4" />
              Copy message
            </>
          )}
        </Button>
      </div>

      {/* Livro do Judeu */}
      <div className="space-y-3 rounded-lg border border-border bg-card p-4 shadow-xs">
        <h2 className="text-base font-semibold">Livro do Judeu (Debt)</h2>

        <pre className="overflow-x-auto rounded-md border border-border bg-muted/30 p-3 font-sans text-sm whitespace-pre-wrap">
          {debtMessage}
        </pre>

        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => void copyText('debt', debtMessage)}
        >
          {copiedKey === 'debt' ? (
            <>
              <Check className="mr-1.5 h-4 w-4 text-emerald-600" />
              Copied
            </>
          ) : (
            <>
              <Copy className="mr-1.5 h-4 w-4" />
              Copy message
            </>
          )}
        </Button>
      </div>
    </div>
  );
}
