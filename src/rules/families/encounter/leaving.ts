import { flagged, heldHero, type ScenarioState } from "../../core/state.ts";

/**
 * Whether the leaving play of an enemy or location, from the staging area, an engaged row or the active location, is announced as
 * `leftPlay` (core/zones.ts). `before` is the table it left, `after` the table without it.
 * - It held a hero or ally (Carried Away, 18074:B:2; the captives of Cirith Gurat): only a game that holds such a captive asks.
 * - It held `leavingAnnounced`: a Forced effect reads the enemies left in play ("If the players are on stage 3 and all remaining
 *   enemies have the printed Rat trait, discard Brown Water Rats from play", 900204:A:2).
 */
export function announcesLeaving(before: ScenarioState, after: ScenarioState, id: string): boolean {
  if (before.modifiers.length > 0 && flagged(before, id, "leavingAnnounced")) return true;
  return Object.values(after.cards).some((card) => heldHero(card) && card.host === id);
}
