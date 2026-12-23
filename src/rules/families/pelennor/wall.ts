// Rules: mec113.minas-tirith, rr.damage (data/rules/entries.json); ledger lines 145046:A:1, 145043:A:1, 307038:A:1. City Wall: the flag `damageFirst` on Minas Tirith names the card that takes its damage first.
import { printedOf, type PrintedCard } from "../../core/printed.ts";
import type { ScenarioState } from "../../core/state.ts";
import { inPlay, modifierActive } from "../../core/state.ts";
import { modifiedStat } from "../../core/modified-stat.ts";

export const MINAS_TIRITH = "145043";

/** The holder of `damageFirst` on `assigned` and the damage it can still take (its quest points less its damage, or an enemy's hit points), or null when the card has no such holder or every one is full. The holder is the modifier's source (City Wall, Pack Defender 307038:A:1); with several the one with the most damage, then the oldest, takes it (the Morgul Bodyguard precedent). A card does not take its own damage for itself or for a copy of itself. */
export function wallRoom(state: ScenarioState, assigned: string, cards: ReadonlyMap<string, PrintedCard>): { wall: string; room: number } | null {
  let best: { wall: string; room: number; damage: number; entered: number } | null = null;
  const own = state.cards[assigned]?.code;
  for (const modifier of state.modifiers) {
    if (modifier.stat !== "damageFirst" || modifier.instanceId !== assigned || modifier.amount <= 0 || !modifierActive(state, modifier)) continue;
    const wall = state.cards[modifier.sourceId];
    if (!wall || wall.id === assigned || wall.code === own) continue;
    const printed = printedOf(cards, wall.code);
    const room = (printed.type === "enemy" ? modifiedStat(state, wall, "hitPoints", cards) : (printed.questPoints ?? 0)) - wall.damage;
    if (room <= 0) continue;
    if (!best || wall.damage > best.damage || (wall.damage === best.damage && wall.enteredPlay < best.entered)) best = { wall: wall.id, room, damage: wall.damage, entered: wall.enteredPlay };
  }
  return best && { wall: best.wall, room: best.room };
}

/** The objective Minas Tirith while it is in play (stage 3A adds it to the staging area; before that it is set aside, out of play). */
export function minasTirithId(state: ScenarioState): string | undefined {
  return Object.values(state.cards).find((card) => card.code === MINAS_TIRITH && inPlay(card.zone))?.id;
}
