// The stat band at the foot of a card on a small phone's table (docs/design-system-table.md, Small phones): where its icons and numbers stand, which of the card's
// numbers it says in place of a pill, and the cards that wear one. Pure; stat-band.native.tsx draws it.
import type { AvatarStats } from "../../cards/avatar/avatar-stats.ts";
import type { SlotNumbers } from "../../cards/card-effects.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";

/** The numbers' size and the icons', in points at Medium; the numbers keep 12 points and the icons shrink to the least before they go. */
export const BAND_NUMBER = 12;
const ICON = 8;
const ICON_LEAST = 4.4;
const INNER = 0.5;
// The least room after a number, so it reads with its own icon and not with the next one.
const APART = 0.7;
// How much of an icon's room goes to that gap first, where the band has it.
const AIR = 0.6;

export type BandCell = { icon: number; text: number; width: number };
export type BandPlan = { iconSize: number; cells: readonly BandCell[] };

/**
 * Where each stat stands across a band `width` wide: its icon, then its number (`texts`, the widths the numbers take), with the spare room shared evenly between and beside
 * them. The icons shrink on a narrow card and go when the numbers fill it (`iconSize` 0): the order of the numbers is the printed one, so it still says which is which.
 */
export function bandPlan(texts: readonly number[], width: number, s: number): BandPlan {
  const count = texts.length;
  const numbers = texts.reduce((sum, text) => sum + text, 0);
  const room = (width - 1 - numbers) / Math.max(count, 1) - INNER - APART;
  const iconSize = room >= ICON_LEAST ? Math.max(ICON_LEAST, Math.min(room - AIR, ICON * s)) : 0;
  const lead = iconSize > 0 ? iconSize + INNER : 0;
  const spare = Math.max(0, width - numbers - lead * count) / Math.max(count, 1);
  const cells: BandCell[] = [];
  let at = spare / 2;
  for (const text of texts) {
    cells.push({ icon: at, text: at + lead, width: lead + text });
    at += lead + text + spare;
  }
  return { iconSize, cells };
}

/** The stat the open moment counts, lit in the band: the one a committed character gives the quest, or an attack's or a defense's in the enemy attacks step. */
export function litStat(info: SlotNumbers, stats: AvatarStats): string | null {
  return stats.committed ? stats.commitStat : (info.combat?.stat ?? null);
}

/** The numbers on a card whose band says its stats: no pill repeats one of them, since the one that counts now is lit in the band (`litStat`). */
export function besideBand(info: SlotNumbers, stats: AvatarStats): SlotNumbers {
  const told = new Set<string>(stats.stats.map((one) => one.stat));
  return { ...info, willpower: told.has(info.commitStat) ? null : info.willpower, combat: info.combat && told.has(info.combat.stat) ? null : info.combat, effects: { ...info.effects, stats: info.effects.stats.filter((badge) => !told.has(badge.stat)) } };
}

/**
 * The cards in play that have a stat to show, as one string, so that a state which changes none of them leaves the layout alone. The active location has no band (its Threat is on the screen's own readouts),
 * except a location that is also an enemy, whose Attack and Defense would not fit on its pill (307081:A:1).
 */
export function bandedKey(game: ScenarioState, stats: (game: ScenarioState, cardId: string) => AvatarStats | null): string {
  return Object.keys(game.cards)
    .filter((id) => {
      const shown = stats(game, id);
      return shown != null && shown.stats.length > 0 && (!shown.active || shown.alsoLocation === true);
    })
    .join(",");
}
