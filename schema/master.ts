import { z } from 'zod';
import { SlugSchema } from './common';

export const PlayerSchema = z.object({
  id: SlugSchema,
  name: z.string().min(1),
  slug: SlugSchema,
  aliases: z.array(z.string().min(1)).default([]),
});
export type Player = z.infer<typeof PlayerSchema>;

export const PlayersFileSchema = z.object({
  players: z.array(PlayerSchema).min(1),
});
export type PlayersFile = z.infer<typeof PlayersFileSchema>;

export const TeamSchema = z.object({
  id: SlugSchema,
  name: z.string().min(1),
  aliases: z.array(z.string().min(1)).default([]),
});
export type Team = z.infer<typeof TeamSchema>;

export const TeamsFileSchema = z.object({
  teams: z.array(TeamSchema).min(1),
});
export type TeamsFile = z.infer<typeof TeamsFileSchema>;

export const CompetitionSchema = z.object({
  id: SlugSchema,
  name: z.string().min(1),
  country: z.string().min(1),
  aliases: z.array(z.string().min(1)).default([]),
});
export type Competition = z.infer<typeof CompetitionSchema>;

export const CompetitionsFileSchema = z.object({
  competitions: z.array(CompetitionSchema).min(1),
});
export type CompetitionsFile = z.infer<typeof CompetitionsFileSchema>;

export const MarketSchema = z.object({
  id: SlugSchema,
  label: z.string().min(1),
  aliases: z.array(z.string().min(1)).default([]),
  allowedPeriods: z.array(z.string().min(1).nullable()),
  selections: z.array(z.string().min(1).nullable()),
});
export type Market = z.infer<typeof MarketSchema>;

export const MarketsFileSchema = z.object({
  markets: z.array(MarketSchema).min(1),
});
export type MarketsFile = z.infer<typeof MarketsFileSchema>;
