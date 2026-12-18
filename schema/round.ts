import { z } from 'zod';
import {
  ActiveTipStatusSchema,
  IsoDateOrDateTimeSchema,
  MultipleLetterSchema,
  OddsSchema,
  RoundStatusSchema,
  SlugSchema,
} from './common';

export const DrawSchema = z.object({
  seed: z.string().min(1).nullable(),
  A: z.array(SlugSchema),
  B: z.array(SlugSchema),
});
export type Draw = z.infer<typeof DrawSchema>;

export const ActiveTipSchema = z.object({
  player: SlugSchema,
  multiple: MultipleLetterSchema,
  competition: SlugSchema,
  home: SlugSchema,
  away: SlugSchema,
  market: SlugSchema,
  period: z.string().min(1).nullable(),
  selection: z.string().min(1).nullable(),
  odds: OddsSchema,
  kickoffAt: IsoDateOrDateTimeSchema.nullable(),
  note: z.string().min(1).nullable(),
  matchUrl: z.string().url('Must be a valid URL').nullable().optional(),
  matchResult: z.string().min(1).nullable().optional(),
  status: ActiveTipStatusSchema,
});
export type ActiveTip = z.infer<typeof ActiveTipSchema>;

export const NoBetTipSchema = z.object({
  player: SlugSchema,
  multiple: MultipleLetterSchema,
  status: z.literal('no_bet'),
  note: z.string().min(1).nullable().optional(),
});
export type NoBetTip = z.infer<typeof NoBetTipSchema>;

export const TipSchema = z.union([NoBetTipSchema, ActiveTipSchema]);
export type Tip = z.infer<typeof TipSchema>;

export const LateFineSchema = z.object({
  player: SlugSchema,
});
export type LateFine = z.infer<typeof LateFineSchema>;

export const MultipleOverrideSchema = z.object({
  totalOdds: OddsSchema,
  reason: z.string().min(1),
});
export type MultipleOverride = z.infer<typeof MultipleOverrideSchema>;

export const MultipleOverridesSchema = z.object({
  A: MultipleOverrideSchema.optional(),
  B: MultipleOverrideSchema.optional(),
});
export type MultipleOverrides = z.infer<typeof MultipleOverridesSchema>;

export const RoundSchema = z.object({
  number: z.number().int().positive(),
  status: RoundStatusSchema,
  opensAt: IsoDateOrDateTimeSchema.nullable(),
  closesAt: IsoDateOrDateTimeSchema.nullable(),
  draw: DrawSchema,
  tips: z.array(TipSchema),
  lateFines: z.array(LateFineSchema).default([]),
  multipleOverrides: MultipleOverridesSchema.optional(),
});
export type Round = z.infer<typeof RoundSchema>;
