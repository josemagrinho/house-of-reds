import {
  isActiveTip,
  type Competition,
  type Dataset,
  type Market,
  type Player,
  type SeasonDataset,
  type Team,
  type Tip,
} from '../../schema';

export interface MasterIndex {
  playersById: Map<string, Player>;
  teamsById: Map<string, Team>;
  competitionsById: Map<string, Competition>;
  marketsById: Map<string, Market>;
}

export function indexMasterData(dataset: Dataset): MasterIndex {
  return {
    playersById: new Map(dataset.players.players.map((p) => [p.id, p])),
    teamsById: new Map(dataset.teams.teams.map((t) => [t.id, t])),
    competitionsById: new Map(dataset.competitions.competitions.map((c) => [c.id, c])),
    marketsById: new Map(dataset.markets.markets.map((m) => [m.id, m])),
  };
}

export function getSeasonDataset(dataset: Dataset, seasonId: string): SeasonDataset {
  const found = dataset.seasons.find((s) => s.season.id === seasonId);
  if (!found) {
    throw new Error(`Season "${seasonId}" not found in dataset`);
  }
  return found;
}

/** Re-joins market label, period, and selection into the display tip string (lossless round-trip). */
export function formatTipLabel(tip: Tip, marketsById: Map<string, Market>): string {
  if (!isActiveTip(tip)) {
    return 'No bet';
  }
  const marketLabel = marketsById.get(tip.market)?.label ?? tip.market;
  return [marketLabel, tip.period, tip.selection].filter(Boolean).join(' | ');
}
