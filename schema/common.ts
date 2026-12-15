import { z } from 'zod';

/** Lowercase ASCII slug identifier (e.g. `jose-magrinho`, `sporting-cp`, `s4`). */
export const SlugSchema = z
  .string()
  .min(1)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Must be a lowercase kebab-case slug');

/** Non-negative euro amount with at most 2 decimal places. */
export const MoneySchema = z
  .number()
  .finite()
  .nonnegative()
  .refine((n) => Math.abs(Math.round(n * 100) - n * 100) < 1e-6, 'At most 2 decimal places');

/** Decimal odds for an active tip (must be >= 1.01). */
export const OddsSchema = z.number().finite().min(1.01, 'Odds must be at least 1.01');

/** ISO 8601 date (`YYYY-MM-DD`) or datetime string. */
export const IsoDateOrDateTimeSchema = z
  .string()
  .refine(
    (value) =>
      /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2}))?$/.test(
        value,
      ) && !Number.isNaN(Date.parse(value)),
    'Must be a valid ISO 8601 date or datetime string',
  );

export const MultipleLetterSchema = z.enum(['A', 'B']);
export type MultipleLetter = z.infer<typeof MultipleLetterSchema>;

export const ActiveTipStatusSchema = z.enum(['pending', 'won', 'lost', 'push']);
export type ActiveTipStatus = z.infer<typeof ActiveTipStatusSchema>;

export const TipStatusSchema = z.enum(['pending', 'won', 'lost', 'push', 'no_bet']);
export type TipStatus = z.infer<typeof TipStatusSchema>;

export const RoundStatusSchema = z.enum(['draft', 'open', 'closed', 'settled']);
export type RoundStatus = z.infer<typeof RoundStatusSchema>;
