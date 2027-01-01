// Rules: mec109.multiple-staging-areas (data/rules/entries.json). What the table says in words about the staging area it draws once stage 2B has split the table
// (Breaking of the Fellowship): whose area it is, the stage that area quests on, its cards and its active location. The canvas draws the same area (selectors.ts,
// zoneIds); this is the line a screen reader hears and the one an end-to-end flow reads, since the Skia canvas has no element per card. Pure.
import { isSeparate } from "../../../rules/families/breaking/areas.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";

import { zoneIds } from "../../store/selectors.ts";

/**
 * "P2", the short name of whose area (and stage) the table draws once stage 2B has split it, or null while the table is one area or has one player.
 * `seat` is the seat the table draws (`shownSeat`).
 */
export function seatTag(game: ScenarioState, seat: number): string | null {
  return isSeparate(game) && game.seatCount > 1 ? `P${seat + 1}` : null;
}

/**
 * "P1" or "P2", whose active location the slot holds in The Mirror of Galadriel between two players (each player has one, in the slot of their seat: mirror/active.ts), or null in any other game (and with three or more players, who share the two slots).
 * The canvas draws it under the slot and the reader table says it in the zone's title (card-speech.ts).
 */
export function activeSlotTag(game: ScenarioState, slot: "activeLocation" | "secondActiveLocation"): string | null {
  return game.mirror != null && game.seatCount === 2 ? `P${slot === "activeLocation" ? 1 : 2}` : null;
}

/**
 * The tag under a filled active location on the table that shows both players, where the location shares a row with staging (docs/design-system-table.md, Both players): "Active location", "Active"
 * under each of two smaller slots (`two`), and "P1 active" in The Mirror of Galadriel between two players.
 */
export function halvesLocationTag(game: ScenarioState, slot: "activeLocation" | "secondActiveLocation", two: boolean): string {
  const whose = activeSlotTag(game, slot);
  if (whose) return `${whose} active`;
  return two ? "Active" : "Active location";
}

/** The staging row's word: "P2 staging" once the table is split between players, "Staging" otherwise. */
export function stagingWord(game: ScenarioState, seat: number): string {
  const tag = seatTag(game, seat);
  return tag ? `${tag} staging` : "Staging";
}

/**
 * "Player 2's staging area · Stage Orc Hunting · 3 cards · No active location", or null while the table is one area. True solo has no player label.
 * `seat` is the seat the table draws (`shownSeat`).
 */
export function areaWords(game: ScenarioState, seat: number, nameOf: (code: string) => string): string | null {
  if (!isSeparate(game)) return null;
  const name = (id: string | undefined) => (id ? nameOf(game.cards[id]?.code ?? id) : null);
  const stageName = name(zoneIds(game, "questStage", seat)[0]);
  const stage = stageName ? `Stage ${stageName}` : "No stage";
  const count = zoneIds(game, "staging", seat).length;
  const active = name(zoneIds(game, "activeLocation", seat)[0]);
  const who = game.seatCount > 1 ? `Player ${seat + 1}'s staging area` : "Staging area";
  return [who, stage, `${count} ${count === 1 ? "card" : "cards"}`, active ? `Active location ${active}` : "No active location"].join(" · ");
}
