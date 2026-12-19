import { resolve } from 'node:path';
import {
  computeClubBreakdown,
  computeGlobalStats,
  computeLeaderboard,
  computeMultiplesLostByOne,
  computePlayerStats,
  computeRoundBreakdown,
  getSeasonDataset,
} from '../src/domain';
import { loadAndValidateDataDir } from './validate';

function fmtPct(rate: number | null): string {
  return rate === null ? '—' : `${(rate * 100).toFixed(1)}%`;
}

function fmtEur(amount: number): string {
  return `€${amount.toFixed(2)}`;
}

function fmtOdds(odds: number | null): string {
  return odds === null ? '—' : odds.toFixed(2);
}

interface CliOptions {
  seasonId: string;
  playerId?: string;
  roundNumber?: number;
  clubId?: string;
}

function parseArgs(argv: string[]): CliOptions {
  const opts: CliOptions = { seasonId: 's4' };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    const next = argv[i + 1];
    if (arg === '--season' && next) {
      opts.seasonId = next;
      i += 1;
    } else if (arg === '--player' && next) {
      opts.playerId = next;
      i += 1;
    } else if (arg === '--round' && next) {
      const parsed = Number(next);
      if (!Number.isInteger(parsed) || parsed <= 0) {
        throw new Error(`Invalid --round value: "${next}"`);
      }
      opts.roundNumber = parsed;
      i += 1;
    } else if (arg === '--club' && next) {
      opts.clubId = next;
      i += 1;
    }
  }
  return opts;
}

