// Rules: emce.achievement-list, emce.achievements-campaign-only, dcce.achievement-list, dcce.achievements-campaign-only (data/rules/entries.json). The achievements the two campaign
// booklets print (docs/plans/achievements-and-feats.md, The printed achievement lists): one entry for each, with the printed name and text, in the printed order. `pnpm data build` cuts
// them from the booklets (data/rules/achievements.json, scripts/data/rules/achievements.ts); nothing here rewords one. Pure.
import { z } from "zod";

import raw from "../../../data/rules/achievements.json";

const achievementSchema = z.strictObject({
  id: z.string().min(1),
  list: z.string().min(1),
  part: z.enum(["list", "campaign"]),
  order: z.number().int().positive(),
  name: z.string().min(1),
  text: z.string().min(1),
});

/** One printed achievement. `list` is the booklet's rules document, `part` is the booklet's list or its Campaign-only Achievements, `order` the place in the booklet's printed order. */
export type Achievement = z.infer<typeof achievementSchema>;

/** Every printed achievement, booklet by booklet, in the printed order. */
export const ACHIEVEMENTS: readonly Achievement[] = z.array(achievementSchema).parse(raw);

/** A booklet's list: its id (the booklet's rules document), the campaign it belongs to, its name and the seal the screen draws (a picture of assets/images/feats). */
export type PrintedList = { id: string; campaignId: string; name: string; seal: string };

export const PRINTED_LISTS: readonly PrintedList[] = [
  { id: "emce", campaignId: "ered-mithrin", name: "Ered Mithrin", seal: "seal-ered-mithrin" },
  { id: "dcce", campaignId: "dream-chaser", name: "Dream-chaser", seal: "seal-dream-chaser" },
];

export const ACHIEVEMENT_BY_ID: ReadonlyMap<string, Achievement> = new Map(ACHIEVEMENTS.map((one) => [one.id, one]));

/** The achievements of one booklet, in the printed order. */
export const achievementsOf = (list: string): readonly Achievement[] => ACHIEVEMENTS.filter((one) => one.list === list);
