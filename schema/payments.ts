import { z } from 'zod';
import { IsoDateOrDateTimeSchema, SlugSchema } from './common';

export const PaymentKindSchema = z.enum(['fee', 'fine', 'late_fine']);
export type PaymentKind = z.infer<typeof PaymentKindSchema>;

export const PaymentSchema = z.object({
  player: SlugSchema,
  round: z.number().int().positive(),
  kind: PaymentKindSchema,
  paidAt: IsoDateOrDateTimeSchema.nullable(),
  note: z.string().min(1).optional(),
});
export type Payment = z.infer<typeof PaymentSchema>;

export const PaymentsFileSchema = z.object({
  payments: z.array(PaymentSchema),
});
export type PaymentsFile = z.infer<typeof PaymentsFileSchema>;