function main(): void {
  const opts = parseArgs(process.argv.slice(2));
  const dataDir = resolve('data');
  const { dataset, errors } = loadAndValidateDataDir(dataDir);

  if (!dataset || errors.length > 0) {
    console.error('Data validation failed:');
    for (const err of errors) console.error(`  - ${err}`);
    process.exit(1);
  }

  if (opts.playerId) {
    const p = computePlayerStats(dataset, opts.seasonId, opts.playerId);
    const s = p.summary;
    console.log(`=== ${s.playerName} (${opts.seasonId}) ===`);
    console.log(
      `Tips: ${s.tips} (bets: ${s.bets}) | W/L/P/NB: ${s.won}/${s.lost}/${s.push}/${s.noBet} | Win rate: ${fmtPct(s.winRate)}`,
    );
    console.log(
      `Avg odds: ${fmtOdds(s.avgOdds)} | Avg won odds: ${fmtOdds(s.avgWonOdds)} | Won multiplier: ${s.wonOddsMultiplier !== null ? s.wonOddsMultiplier.toFixed(2) : '—'}`,
    );
    console.log(
      `Fines paid: ${fmtEur(s.finesPaid)} | Pending debt: ${fmtEur(s.pendingDebt)} | Late fines: ${s.lateFinesCount} (${fmtEur(s.lateFinesAmount)}, unpaid ${fmtEur(s.unpaidLateFines)}) | Combined owed: ${fmtEur(s.combinedTotalOwed)}`,
    );
    console.log(
      `Multiples lost by 1 (sole red): ${p.lostByOne.count} of ${p.lostByOne.totalGroupCount} (${fmtEur(p.lostByOne.totalPotentialReturn)} missed return)`,
    );

    console.log('\nTop 5 Clubs:');
    for (const c of p.clubs.slice(0, 5)) {
      console.log(
        `  ${c.teamName}: ${c.bets} bets (${c.home}H/${c.away}A), ${c.greens}G/${c.reds}R (${fmtPct(c.winRate)}), avg ${fmtOdds(c.avgOdds)}`,
      );
    }

    console.log('\nTop 5 Markets:');
    for (const m of p.markets.slice(0, 5)) {
      console.log(
        `  ${m.marketLabel}: ${m.bets} bets, ${m.greens}G/${m.reds}R (${fmtPct(m.winRate)}), avg ${fmtOdds(m.avgOdds)}`,
      );
    }

    console.log('\nOdds Ranges:');
    for (const o of p.oddsRanges) {
      if (o.bets === 0) continue;
      console.log(
        `  ${o.label}: ${o.bets} bets, ${o.greens}G/${o.reds}R (${fmtPct(o.winRate)}), avg ${fmtOdds(o.avgOdds)}`,
      );
    }
    return;
  }

  if (opts.roundNumber !== undefined) {
    const rounds = computeRoundBreakdown(dataset, opts.seasonId);
    const round = rounds.find((r) => r.roundNumber === opts.roundNumber);
    if (!round) {
      console.error(`Round ${opts.roundNumber} not found in season "${opts.seasonId}"`);
      process.exit(1);
    }
    console.log(`=== Round ${round.roundNumber} (${round.status}) ===`);
    console.log(
      `Tips: ${round.tips} (bets: ${round.bets}) | W/L/P/NB: ${round.won}/${round.lost}/${round.push}/${round.noBet} | Win rate: ${fmtPct(round.winRate)}`,
    );
    console.log(
      `Odds min/avg/max: ${fmtOdds(round.minOdds)} / ${fmtOdds(round.avgOdds)} / ${fmtOdds(round.maxOdds)} | Unique competitions: ${round.uniqueCompetitions}`,
    );
    console.log(
      `Loss fines: ${fmtEur(round.fines)} | Late fines: ${round.lateFinesCount} (${fmtEur(round.lateFinesAmount)})`,
    );
    for (const letter of ['A', 'B'] as const) {
      const m = round.multiples[letter];
      const overrideNote = m.isOverridden
        ? ` [BOOSTED from ${m.rawOdds.toFixed(2)}: ${m.overrideReason}]`
        : '';
      console.log(
        `  Multiple ${letter}: ${m.status.toUpperCase()} | odds ${m.effectiveOdds.toFixed(2)}${overrideNote} | return ${fmtEur(m.returnAmount)} | profit ${fmtEur(m.profit)}`,
      );
    }
    return;
  }

  if (opts.clubId) {
    const clubs = computeClubBreakdown(dataset, opts.seasonId);
    const club = clubs.find((c) => c.teamId === opts.clubId);
    if (!club) {
      console.error(`Club "${opts.clubId}" not found in season "${opts.seasonId}"`);
      process.exit(1);
    }
    console.log(`=== ${club.teamName} (${opts.seasonId}) ===`);
    console.log(
      `Bets: ${club.bets} (${club.home} home / ${club.away} away) | ${club.greens}G / ${club.reds}R / ${club.pushes}P | Win rate: ${fmtPct(club.winRate)}`,
    );
    console.log(
      `Odds min/avg/max: ${fmtOdds(club.minOdds)} / ${fmtOdds(club.avgOdds)} / ${fmtOdds(club.maxOdds)} | Best won odd: ${fmtOdds(club.bestWonOdd)}`,
    );
    return;
  }

  // Default: Global stats + Classification
  const seasonDataset = getSeasonDataset(dataset, opts.seasonId);
  const g = computeGlobalStats(seasonDataset);
  const leaderboard = computeLeaderboard(dataset, opts.seasonId);
  const lostByOne = computeMultiplesLostByOne(dataset, opts.seasonId);

  console.log(`=== House of Reds — ${seasonDataset.season.name} ===`);
  console.log(
    `Rounds: ${g.roundsCount} (${g.settledRoundsCount} settled) | Tips: ${g.totalTips} (bets: ${g.realBets}, pushes: ${g.pushes}, no_bet: ${g.noBets})`,
  );
  console.log(`Greens / Reds: ${g.greens} / ${g.reds} | Win rate: ${fmtPct(g.winRate)}`);
  console.log(
    `Staked: ${fmtEur(g.totalStaked)} | Returns: ${fmtEur(g.totalReturns)} | Profit: ${fmtEur(g.profit)} | Multiples W/L: ${g.multiplesWon}/${g.multiplesLost} (lost by 1: ${g.multiplesLostByOne})`,
  );
  if (lostByOne.total > 0) {
    const culprits = lostByOne.byPlayer.map((p) => `${p.playerName} (${p.count})`).join(', ');
    console.log(
      `Lost by 1 breakdown (${fmtEur(lostByOne.totalPotentialReturn)} missed return): ${culprits}`,
    );
  }
  console.log(
    `Loss fines: ${fmtEur(g.totalLossFines)} (Group bank paid: ${fmtEur(g.groupBank)}) | Late fines: ${g.lateFinesCount} (${fmtEur(g.totalLateFines)}, paid ${fmtEur(g.paidLateFines)}) | Combined bank: ${fmtEur(g.combinedBank)}`,
  );

  console.log('\nClassification:');
  for (let i = 0; i < leaderboard.length; i++) {
    const r = leaderboard[i]!;
    console.log(
      `  ${String(i + 1).padStart(2, ' ')}. ${r.playerName.padEnd(20, ' ')} ${String(r.won).padStart(2, ' ')}G/${String(r.lost).padStart(2, ' ')}R (${fmtPct(r.winRate).padStart(5, ' ')}) | avg ${fmtOdds(r.avgOdds)} | paid ${fmtEur(r.finesPaid).padStart(6, ' ')} | debt ${fmtEur(r.pendingDebt).padStart(6, ' ')} | total owed ${fmtEur(r.combinedTotalOwed).padStart(6, ' ')}`,
    );
  }
}

main();
