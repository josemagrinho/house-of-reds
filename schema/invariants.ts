import type { CompetitionsFile, Market, MarketsFile, PlayersFile, TeamsFile } from './master';
import type { PaymentsFile } from './payments';
import type { ActiveTip, Round, Tip } from './round';
import type { Season } from './season';

export interface SeasonDataset {
  season: Season;
  rounds: Round[];
  payments: PaymentsFile;
}

export interface Dataset {
  players: PlayersFile;
  teams: TeamsFile;
  competitions: CompetitionsFile;
  markets: MarketsFile;
  seasons: SeasonDataset[];
}

export interface ValidationResult {
  errors: string[];
  warnings: string[];
}

function normalizeKey(value: string): string {
  return value.trim().toLowerCase();
}

export function isActiveTip(tip: Tip): tip is ActiveTip {
  return tip.status !== 'no_bet';
}

function checkUniqueMasterEntries<T extends { id: string; aliases: string[] }>(
  kind: string,
  items: T[],
  getLabel: (item: T) => string,
  errors: string[],
): Map<string, T> {
  const byId = new Map<string, T>();
  const seenNames = new Map<string, string>();

  for (const item of items) {
    if (byId.has(item.id)) {
      errors.push(`${kind}: duplicate id "${item.id}"`);
    } else {
      byId.set(item.id, item);
    }

    const labelKey = normalizeKey(getLabel(item));
    const existingLabelOwner = seenNames.get(labelKey);
    if (existingLabelOwner && existingLabelOwner !== item.id) {
      errors.push(
        `${kind}: name/alias collision "${getLabel(item)}" between "${existingLabelOwner}" and "${item.id}"`,
      );
    } else {
      seenNames.set(labelKey, item.id);
    }

    for (const alias of item.aliases) {
      const aliasKey = normalizeKey(alias);
      const existingAliasOwner = seenNames.get(aliasKey);
      if (existingAliasOwner && existingAliasOwner !== item.id) {
        errors.push(
          `${kind}: alias "${alias}" on "${item.id}" collides with "${existingAliasOwner}"`,
        );
      } else {
        seenNames.set(aliasKey, item.id);
      }
    }
  }

  return byId;
}

