import { describe, expect, it } from 'vitest';
import {
  ActiveTipSchema,
  MoneySchema,
  OddsSchema,
  SlugSchema,
  isActiveTip,
  validateDataset,
  type Dataset,
} from '../schema';
import { parseTipString } from '../scripts/import-xlsx';

function makeValidDataset(): Dataset {
  return {
    players: {
      players: [
        { id: 'alice', name: 'Alice', slug: 'alice', aliases: [] },
        { id: 'bob', name: 'Bob', slug: 'bob', aliases: [] },
      ],
    },
    teams: {
      teams: [
        { id: 'sporting-cp', name: 'Sporting CP', aliases: [] },
        { id: 'sl-benfica', name: 'SL Benfica', aliases: [] },
        { id: 'fc-porto', name: 'FC Porto', aliases: [] },
      ],
    },
    competitions: {
      competitions: [
        { id: 'primeira-liga', name: 'Primeira Liga', country: 'Portugal', aliases: [] },
      ],
    },
    markets: {
      markets: [
        {
          id: 'resultado',
          label: 'Resultado',
          aliases: [],
          allowedPeriods: ['TR'],
          selections: ['Casa', 'Fora'],
        },
      ],
    },
    seasons: [
      {
        season: {
          id: 's1',
          name: 'Season 1',
          currency: 'EUR',
          players: ['alice', 'bob'],
          rounds: [1],
          rules: {
            feePerTip: 2,
            stakePerMultiple: 14,
            tipsPerMultiple: 1,
            fine: { min: 5, oddsThreshold: 2, multiplier: 5 },
            lateFine: 5,
            pushOdds: 1,
          },
        },
        rounds: [
          {
            number: 1,
            status: 'settled',
            opensAt: null,
            closesAt: null,
            draw: { seed: null, A: ['alice'], B: ['bob'] },
            tips: [
              {
                player: 'alice',
                multiple: 'A',
                competition: 'primeira-liga',
                home: 'sporting-cp',
                away: 'sl-benfica',
                market: 'resultado',
                period: 'TR',
                selection: 'Casa',
                odds: 1.8,
                kickoffAt: null,
                note: null,
                status: 'won',
              },
              {
                player: 'bob',
                multiple: 'B',
                competition: 'primeira-liga',
                home: 'fc-porto',
                away: 'sporting-cp',
                market: 'resultado',
                period: 'TR',
                selection: 'Fora',
                odds: 2.2,
                kickoffAt: null,
                note: null,
                status: 'lost',
              },
            ],
            lateFines: [],
          },
        ],
        payments: {
          payments: [
            { player: 'alice', round: 1, kind: 'fee', paidAt: null },
            { player: 'bob', round: 1, kind: 'fee', paidAt: null },
            { player: 'bob', round: 1, kind: 'fine', paidAt: null },
          ],
        },
      },
    ],
  };
}

describe('Zod primitive schemas', () => {
  it('validates slugs, money, and odds', () => {
    expect(SlugSchema.safeParse('jose-magrinho').success).toBe(true);
    expect(SlugSchema.safeParse('José Magrinho').success).toBe(false);
    expect(SlugSchema.safeParse('').success).toBe(false);

    expect(MoneySchema.safeParse(5).success).toBe(true);
    expect(MoneySchema.safeParse(12.35).success).toBe(true);
    expect(MoneySchema.safeParse(12.345).success).toBe(false);
    expect(MoneySchema.safeParse(-1).success).toBe(false);

    expect(OddsSchema.safeParse(1.01).success).toBe(true);
    expect(OddsSchema.safeParse(1.0).success).toBe(false);
  });

  it('validates active tip shape', () => {
    const res = ActiveTipSchema.safeParse({
      player: 'alice',
      multiple: 'A',
      competition: 'primeira-liga',
      home: 'sporting-cp',
      away: 'sl-benfica',
      market: 'resultado',
      period: 'TR',
      selection: 'Casa',
      odds: 1.5,
      kickoffAt: null,
      note: '0-0',
      matchUrl: 'https://www.sofascore.com/football/match/sporting-benfica/12345',
      matchResult: '2-1',
      status: 'won',
    });
    expect(res.success).toBe(true);

    const badUrl = ActiveTipSchema.safeParse({
      player: 'alice',
      multiple: 'A',
      competition: 'primeira-liga',
      home: 'sporting-cp',
      away: 'sl-benfica',
      market: 'resultado',
      period: 'TR',
      selection: 'Casa',
      odds: 1.5,
      kickoffAt: null,
      note: null,
      matchUrl: 'not-a-url',
      status: 'won',
    });
    expect(badUrl.success).toBe(false);
  });
});

