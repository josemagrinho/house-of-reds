import { useMemo, useState } from 'react';
import { CheckCheck } from 'lucide-react';
import type { Dataset, PaymentKind, PaymentsFile, SeasonDataset } from '../../../schema';
import { StatCard } from '@/components/StatCard';
import { Button } from '@/components/ui/button';
import { calcMoneySummary, indexMasterData } from '@/domain';
import { fmtEur } from '@/lib/format';
import { AdminCommitBar } from '../components/AdminCommitBar';
import type { GitHubApiClient, RepoSnapshot } from '../github';
import {
  markAllPaidForPlayer,
  paymentsFilePath,
  serializeJson,
  togglePaymentRecord,
} from '../workflow';

const KIND_LABELS: Record<PaymentKind, string> = {
  fee: 'Entry fee',
  fine: 'Loss fine',
  late_fine: 'Late fine',
};

export function MoneyAdminScreen({
  client,
  snapshot,
  dataset,
  seasonDataset,
  onCommitted,
  onReload,
  isReloading,
}: {
  client: GitHubApiClient;
  snapshot: RepoSnapshot;
  dataset: Dataset;
  seasonDataset: SeasonDataset;
  onCommitted: (nextFiles: Record<string, string>, newHeadSha: string) => void;
  onReload: () => void;
  isReloading: boolean;
}) {
  const seasonId = seasonDataset.season.id;
  const master = useMemo(() => indexMasterData(dataset), [dataset]);
  const [editedPayments, setEditedPayments] = useState<PaymentsFile | null>(null);
  const [showSettledPlayers, setShowSettledPlayers] = useState(false);

  const workingPayments = editedPayments ?? seasonDataset.payments;
  const workingSeasonDataset = useMemo<SeasonDataset>(
    () => ({ ...seasonDataset, payments: workingPayments }),
    [seasonDataset, workingPayments],
  );

  const summary = useMemo(() => calcMoneySummary(workingSeasonDataset), [workingSeasonDataset]);

  const nextFiles = useMemo<Record<string, string>>(
    () => ({
      ...snapshot.files,
      [paymentsFilePath(seasonId)]: serializeJson(workingPayments),
    }),
    [snapshot.files, seasonId, workingPayments],
  );

  const visiblePlayers = useMemo(() => {
    const sorted = [...summary.players].sort((a, b) => {
      if (b.combinedTotalOwed !== a.combinedTotalOwed) {
        return b.combinedTotalOwed - a.combinedTotalOwed;
      }
      const nameA = master.playersById.get(a.playerId)?.name ?? a.playerId;
      const nameB = master.playersById.get(b.playerId)?.name ?? b.playerId;
      return nameA.localeCompare(nameB, 'pt');
    });
    return showSettledPlayers ? sorted : sorted.filter((p) => p.combinedTotalOwed > 0);
  }, [summary.players, showSettledPlayers, master]);

  function handleMarkAllPaid(playerId: string) {
    setEditedPayments(markAllPaidForPlayer(workingSeasonDataset, playerId));
  }

  function handleMarkItemPaid(playerId: string, roundNumber: number, kind: PaymentKind) {
    setEditedPayments(
      togglePaymentRecord(workingPayments, { player: playerId, round: roundNumber, kind }, true),
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Group Bank"
          value={fmtEur(summary.groupBank)}
          subtext={`+${fmtEur(summary.paidLateFines)} late fines`}
          tone="brand"
        />
        <StatCard label="Combined Bank" value={fmtEur(summary.combinedBank)} tone="positive" />
        <StatCard
          label="Pending Debt"
          value={fmtEur(summary.totalPendingDebt)}
          subtext={`Unpaid late: ${fmtEur(summary.unpaidLateFines)}`}
          tone={summary.totalPendingDebt > 0 ? 'negative' : 'positive'}
        />
        <StatCard
          label="Combined Owed"
          value={fmtEur(summary.totalCombinedOwed)}
          tone={summary.totalCombinedOwed > 0 ? 'negative' : 'positive'}
        />
      </div>

      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-semibold">
          {showSettledPlayers
            ? 'All Players'
            : `Players With Open Balances (${visiblePlayers.length})`}
        </h2>
        <label className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
          <input
            type="checkbox"
            checked={showSettledPlayers}
            onChange={(e) => setShowSettledPlayers(e.target.checked)}
            className="h-4 w-4 accent-primary"
          />
          <span>Show settled players</span>
        </label>
      </div>

      {visiblePlayers.length === 0 ? (
        <div className="rounded-lg border border-border bg-card p-6 text-sm text-muted-foreground">
          Everyone is settled — no open balances!
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {visiblePlayers.map((p) => {
            const name = master.playersById.get(p.playerId)?.name ?? p.playerId;
            return (
              <div
                key={p.playerId}
                className="space-y-3 rounded-lg border border-border bg-card p-4 shadow-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2">
                  <div>
                    <div className="font-semibold">{name}</div>
                    <div className="text-xs text-muted-foreground tabular-nums">
                      Debt {fmtEur(p.pendingDebt)} · Late {fmtEur(p.unpaidLateFines)} · Total{' '}
                      <strong className="text-foreground">{fmtEur(p.combinedTotalOwed)}</strong>
                    </div>
                  </div>
                  {p.unpaidItems.length > 0 ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => handleMarkAllPaid(p.playerId)}
                    >
                      <CheckCheck className="mr-1.5 h-3.5 w-3.5" />
                      Mark all paid
                    </Button>
                  ) : (
                    <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                      Settled ✓
                    </span>
                  )}
                </div>

                {p.unpaidItems.length > 0 ? (
                  <ul className="space-y-1.5 text-xs">
                    {p.unpaidItems.map((item, idx) => (
                      <li
                        key={`${item.roundNumber}-${item.kind}-${idx}`}
                        className="flex items-center justify-between gap-2"
                      >
                        <label className="inline-flex cursor-pointer items-center gap-2">
                          <input
                            type="checkbox"
                            checked={false}
                            onChange={() =>
                              handleMarkItemPaid(p.playerId, item.roundNumber, item.kind)
                            }
                            className="h-4 w-4 accent-primary"
                          />
                          <span>
                            R{item.roundNumber} · {KIND_LABELS[item.kind]}
                          </span>
                        </label>
                        <span className="font-semibold tabular-nums">{fmtEur(item.amount)}</span>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            );
          })}
        </div>
      )}

      <AdminCommitBar
        client={client}
        snapshot={snapshot}
        nextFiles={nextFiles}
        defaultMessage={`payments: update ${seasonId} paid records`}
        onCommitted={(files, sha) => {
          setEditedPayments(null);
          onCommitted(files, sha);
        }}
        onReload={onReload}
        isReloading={isReloading}
        onDiscard={() => setEditedPayments(null)}
      />
    </div>
  );
}
