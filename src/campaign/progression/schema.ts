import { z } from "zod";

import { originSchema } from "../../catalog/origin.ts";

// data/progression.json: the paths a progression follows (docs/brief.md, Progression), written by `pnpm data build`.
// A path is the steps of the game in the order a player met them. A step is one product: its quests in printed order and the packs of player
// cards that came with it.
export const progressionStepSchema = z.strictObject({
  // Stable inside its path ("core-set", "the-hunt-for-gollum").
  id: z.string().regex(/^[a-z0-9-]+$/),
  // The product's name as the player knows it ("Khazad-dûm", "The Hobbit: Over Hill and Under Hill").
  name: z.string().min(1),
  // The Hall of Beorn product the quests come from (the data build's product table), or "Core Set" for the 2011 Core Set. For a release of Nightmare decks, which is no such product, its own name.
  product: z.string().min(1),
  // When the product came out (YYYY-MM-DD): RingsDB's `available` of its pack, or an override with its reason (data/overrides.json, progressionDates). For a release of Nightmare decks, the date of
  // Fantasy Flight's announcement that they were on sale.
  released: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  // The id of the campaign or cycle the product belongs to (data/campaigns/index.json): the group a list files the step under.
  campaign: z.string().min(1),
  // The product's quests, in printed order. At least one: a product with no built scenario is no step.
  scenarios: z.array(z.string().min(1)).min(1),
  // The catalog packs whose player cards the step adds to the pool, in the order of the product. Empty for a step that adds none.
  packs: z.array(z.string().min(1)),
  // The player can skip the step and come back to it: a print-on-demand scenario, The Dark of Mirkwood, or a release of Nightmare decks.
  optional: z.boolean(),
  // A Saga Expansion (The Hobbit and the original Lord of the Rings boxes): a progression can leave out both the step and its packs.
  saga: z.boolean(),
  // A release of Nightmare decks (FFG's print-on-demand packs): its quests are the ones the decks are played with, and it is optional. Absent on every other step.
  nightmare: z.literal(true).optional(),
  // Absent on an official step (src/catalog/origin.ts).
  origin: originSchema.optional(),
});
export type ProgressionStep = z.infer<typeof progressionStepSchema>;

// A pack no step holds, with why.
export const progressionUnplacedSchema = z.strictObject({ pack: z.string().min(1), reason: z.string().min(1) });

export const progressionPathSchema = z.strictObject({
  id: z.string().regex(/^[a-z0-9-]+$/),
  name: z.string().min(1),
  // The official steps first, then the fan-made ones; each group in date order.
  steps: z.array(progressionStepSchema).min(1),
  unplaced: z.array(progressionUnplacedSchema),
});
export type ProgressionPath = z.infer<typeof progressionPathSchema>;

// A path as data/progression.json keeps it: beside its steps, the release steps of the Nightmare decks, in date order. A progression takes them only by a choice at its start
// (src/campaign/progression/paths.ts, pathFor), so they are no part of `steps`.
export const progressionSourceSchema = progressionPathSchema.extend({ nightmare: z.array(progressionStepSchema) });
export type ProgressionSource = z.infer<typeof progressionSourceSchema>;

export const progressionSchema = z.array(progressionSourceSchema).min(1);