export function validateDataset(dataset: Dataset): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  // 1. Master files uniqueness
  const playersById = checkUniqueMasterEntries(
    'players',
    dataset.players.players,
    (p) => p.name,
    errors,
  );
  const playerSlugs = new Set<string>();
  for (const player of dataset.players.players) {
    if (playerSlugs.has(player.slug)) {
      errors.push(`players: duplicate slug "${player.slug}"`);
    }
    playerSlugs.add(player.slug);
  }

  const teamsById = checkUniqueMasterEntries('teams', dataset.teams.teams, (t) => t.name, errors);
  const competitionsById = checkUniqueMasterEntries(
    'competitions',
    dataset.competitions.competitions,
    (c) => c.name,
    errors,
  );
  const marketsById: Map<string, Market> = checkUniqueMasterEntries(
    'markets',
    dataset.markets.markets,
    (m) => m.label,
    errors,
  );

  // 2. Seasons
  const seenSeasonIds = new Set<string>();

  for (const { season, rounds, payments } of dataset.seasons) {
    const sPrefix = `season/${season.id}`;

    if (seenSeasonIds.has(season.id)) {
      errors.push(`${sPrefix}: duplicate season id "${season.id}"`);
    }
    seenSeasonIds.add(season.id);

    // Season players
    const seasonPlayers = new Set<string>();
    for (const playerId of season.players) {
      if (seasonPlayers.has(playerId)) {
        errors.push(`${sPrefix}: duplicate player "${playerId}" in season.players`);
      }
      seasonPlayers.add(playerId);
      if (!playersById.has(playerId)) {
        errors.push(`${sPrefix}: unknown player "${playerId}" in season.players`);
      }
    }

    const expectedPlayersPerRound = season.rules.tipsPerMultiple * 2;
    if (season.players.length !== expectedPlayersPerRound) {
      errors.push(
        `${sPrefix}: season has ${season.players.length} players, expected ${expectedPlayersPerRound} (2 × tipsPerMultiple=${season.rules.tipsPerMultiple})`,
      );
    }

    // Season rounds list vs loaded round files
    const declaredRounds = new Set<number>();
    let prevRoundNum: number | null = null;
    for (const roundNum of season.rounds) {
      if (declaredRounds.has(roundNum)) {
        errors.push(`${sPrefix}: duplicate round number ${roundNum} in season.rounds`);
      }
      declaredRounds.add(roundNum);
      if (prevRoundNum !== null && roundNum <= prevRoundNum) {
        errors.push(`${sPrefix}: season.rounds is not strictly increasing at ${roundNum}`);
      }
      prevRoundNum = roundNum;
    }

    const roundsByNumber = new Map<number, Round>();
    for (const round of rounds) {
      if (roundsByNumber.has(round.number)) {
        errors.push(`${sPrefix}: duplicate round file for round ${round.number}`);
      }
      roundsByNumber.set(round.number, round);
      if (!declaredRounds.has(round.number)) {
        errors.push(
          `${sPrefix}: round ${round.number} exists on disk but is missing from season.rounds`,
        );
      }
    }
    for (const roundNum of declaredRounds) {
      if (!roundsByNumber.has(roundNum)) {
        errors.push(`${sPrefix}: round ${roundNum} listed in season.rounds has no round file`);
      }
    }

    // 3. Round-level invariants
    for (const round of rounds) {
      const rPrefix = `${sPrefix}/round-${String(round.number).padStart(2, '0')}`;

      // Draw checks
      const drawA = new Set<string>();
      const drawB = new Set<string>();

      if (round.draw.A.length !== season.rules.tipsPerMultiple) {
        errors.push(
          `${rPrefix}: draw.A has ${round.draw.A.length} players, expected ${season.rules.tipsPerMultiple}`,
        );
      }
      if (round.draw.B.length !== season.rules.tipsPerMultiple) {
        errors.push(
          `${rPrefix}: draw.B has ${round.draw.B.length} players, expected ${season.rules.tipsPerMultiple}`,
        );
      }

      for (const playerId of round.draw.A) {
        if (!seasonPlayers.has(playerId)) {
          errors.push(`${rPrefix}: draw.A player "${playerId}" is not in season.players`);
        }
        if (drawA.has(playerId)) {
          errors.push(`${rPrefix}: duplicate player "${playerId}" in draw.A`);
        }
        drawA.add(playerId);
      }
      for (const playerId of round.draw.B) {
        if (!seasonPlayers.has(playerId)) {
          errors.push(`${rPrefix}: draw.B player "${playerId}" is not in season.players`);
        }
        if (drawB.has(playerId)) {
          errors.push(`${rPrefix}: duplicate player "${playerId}" in draw.B`);
        }
        if (drawA.has(playerId)) {
          errors.push(`${rPrefix}: player "${playerId}" appears in both draw.A and draw.B`);
        }
        drawB.add(playerId);
      }
      for (const playerId of seasonPlayers) {
        if (!drawA.has(playerId) && !drawB.has(playerId)) {
          errors.push(`${rPrefix}: season player "${playerId}" is missing from round draw`);
        }
      }

      // Tips checks
      const tipsByPlayer = new Map<string, Tip>();
      let countA = 0;
      let countB = 0;
      const matchesSeen = new Map<string, string[]>();

      for (const tip of round.tips) {
        if (!seasonPlayers.has(tip.player)) {
          errors.push(`${rPrefix}: tip player "${tip.player}" is not in season.players`);
        }
        if (tipsByPlayer.has(tip.player)) {
          errors.push(`${rPrefix}: duplicate tip for player "${tip.player}"`);
        }
        tipsByPlayer.set(tip.player, tip);

        if (tip.multiple === 'A') {
          countA += 1;
          if (!drawA.has(tip.player)) {
            errors.push(
              `${rPrefix}: tip for "${tip.player}" has multiple "A" but draw puts them in "B"`,
            );
          }
        } else {
          countB += 1;
          if (!drawB.has(tip.player)) {
            errors.push(
              `${rPrefix}: tip for "${tip.player}" has multiple "B" but draw puts them in "A"`,
            );
          }
        }

        if (round.status === 'settled' && tip.status === 'pending') {
          errors.push(`${rPrefix}: settled round cannot contain pending tip for "${tip.player}"`);
        }

        if (isActiveTip(tip)) {
          if (!competitionsById.has(tip.competition)) {
            errors.push(
              `${rPrefix}: tip for "${tip.player}" references unknown competition "${tip.competition}"`,
            );
          }
          if (!teamsById.has(tip.home)) {
            errors.push(
              `${rPrefix}: tip for "${tip.player}" references unknown home team "${tip.home}"`,
            );
          }
          if (!teamsById.has(tip.away)) {
            errors.push(
              `${rPrefix}: tip for "${tip.player}" references unknown away team "${tip.away}"`,
            );
          }
          if (tip.home === tip.away) {
            errors.push(
              `${rPrefix}: tip for "${tip.player}" has identical home and away team "${tip.home}"`,
            );
          }
          if (tip.odds < 1.01) {
            errors.push(`${rPrefix}: tip for "${tip.player}" has odds ${tip.odds} < 1.01`);
          }

          const market = marketsById.get(tip.market);
          if (!market) {
            errors.push(
              `${rPrefix}: tip for "${tip.player}" references unknown market "${tip.market}"`,
            );
          } else {
            if (!market.allowedPeriods.includes(tip.period)) {
              errors.push(
                `${rPrefix}: tip for "${tip.player}" has period ${JSON.stringify(tip.period)} not allowed for market "${tip.market}"`,
              );
            }
            if (!market.selections.includes(tip.selection)) {
              errors.push(
                `${rPrefix}: tip for "${tip.player}" has selection ${JSON.stringify(tip.selection)} not allowed for market "${tip.market}"`,
              );
            }
          }

          const matchKey = `${tip.home} vs ${tip.away}`;
          const existingPlayers = matchesSeen.get(matchKey);
          if (existingPlayers) {
            existingPlayers.push(tip.player);
          } else {
            matchesSeen.set(matchKey, [tip.player]);
          }
        }
      }

      if (round.status === 'closed' || round.status === 'settled') {
        if (round.tips.length !== expectedPlayersPerRound) {
          errors.push(
            `${rPrefix}: ${round.status} round has ${round.tips.length} tips, expected ${expectedPlayersPerRound}`,
          );
        }
        if (countA !== season.rules.tipsPerMultiple) {
          errors.push(
            `${rPrefix}: ${round.status} round has ${countA} tips in multiple A, expected ${season.rules.tipsPerMultiple}`,
          );
        }
        if (countB !== season.rules.tipsPerMultiple) {
          errors.push(
            `${rPrefix}: ${round.status} round has ${countB} tips in multiple B, expected ${season.rules.tipsPerMultiple}`,
          );
        }
        for (const playerId of seasonPlayers) {
          if (!tipsByPlayer.has(playerId)) {
            errors.push(
              `${rPrefix}: ${round.status} round is missing tip for player "${playerId}"`,
            );
          }
        }
      }

      for (const [matchKey, matchPlayers] of matchesSeen) {
        if (matchPlayers.length > 1) {
          warnings.push(
            `${rPrefix}: duplicate match "${matchKey}" picked by ${matchPlayers.join(', ')}`,
          );
        }
      }

      // Late fines checks
      const lateFinePlayers = new Set<string>();
      for (const lateFine of round.lateFines) {
        if (!seasonPlayers.has(lateFine.player)) {
          errors.push(`${rPrefix}: lateFine player "${lateFine.player}" is not in season.players`);
        }
        if (lateFinePlayers.has(lateFine.player)) {
          errors.push(`${rPrefix}: duplicate lateFine for player "${lateFine.player}"`);
        }
        lateFinePlayers.add(lateFine.player);
      }
    }

    // 4. Payments invariants
    const seenPayments = new Set<string>();
    for (const payment of payments.payments) {
      const pPrefix = `${sPrefix}/payments (${payment.player}, R${payment.round}, ${payment.kind})`;

      if (!seasonPlayers.has(payment.player)) {
        errors.push(`${pPrefix}: player "${payment.player}" is not in season.players`);
        continue;
      }

      const round = roundsByNumber.get(payment.round);
      if (!round) {
        errors.push(`${pPrefix}: round ${payment.round} does not exist`);
        continue;
      }

      const key = `${payment.player}:${payment.round}:${payment.kind}`;
      if (seenPayments.has(key)) {
        errors.push(`${pPrefix}: duplicate payment record`);
      }
      seenPayments.add(key);

      if (payment.kind === 'fine') {
        const tip = round.tips.find((t) => t.player === payment.player);
        if (!tip || tip.status !== 'lost') {
          errors.push(
            `${pPrefix}: fine payment recorded but player does not have a lost tip in round ${payment.round} (status: ${tip ? tip.status : 'missing'})`,
          );
        }
      } else if (payment.kind === 'late_fine') {
        const hasLateFine = round.lateFines.some((lf) => lf.player === payment.player);
        if (!hasLateFine) {
          errors.push(
            `${pPrefix}: late_fine payment recorded but player has no lateFine in round ${payment.round}`,
          );
        }
      }
    }
  }

  return { errors, warnings };
}
