// Rules: rr.campaign-pool, ltp.campaign-pool (data/rules/entries.json); the Resolutions of Escape from Dol Guldur, The Caves of
// Nibin-Dûm: "during your next campaign". A campaign's last Resolutions write `carryOver` cards on its log (log.ts). A new save may
// take them in: they go on its log as `carryIn`, and its first Campaign Setup Checklist (step 1) moves them into the pool.
import type { PoolCard } from "./log.ts";
import type { Save } from "./save.ts";

export type CarryOffer = { saveId: string; campaignId: string; seatCount: 1 | 2; score: number; cards: readonly PoolCard[] };

/**
 * The carry-over a new save may take in: each finished save of any campaign whose log holds cards for the next campaign and that no
 * other save has taken (`log.carriedFrom`), most recent first as `saves` lists them. `scenarios` is a campaign's scenario ids; a
 * campaign it does not know is never finished. A save that takes an offer holds it until it is deleted: the offer then returns.
 */
export function carryOffers(saves: readonly Pick<Save, "id" | "campaignId" | "seatCount" | "log">[], scenarios: (campaignId: string) => readonly string[] | null): CarryOffer[] {
  const taken = new Set(saves.flatMap((save) => (save.log.carriedFrom ? [save.log.carriedFrom] : [])));
  return saves.flatMap((save) => {
    const ids = scenarios(save.campaignId);
    const finished = ids != null && ids.length > 0 && ids.every((id) => save.log.completed.includes(id));
    return finished && save.log.carryOver.length > 0 && !taken.has(save.id) ? [{ saveId: save.id, campaignId: save.campaignId, seatCount: save.seatCount, score: save.log.score, cards: save.log.carryOver }] : [];
  });
}

/**
 * The cards a Resolution carried over to the next campaign that put themselves into play at the start of each scenario (Mendor, 01131:B:2 "put
 * Mendor into play at the start of each scenario during your next campaign"): the later parts of the same campaign start them in play as well,
 * as the designer ruled for The Oath and The Caves of Nibin-Dûm in Mirkwood Paths (ALeP ruling 3.372: "I would start with Mendor in play for The
 * Oath and Caves of Nibin-dum"). Each code once, and none the pool already holds.
 */
export function carriedIntoPlay(log: { carryOver: readonly PoolCard[]; campaignPool: readonly PoolCard[] }, putsItselfIntoPlay: (code: string) => boolean): string[] {
  const pooled = new Set(log.campaignPool.map((card) => card.code));
  return [...new Set(log.carryOver.map((card) => card.code))].filter((code) => !pooled.has(code) && putsItselfIntoPlay(code));
}
