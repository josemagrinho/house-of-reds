import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import ExcelJS from 'exceljs';
import {
  CompetitionsFileSchema,
  MarketsFileSchema,
  PaymentsFileSchema,
  PlayersFileSchema,
  RoundSchema,
  SeasonSchema,
  TeamsFileSchema,
  validateDataset,
  type ActiveTipStatus,
  type Competition,
  type Dataset,
  type Market,
  type MultipleLetter,
  type Payment,
  type Player,
  type Round,
  type Season,
  type Team,
  type Tip,
} from '../schema';

export function slugify(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

interface CompetitionDef {
  name: string;
  country: string;
  aliases?: string[];
}

const COMPETITION_MAP: Record<string, CompetitionDef> = {
  'Premier League': { name: 'Premier League', country: 'England' },
  'La Liga': { name: 'La Liga', country: 'Spain' },
  'Serie A': { name: 'Serie A', country: 'Italy' },
  Bundesliga: { name: 'Bundesliga', country: 'Germany' },
  'Ligue 1': { name: 'Ligue 1', country: 'France' },
  'Primeira Liga': { name: 'Primeira Liga', country: 'Portugal' },
  Eredivisie: { name: 'Eredivisie', country: 'Netherlands' },
  'Jupiler Belgian Pro League': {
    name: 'Jupiler Pro League',
    country: 'Belgium',
    aliases: ['Jupiler Belgian Pro League'],
  },
  'UEFA Champions League': { name: 'UEFA Champions League', country: 'Europe' },
  'UEFA Europa League': { name: 'UEFA Europa League', country: 'Europe' },
  'UEFA Conference League': { name: 'UEFA Conference League', country: 'Europe' },
  'Liga Portugal 2': { name: 'Liga Portugal 2', country: 'Portugal' },
  'Superliga Roménia': { name: 'Superliga Roménia', country: 'Romania' },
  'Liga Arábia Saudita': { name: 'Liga Arábia Saudita', country: 'Saudi Arabia' },
  Championship: { name: 'Championship', country: 'England' },
  'Liga Argentina': { name: 'Liga Argentina', country: 'Argentina' },
  'Liga País de gales Cymru premier': {
    name: 'Cymru Premier',
    country: 'Wales',
    aliases: ['Liga País de gales Cymru premier'],
  },
  MLS: { name: 'MLS', country: 'United States' },
  'Liga israel': {
    name: 'Liga Israel',
    country: 'Israel',
  },
  'Liga Japão': { name: 'Liga Japão', country: 'Japan' },
  'Liga Egito': { name: 'Liga Egito', country: 'Egypt' },
  'Liga Turquia': { name: 'Liga Turquia', country: 'Turkey' },
  'Liga Polónia': { name: 'Liga Polónia', country: 'Poland' },
  'La Liga 2': { name: 'La Liga 2', country: 'Spain' },
  'Liga Dinamarca': { name: 'Liga Dinamarca', country: 'Denmark' },
  'Liga Irlanda do Norte': { name: 'Liga Irlanda do Norte', country: 'Northern Ireland' },
  'Bundesliga 2': { name: 'Bundesliga 2', country: 'Germany' },
  'Liga Colombia': {
    name: 'Liga Colômbia',
    country: 'Colombia',
    aliases: ['Liga Colombia'],
  },
  'Serie B': { name: 'Serie B', country: 'Italy' },
  'Liga Croácia': { name: 'Liga Croácia', country: 'Croatia' },
};

/** Typos / variant spellings merged into a canonical team name (added as aliases). */
const TEAM_ALIAS_TO_CANONICAL: Record<string, string> = {
  'Bodo/Glint': 'Bodo/Glimt',
  'Atletico de Madrid': 'Atletico Madrid',
  Dunkerkue: 'Dunkerque',
  Nurembeg: 'Nuremberg',
};

/** Pure casing fixes on team names (same case-insensitive key, not stored as duplicate alias). */
const TEAM_CASING_FIXES: Record<string, string> = {
  'Santa clara': 'Santa Clara',
  'Hapoel beer Sheva': 'Hapoel Beer Sheva',
};

const MARKET_LABEL_ALIASES: Record<string, string> = {
  'Golos Equipas': 'Golos Equipa',
};

const PERIOD_ALIASES: Record<string, string> = {
  '2P': '2a Parte',
};

export interface ParsedTip {
  marketLabel: string;
  marketId: string;
  period: string | null;
  selection: string | null;
  normalizedMarketFrom?: string;
  normalizedPeriodFrom?: string;
}

export function parseTipString(raw: string): ParsedTip {
  const segments = raw
    .split('|')
    .map((s) => s.trim())
    .filter((s) => s.length > 0);

  const [seg0, seg1, seg2, ...rest] = segments;
  if (!seg0) {
    throw new Error(`Empty tip string "${raw}"`);
  }

  let rawMarket: string;
  let rawPeriod: string | null;
  let selection: string | null;

  if (segments.length === 1) {
    rawMarket = seg0;
    rawPeriod = null;
    selection = null;
  } else if (segments.length === 2 && seg1 !== undefined) {
    rawMarket = seg0;
    // Special case: "Resultado Correto | 1a Parte" has period="1a Parte", selection=null (score is in col M note)
    if (rawMarket === 'Resultado Correto' && seg1 === '1a Parte') {
      rawPeriod = seg1;
      selection = null;
    } else {
      rawPeriod = null;
      selection = seg1;
    }
  } else if (segments.length === 3 && seg1 !== undefined && seg2 !== undefined) {
    rawMarket = seg0;
    rawPeriod = seg1;
    selection = seg2;
  } else if (segments.length === 4 && seg1 !== undefined && seg2 !== undefined) {
    rawMarket = seg0;
    rawPeriod = seg1;
    selection = [seg2, ...rest].join(' | ');
  } else {
    throw new Error(`Unexpected tip segment count (${segments.length}) for "${raw}"`);
  }

  const normalizedMarketFrom = MARKET_LABEL_ALIASES[rawMarket] ? rawMarket : undefined;
  const marketLabel = MARKET_LABEL_ALIASES[rawMarket] ?? rawMarket;

  const normalizedPeriodFrom = rawPeriod && PERIOD_ALIASES[rawPeriod] ? rawPeriod : undefined;
  const period = rawPeriod ? (PERIOD_ALIASES[rawPeriod] ?? rawPeriod) : null;

  // Lossless round-trip check against normalized form
  const expectedNormalized = [marketLabel, period, selection].filter(Boolean).join(' | ');
  const normalizedInput = segments
    .map((seg, idx) => {
      if (idx === 0 && MARKET_LABEL_ALIASES[seg]) return MARKET_LABEL_ALIASES[seg];
      if (idx === 1 && segments.length >= 3 && PERIOD_ALIASES[seg]) return PERIOD_ALIASES[seg];
      return seg;
    })
    .join(' | ');

  if (expectedNormalized !== normalizedInput) {
    throw new Error(
      `Tip round-trip mismatch for "${raw}": got "${expectedNormalized}", expected "${normalizedInput}"`,
    );
  }

  return {
    marketLabel,
    marketId: slugify(marketLabel),
    period,
    selection,
    normalizedMarketFrom,
    normalizedPeriodFrom,
  };
}

function primitiveToString(val: unknown): string {
  if (typeof val === 'string') return val;
  if (typeof val === 'number' || typeof val === 'boolean') return String(val);
  return '';
}

function getCellText(cell: ExcelJS.Cell): string {
  const val = cell.value;
  if (val === null || val === undefined) return '';
  if (typeof val === 'object' && 'result' in val) {
    return primitiveToString(val.result).trim();
  }
  return cell.text.trim();
}

function getCellNumber(cell: ExcelJS.Cell): number | null {
  const val = cell.value;
  if (val === null || val === undefined || val === '') return null;
  if (typeof val === 'number') return val;
  if (typeof val === 'object' && 'result' in val && typeof val.result === 'number') {
    return val.result;
  }
  const str = primitiveToString(val).trim();
  if (!str) return null;
  const parsed = Number(str);
  return Number.isFinite(parsed) ? parsed : null;
}

function getCellBoolean(cell: ExcelJS.Cell): boolean {
  const val = cell.value;
  if (typeof val === 'boolean') return val;
  if (typeof val === 'string') return val.trim().toLowerCase() === 'true';
  return false;
}

function writeJson(filePath: string, data: unknown): void {
  writeFileSync(filePath, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
}

export interface ImportReport {
  playersCount: number;
  teamsCount: number;
  competitionsCount: number;
  marketsCount: number;
  roundsCount: number;
  tipsCount: number;
  paymentsCount: number;
  lateFinesCount: number;
  teamDuplicatesRemoved: string[];
  teamAliasesMerged: Array<{ from: string; to: string }>;
  teamCasingFixed: Array<{ from: string; to: string }>;
  competitionCleanups: Array<{ from: string; to: string; country: string }>;
  marketNormalizations: Array<{ raw: string; normalized: string }>;
  inferredNoBetMultiples: Array<{
    round: number;
    player: string;
    inferredMultiple: MultipleLetter;
  }>;
  notesImported: Array<{ round: number; player: string; note: string; trimmed: boolean }>;
  notesSkipped: Array<{ round: number; player: string; raw: string; reason: string }>;
  spuriousFinePaidIgnored: number;
  multipleOverridesApplied: Array<{
    round: number;
    multiple: MultipleLetter;
    totalOdds: number;
    reason: string;
  }>;
  validationWarnings: string[];
}

export async function importSeason4Workbook(
  workbookPath: string,
  outDataDir: string,
): Promise<ImportReport> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(workbookPath);

  const settingsSheet = wb.getWorksheet('Settings');
  const tipsSheet = wb.getWorksheet('Tips');
  const lateFinesSheet = wb.getWorksheet('Late fines');

  if (!settingsSheet || !tipsSheet || !lateFinesSheet) {
    throw new Error('Workbook is missing one of required sheets: Settings, Tips, Late fines');
  }

  const report: ImportReport = {
    playersCount: 0,
    teamsCount: 0,
    competitionsCount: 0,
    marketsCount: 0,
    roundsCount: 0,
    tipsCount: 0,
    paymentsCount: 0,
    lateFinesCount: 0,
    teamDuplicatesRemoved: [],
    teamAliasesMerged: [],
    teamCasingFixed: [],
    competitionCleanups: [],
    marketNormalizations: [],
    inferredNoBetMultiples: [],
    notesImported: [],
    notesSkipped: [],
    spuriousFinePaidIgnored: 0,
    multipleOverridesApplied: [],
    validationWarnings: [],
  };

  // 1. Players (Settings!A2:A15)
  const players: Player[] = [];
  const playerIdByName = new Map<string, string>();
  for (let r = 2; r <= settingsSheet.rowCount; r++) {
    const name = getCellText(settingsSheet.getCell(`A${r}`));
    if (!name) continue;
    const id = slugify(name);
    if (playerIdByName.has(name.toLowerCase())) continue;
    players.push({ id, name, slug: id, aliases: [] });
    playerIdByName.set(name.toLowerCase(), id);
  }

  // 2. Competitions (Settings!C2:C31)
  const competitions: Competition[] = [];
  const competitionIdByRaw = new Map<string, string>();
  for (let r = 2; r <= settingsSheet.rowCount; r++) {
    const raw = getCellText(settingsSheet.getCell(`C${r}`));
    if (!raw) continue;
    const def = COMPETITION_MAP[raw];
    if (!def) {
      throw new Error(`Unmapped competition in Settings!C${r}: "${raw}"`);
    }
    const id = slugify(def.name);
    if (!competitions.some((c) => c.id === id)) {
      competitions.push({
        id,
        name: def.name,
        country: def.country,
        aliases: def.aliases ?? [],
      });
    }
    competitionIdByRaw.set(raw.toLowerCase(), id);
    competitionIdByRaw.set(def.name.toLowerCase(), id);
    if (raw !== def.name) {
      report.competitionCleanups.push({ from: raw, to: def.name, country: def.country });
    }
  }

  // 3. Teams (Settings!D2:D206)
  const teamsById = new Map<string, Team>();
  const teamIdByRaw = new Map<string, string>();
  const seenRawTeams = new Set<string>();

  for (let r = 2; r <= settingsSheet.rowCount; r++) {
    const raw = getCellText(settingsSheet.getCell(`D${r}`));
    if (!raw) continue;

    if (seenRawTeams.has(raw)) {
      report.teamDuplicatesRemoved.push(`${raw} (Settings!D${r})`);
      continue;
    }
    seenRawTeams.add(raw);

    let canonicalName = raw;
    let aliasToAdd: string | null = null;

    if (TEAM_ALIAS_TO_CANONICAL[raw]) {
      canonicalName = TEAM_ALIAS_TO_CANONICAL[raw];
      aliasToAdd = raw;
      report.teamAliasesMerged.push({ from: raw, to: canonicalName });
    } else if (TEAM_CASING_FIXES[raw]) {
      canonicalName = TEAM_CASING_FIXES[raw];
      report.teamCasingFixed.push({ from: raw, to: canonicalName });
    }

    const id = slugify(canonicalName);
    const existing = teamsById.get(id);
    if (existing) {
      if (aliasToAdd && !existing.aliases.includes(aliasToAdd)) {
        existing.aliases.push(aliasToAdd);
      }
    } else {
      teamsById.set(id, {
        id,
        name: canonicalName,
        aliases: aliasToAdd ? [aliasToAdd] : [],
      });
    }

    teamIdByRaw.set(raw.toLowerCase(), id);
    teamIdByRaw.set(canonicalName.toLowerCase(), id);
  }
  const teams = [...teamsById.values()].sort((a, b) => a.name.localeCompare(b.name, 'pt'));

  // 4. Markets (derived from Settings!E + Tips!G)
  const marketsById = new Map<
    string,
    {
      id: string;
      label: string;
      aliases: Set<string>;
      allowedPeriods: Set<string | null>;
      selections: Set<string | null>;
    }
  >();

  function registerParsedTip(raw: string): ParsedTip {
    const parsed = parseTipString(raw);
    let entry = marketsById.get(parsed.marketId);
    if (!entry) {
      entry = {
        id: parsed.marketId,
        label: parsed.marketLabel,
        aliases: new Set<string>(),
        allowedPeriods: new Set<string | null>(),
        selections: new Set<string | null>(),
      };
      marketsById.set(parsed.marketId, entry);
    }
    if (parsed.normalizedMarketFrom) {
      entry.aliases.add(parsed.normalizedMarketFrom);
    }
    entry.allowedPeriods.add(parsed.period);
    entry.selections.add(parsed.selection);

    if (parsed.normalizedMarketFrom || parsed.normalizedPeriodFrom) {
      const normalized = [parsed.marketLabel, parsed.period, parsed.selection]
        .filter(Boolean)
        .join(' | ');
      if (!report.marketNormalizations.some((n) => n.raw === raw)) {
        report.marketNormalizations.push({ raw, normalized });
      }
    }
    return parsed;
  }

  for (let r = 2; r <= settingsSheet.rowCount; r++) {
    const raw = getCellText(settingsSheet.getCell(`E${r}`));
    if (!raw) continue;
    registerParsedTip(raw);
  }

  // 5. Late fines (Late fines!A2:D100)
  const lateFinesByRound = new Map<number, Array<{ player: string; paid: boolean }>>();
  for (let r = 2; r <= lateFinesSheet.rowCount; r++) {
    const personRaw = getCellText(lateFinesSheet.getCell(`A${r}`));
    const roundNum = getCellNumber(lateFinesSheet.getCell(`B${r}`));
    if (!personRaw || roundNum === null) continue;

    const playerId = playerIdByName.get(personRaw.toLowerCase());
    if (!playerId) {
      throw new Error(`Unknown player in Late fines!A${r}: "${personRaw}"`);
    }
    const paid = getCellBoolean(lateFinesSheet.getCell(`D${r}`));
    const list = lateFinesByRound.get(roundNum) ?? [];
    list.push({ player: playerId, paid });
    lateFinesByRound.set(roundNum, list);
  }

  // 6. Tips (Tips!A2:M...)
  interface RawTipRow {
    excelRow: number;
    round: number;
    multiple: MultipleLetter | null;
    player: string;
    competitionRaw: string;
    homeRaw: string;
    awayRaw: string;
    tipRaw: string;
    odds: number | null;
    statusRaw: string;
    feePaid: boolean;
    finePaid: boolean;
    noteRaw: string;
  }

  const rawRowsByRound = new Map<number, RawTipRow[]>();

  for (let r = 2; r <= tipsSheet.rowCount; r++) {
    const roundNum = getCellNumber(tipsSheet.getCell(`A${r}`));
    const personRaw = getCellText(tipsSheet.getCell(`C${r}`));
    if (roundNum === null && !personRaw) continue;
    if (roundNum === null || !personRaw) {
      throw new Error(`Incomplete row in Tips!${r}: round=${roundNum}, person="${personRaw}"`);
    }

    const playerId = playerIdByName.get(personRaw.toLowerCase());
    if (!playerId) {
      throw new Error(`Unknown player in Tips!C${r}: "${personRaw}"`);
    }

    const multipleRaw = getCellText(tipsSheet.getCell(`B${r}`)).toUpperCase();
    let multiple: MultipleLetter | null = null;
    if (multipleRaw === 'A' || multipleRaw === 'B') {
      multiple = multipleRaw;
    } else if (multipleRaw !== '') {
      throw new Error(`Invalid multiple in Tips!B${r}: "${multipleRaw}"`);
    }

    const noteCell = tipsSheet.getCell(`M${r}`);
    const noteRaw = primitiveToString(noteCell.value);

    const row: RawTipRow = {
      excelRow: r,
      round: roundNum,
      multiple,
      player: playerId,
      competitionRaw: getCellText(tipsSheet.getCell(`D${r}`)),
      homeRaw: getCellText(tipsSheet.getCell(`E${r}`)),
      awayRaw: getCellText(tipsSheet.getCell(`F${r}`)),
      tipRaw: getCellText(tipsSheet.getCell(`G${r}`)),
      odds: getCellNumber(tipsSheet.getCell(`H${r}`)),
      statusRaw: getCellText(tipsSheet.getCell(`I${r}`)),
      feePaid: getCellBoolean(tipsSheet.getCell(`J${r}`)),
      finePaid: getCellBoolean(tipsSheet.getCell(`L${r}`)),
      noteRaw,
    };

    const list = rawRowsByRound.get(roundNum) ?? [];
    list.push(row);
    rawRowsByRound.set(roundNum, list);
  }

  const sortedRoundNumbers = [...rawRowsByRound.keys()].sort((a, b) => a - b);
  const rounds: Round[] = [];
  const payments: Payment[] = [];

  for (const roundNum of sortedRoundNumbers) {
    const rows = rawRowsByRound.get(roundNum)!;

    // Infer missing multiple for no_bet rows from whichever multiple has < 7 tips
    let countA = rows.filter((r) => r.multiple === 'A').length;
    let countB = rows.filter((r) => r.multiple === 'B').length;

    for (const row of rows) {
      if (row.multiple === null) {
        if (row.statusRaw.toLowerCase() !== 'no bet') {
          throw new Error(
            `Tips!${row.excelRow}: blank multiple on non-no_bet row (${row.player}, status="${row.statusRaw}")`,
          );
        }
        if (countA < 7) {
          row.multiple = 'A';
          countA += 1;
        } else if (countB < 7) {
          row.multiple = 'B';
          countB += 1;
        } else {
          throw new Error(`Tips!${row.excelRow}: cannot infer multiple for ${row.player}`);
        }
        report.inferredNoBetMultiples.push({
          round: roundNum,
          player: row.player,
          inferredMultiple: row.multiple,
        });
      }
    }

    const drawA: string[] = [];
    const drawB: string[] = [];
    const tips: Tip[] = [];

    for (const row of rows) {
      const multiple = row.multiple!;
      if (multiple === 'A') drawA.push(row.player);
      else drawB.push(row.player);

      const statusLower = row.statusRaw.toLowerCase();
      const trimmedNote = row.noteRaw.trim();

      if (statusLower === 'no bet') {
        if (trimmedNote.length > 0) {
          report.notesSkipped.push({
            round: roundNum,
            player: row.player,
            raw: trimmedNote,
            reason: 'late-fine reminder on no_bet row (already tracked in lateFines)',
          });
        }
        tips.push({
          player: row.player,
          multiple,
          status: 'no_bet',
        });

        if (row.feePaid) {
          payments.push({
            player: row.player,
            round: roundNum,
            kind: 'fee',
            paidAt: null,
          });
        }
        if (row.finePaid) {
          report.spuriousFinePaidIgnored += 1;
        }
        continue;
      }

      let status: ActiveTipStatus;
      if (statusLower === 'won') status = 'won';
      else if (statusLower === 'lost') status = 'lost';
      else if (statusLower === 'push') status = 'push';
      else {
        throw new Error(`Unknown tip status in Tips!I${row.excelRow}: "${row.statusRaw}"`);
      }

      const competitionId = competitionIdByRaw.get(row.competitionRaw.toLowerCase());
      if (!competitionId) {
        throw new Error(`Unmapped competition in Tips!D${row.excelRow}: "${row.competitionRaw}"`);
      }

      const homeId = teamIdByRaw.get(row.homeRaw.toLowerCase());
      if (!homeId) {
        throw new Error(`Unmapped home team in Tips!E${row.excelRow}: "${row.homeRaw}"`);
      }

      const awayId = teamIdByRaw.get(row.awayRaw.toLowerCase());
      if (!awayId) {
        throw new Error(`Unmapped away team in Tips!F${row.excelRow}: "${row.awayRaw}"`);
      }

      if (row.odds === null) {
        throw new Error(`Missing odds in Tips!H${row.excelRow}`);
      }

      const parsedTip = registerParsedTip(row.tipRaw);

      let note: string | null = null;
      if (trimmedNote.length > 0) {
        note = trimmedNote;
        report.notesImported.push({
          round: roundNum,
          player: row.player,
          note,
          trimmed: row.noteRaw !== trimmedNote,
        });
      }

      tips.push({
        player: row.player,
        multiple,
        competition: competitionId,
        home: homeId,
        away: awayId,
        market: parsedTip.marketId,
        period: parsedTip.period,
        selection: parsedTip.selection,
        odds: row.odds,
        kickoffAt: null,
        note,
        status,
      });

      if (row.feePaid) {
        payments.push({
          player: row.player,
          round: roundNum,
          kind: 'fee',
          paidAt: null,
        });
      }
      if (row.finePaid) {
        if (status === 'lost') {
          payments.push({
            player: row.player,
            round: roundNum,
            kind: 'fine',
            paidAt: null,
          });
        } else {
          report.spuriousFinePaidIgnored += 1;
        }
      }
    }

    const roundLateFines = lateFinesByRound.get(roundNum) ?? [];
    for (const lf of roundLateFines) {
      if (lf.paid) {
        payments.push({
          player: lf.player,
          round: roundNum,
          kind: 'late_fine',
          paidAt: null,
          note: 'imported from Season 4 workbook',
        });
      }
    }

    const roundObj: Round = {
      number: roundNum,
      status: 'settled',
      opensAt: null,
      closesAt: null,
      draw: {
        seed: null,
        A: drawA,
        B: drawB,
      },
      tips,
      lateFines: roundLateFines.map((lf) => ({ player: lf.player })),
    };

    // Decision D-5: Multiple 1A bookmaker booster override (19.49 vs raw 17.26)
    if (roundNum === 1) {
      roundObj.multipleOverrides = {
        A: {
          totalOdds: 19.49,
          reason: 'bookmaker multiple booster',
        },
      };
      report.multipleOverridesApplied.push({
        round: 1,
        multiple: 'A',
        totalOdds: 19.49,
        reason: 'bookmaker multiple booster',
      });
    }

    rounds.push(RoundSchema.parse(roundObj));
  }

  const markets: Market[] = [...marketsById.values()]
    .map((m) => ({
      id: m.id,
      label: m.label,
      aliases: [...m.aliases].sort(),
      allowedPeriods: [...m.allowedPeriods].sort((a, b) => (a ?? '').localeCompare(b ?? '', 'pt')),
      selections: [...m.selections].sort((a, b) => (a ?? '').localeCompare(b ?? '', 'pt')),
    }))
    .sort((a, b) => a.label.localeCompare(b.label, 'pt'));

  const season: Season = SeasonSchema.parse({
    id: 's4',
    name: 'Season 4',
    currency: 'EUR',
    players: players.map((p) => p.id),
    rounds: sortedRoundNumbers,
    rules: {
      feePerTip: 2,
      stakePerMultiple: 14,
      tipsPerMultiple: 7,
      fine: {
        min: 5,
        oddsThreshold: 2,
        multiplier: 5,
      },
      lateFine: 5,
      pushOdds: 1,
    },
  });

  // Validate everything with Zod + invariants before writing to disk
  const playersFile = PlayersFileSchema.parse({ players });
  const teamsFile = TeamsFileSchema.parse({ teams });
  const competitionsFile = CompetitionsFileSchema.parse({ competitions });
  const marketsFile = MarketsFileSchema.parse({ markets });
  const paymentsFile = PaymentsFileSchema.parse({ payments });

  const dataset: Dataset = {
    players: playersFile,
    teams: teamsFile,
    competitions: competitionsFile,
    markets: marketsFile,
    seasons: [{ season, rounds, payments: paymentsFile }],
  };

  const validation = validateDataset(dataset);
  if (validation.errors.length > 0) {
    throw new Error(
      `Imported dataset failed invariant checks (${validation.errors.length} error(s)):\n` +
        validation.errors.map((e) => `  - ${e}`).join('\n'),
    );
  }
  report.validationWarnings = validation.warnings;

  // Write files
  const masterDir = join(outDataDir, 'master');
  const s4Dir = join(outDataDir, 'seasons', 's4');
  const roundsDir = join(s4Dir, 'rounds');
  mkdirSync(masterDir, { recursive: true });
  mkdirSync(roundsDir, { recursive: true });

  writeJson(join(masterDir, 'players.json'), playersFile);
  writeJson(join(masterDir, 'teams.json'), teamsFile);
  writeJson(join(masterDir, 'competitions.json'), competitionsFile);
  writeJson(join(masterDir, 'markets.json'), marketsFile);
  writeJson(join(s4Dir, 'season.json'), season);
  writeJson(join(s4Dir, 'payments.json'), paymentsFile);

  for (const round of rounds) {
    const filename = `${String(round.number).padStart(2, '0')}.json`;
    writeJson(join(roundsDir, filename), round);
  }

  report.playersCount = players.length;
  report.teamsCount = teams.length;
  report.competitionsCount = competitions.length;
  report.marketsCount = markets.length;
  report.roundsCount = rounds.length;
  report.tipsCount = rounds.reduce((acc, r) => acc + r.tips.length, 0);
  report.paymentsCount = payments.length;
  report.lateFinesCount = rounds.reduce((acc, r) => acc + r.lateFines.length, 0);

  return report;
}

function printReport(report: ImportReport): void {
  console.log('=== Season 4 Import Report ===');
  console.log(
    `Totals: ${report.playersCount} players, ${report.teamsCount} teams, ${report.competitionsCount} competitions, ${report.marketsCount} markets, ${report.roundsCount} rounds, ${report.tipsCount} tips, ${report.lateFinesCount} late fines, ${report.paymentsCount} payments`,
  );
  console.log('');

  console.log(`Team duplicates removed (${report.teamDuplicatesRemoved.length}):`);
  for (const d of report.teamDuplicatesRemoved) console.log(`  - ${d}`);

  console.log(`Team aliases merged (${report.teamAliasesMerged.length}):`);
  for (const m of report.teamAliasesMerged) console.log(`  - "${m.from}" -> "${m.to}"`);

  console.log(`Team casing fixes (${report.teamCasingFixed.length}):`);
  for (const c of report.teamCasingFixed) console.log(`  - "${c.from}" -> "${c.to}"`);

  console.log(`Competition cleanups (${report.competitionCleanups.length}):`);
  for (const c of report.competitionCleanups) {
    console.log(`  - "${c.from}" -> "${c.to}" (${c.country})`);
  }

  console.log(`Market / period normalizations (${report.marketNormalizations.length}):`);
  for (const m of report.marketNormalizations) {
    console.log(`  - "${m.raw}" -> "${m.normalized}"`);
  }

  console.log(`Inferred no_bet multiples (${report.inferredNoBetMultiples.length}):`);
  for (const inf of report.inferredNoBetMultiples) {
    console.log(`  - R${inf.round} ${inf.player} -> Multiple ${inf.inferredMultiple}`);
  }

  console.log(`Column M notes imported (${report.notesImported.length}):`);
  for (const n of report.notesImported) {
    console.log(`  - R${n.round} ${n.player}: "${n.note}"${n.trimmed ? ' (trimmed)' : ''}`);
  }

  console.log(`Column M notes skipped (${report.notesSkipped.length}):`);
  for (const n of report.notesSkipped) {
    console.log(`  - R${n.round} ${n.player}: "${n.raw}" (${n.reason})`);
  }

  console.log(`Multiple overrides applied (${report.multipleOverridesApplied.length}):`);
  for (const o of report.multipleOverridesApplied) {
    console.log(`  - R${o.round} Multiple ${o.multiple}: ${o.totalOdds} (${o.reason})`);
  }

  console.log(
    `Spurious Fine Paid = TRUE on non-lost rows ignored: ${report.spuriousFinePaidIgnored}`,
  );

  if (report.validationWarnings.length > 0) {
    console.log(`Validation warnings (${report.validationWarnings.length}):`);
    for (const w of report.validationWarnings) console.log(`  - ${w}`);
  }
}

async function main(): Promise<void> {
  const workbookPath = resolve(process.argv[2] ?? 'House_of_Reds___Season_4.xlsx');
  const outDataDir = resolve(process.argv[3] ?? 'data');
  const report = await importSeason4Workbook(workbookPath, outDataDir);
  printReport(report);
}

const isDirectRun =
  process.argv[1] !== undefined && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;

if (isDirectRun) {
  main().catch((err: unknown) => {
    console.error('Import failed:', err);
    process.exit(1);
  });
}