describe('parseTipString', () => {
  it('parses 1-, 2-, 3-, and 4-segment tip strings and normalizes aliases', () => {
    expect(parseTipString('Super Sub')).toMatchObject({
      marketId: 'super-sub',
      period: null,
      selection: null,
    });

    expect(parseTipString('Resultado Correto | 1a Parte')).toMatchObject({
      marketId: 'resultado-correto',
      period: '1a Parte',
      selection: null,
    });

    expect(parseTipString('Golos Equipas | Casa Acima 0.5')).toMatchObject({
      marketId: 'golos-equipa',
      marketLabel: 'Golos Equipa',
      period: null,
      selection: 'Casa Acima 0.5',
      normalizedMarketFrom: 'Golos Equipas',
    });

    expect(parseTipString('Resultado | TR | Casa')).toMatchObject({
      marketId: 'resultado',
      period: 'TR',
      selection: 'Casa',
    });

    expect(parseTipString('Sem Sofrer Golos | 2P | Sim | Casa')).toMatchObject({
      marketId: 'sem-sofrer-golos',
      period: '2a Parte',
      selection: 'Sim | Casa',
      normalizedPeriodFrom: '2P',
    });
  });
});

describe('validateDataset invariants', () => {
  it('accepts a valid minimal dataset with zero errors and warnings', () => {
    const res = validateDataset(makeValidDataset());
    expect(res.errors).toEqual([]);
    expect(res.warnings).toEqual([]);
  });

  it('rejects home === away', () => {
    const ds = makeValidDataset();
    const tip = ds.seasons[0]!.rounds[0]!.tips[0]!;
    if (isActiveTip(tip)) {
      tip.away = tip.home;
    }
    const res = validateDataset(ds);
    expect(res.errors.some((e) => e.includes('identical home and away'))).toBe(true);
  });

  it('rejects pending tips in a settled round', () => {
    const ds = makeValidDataset();
    ds.seasons[0]!.rounds[0]!.tips[0]!.status = 'pending';
    const res = validateDataset(ds);
    expect(res.errors.some((e) => e.includes('pending tip'))).toBe(true);
  });

  it('emits a warning (not an error) for duplicate match in the same round', () => {
    const ds = makeValidDataset();
    const tipB = ds.seasons[0]!.rounds[0]!.tips[1]!;
    if (isActiveTip(tipB)) {
      tipB.home = 'sporting-cp';
      tipB.away = 'sl-benfica';
    }
    const res = validateDataset(ds);
    expect(res.errors).toEqual([]);
    expect(res.warnings.length).toBe(1);
    expect(res.warnings[0]).toContain('duplicate match');
  });

  it('rejects fine payment on a won tip and late_fine payment without a lateFine record', () => {
    const ds = makeValidDataset();
    ds.seasons[0]!.payments.payments.push(
      { player: 'alice', round: 1, kind: 'fine', paidAt: null },
      { player: 'alice', round: 1, kind: 'late_fine', paidAt: null },
    );
    const res = validateDataset(ds);
    expect(res.errors.some((e) => e.includes('does not have a lost tip'))).toBe(true);
    expect(res.errors.some((e) => e.includes('no lateFine'))).toBe(true);
  });

  it('rejects alias collision across master teams', () => {
    const ds = makeValidDataset();
    ds.teams.teams[1]!.aliases = ['Sporting CP'];
    const res = validateDataset(ds);
    expect(res.errors.some((e) => e.includes('collides'))).toBe(true);
  });
});
