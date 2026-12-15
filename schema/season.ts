import { z } from 'zod';
import { MoneySchema, SlugSchema } from './common';

export const FineRuleSchema = z.object({
  min: MoneySchema,
  oddsThreshold: z.number().finite().positive(),
  multiplier: z.number().finite().positive(),
});

export const SeasonRulesSchema = z.object({
  feePerTip: MoneySchema,
  stakePerMultiple: MoneySchema,
  tipsPerMultiple: z.number().int().positive(),
  fine: FineRuleSchema,
  lateFine: MoneySchema,
  pushOdds: z.number().finite().positive(),
});
export type SeasonRules = z.infer<typeof SeasonRulesSchema>;

export const SeasonSchema = z.object({
  id: SlugSchema,
  name: z.string().min(1),
  currency: z.string().length(3),
  players: z.array(SlugSchema).min(2),
  rounds: z.array(z.number().int().positive()),
  rules: SeasonRulesSchema,
});
export type Season = z.infer<typeof SeasonSchema>;
