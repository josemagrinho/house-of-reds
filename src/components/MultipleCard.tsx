import { Link } from 'react-router-dom';
import { ExternalLink } from 'lucide-react';
import { isActiveTip } from '../../schema';
import { formatTipLabel, type MasterIndex, type MultipleOutcome } from '@/domain';
import { useT } from '@/i18n';
import { fmtEur, fmtOdds, fmtSignedEur } from '@/lib/format';
import { BoostBadge, StatusBadge } from './StatusBadge';

export function MultipleCard({
  outcome,
  master,
  showRoundLink = false,
}: {
  outcome: MultipleOutcome;
  master: MasterIndex;
  showRoundLink?: boolean;
}) {
  const t = useT();
  return (
    <div className="flex flex-col rounded-lg border border-border bg-card shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/30 px-4 py-3">
        <div className="flex items-center gap-2">
          {showRoundLink ? (
            <Link
              to={`/rounds/${outcome.roundNumber}`}
              className="text-sm font-semibold hover:text-primary hover:underline"
            >
              {t.common.roundPrefix} {outcome.roundNumber} · {t.common.multiplePrefix}{' '}
              {outcome.letter}
            </Link>
          ) : (
            <span className="text-sm font-semibold">
              {t.common.multiplePrefix} {outcome.letter}
            </span>
          )}
          <StatusBadge status={outcome.status} />
          {outcome.isOverridden ? (
            <BoostBadge rawOdds={outcome.rawOdds} reason={outcome.overrideReason} />
          ) : null}
        </div>
        <div className="flex items-center gap-3 text-xs tabular-nums">
          <span>
            <span className="text-muted-foreground">{t.columns.odds}: </span>
            <strong className="text-foreground">{fmtOdds(outcome.effectiveOdds)}</strong>
          </span>
          <span>
            <span className="text-muted-foreground">{t.common.retShort}: </span>
            <strong className="text-foreground">{fmtEur(outcome.returnAmount)}</strong>
          </span>
          <span
            className={
              outcome.profit > 0
                ? 'font-semibold text-emerald-600 dark:text-emerald-400'
                : outcome.profit < 0
                  ? 'font-semibold text-red-600 dark:text-red-400'
                  : 'text-muted-foreground'
            }
          >
            {fmtSignedEur(outcome.profit)}
          </span>
        </div>
      </div>

      <ul className="divide-y divide-border text-xs">
        {outcome.tips.map((tip) => {
          const player = master.playersById.get(tip.player);
          const playerName = player?.name ?? tip.player;

          if (!isActiveTip(tip)) {
            return (
              <li
                key={tip.player}
                className="flex items-center justify-between gap-2 px-4 py-2 text-muted-foreground"
              >
                <Link
                  to={`/players/${player?.slug ?? tip.player}`}
                  className="font-medium text-foreground hover:text-primary hover:underline"
                >
                  {playerName}
                </Link>
                <StatusBadge status="no_bet" />
              </li>
            );
          }

          const home = master.teamsById.get(tip.home);
          const away = master.teamsById.get(tip.away);
          const tipLabel = formatTipLabel(tip, master.marketsById);

          return (
            <li
              key={tip.player}
              className="flex flex-wrap items-center justify-between gap-2 px-4 py-2"
            >
              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <Link
                    to={`/players/${player?.slug ?? tip.player}`}
                    className="font-medium text-foreground hover:text-primary hover:underline"
                  >
                    {playerName}
                  </Link>
                  <span className="text-muted-foreground">·</span>
                  <span className="truncate">
                    <Link to={`/clubs/${tip.home}`} className="hover:text-primary hover:underline">
                      {home?.name ?? tip.home}
                    </Link>
                    {' vs '}
                    <Link to={`/clubs/${tip.away}`} className="hover:text-primary hover:underline">
                      {away?.name ?? tip.away}
                    </Link>
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 text-muted-foreground">
                  <span>{tipLabel}</span>
                  {tip.note ? (
                    <span className="rounded bg-muted px-1.5 py-0.5 text-[11px] font-medium text-foreground">
                      {tip.note}
                    </span>
                  ) : null}
                  {tip.matchResult ? (
                    <span className="rounded border border-border bg-background px-1.5 py-0.5 text-[11px] font-semibold text-foreground tabular-nums">
                      {tip.matchResult}
                    </span>
                  ) : null}
                  {tip.matchUrl ? (
                    <a
                      href={tip.matchUrl}
                      target="_blank"
                      rel="noreferrer"
                      title={t.common.openMatchLink}
                      className="inline-flex items-center gap-0.5 text-[11px] font-medium text-primary hover:underline"
                    >
                      {t.common.matchLinkLabel}
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  ) : null}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-semibold tabular-nums">{fmtOdds(tip.odds)}</span>
                <StatusBadge status={tip.status} />
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
