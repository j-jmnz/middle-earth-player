// Rules: vom.controlling-locations, vom.losing-control-of-a-location, rr.travel, rr.quest-advancement (data/rules/entries.json); ledger lines 22025:B:3, 22026:B:2, 22014:A:2, 22014:A:3, 22022:A:1, 22015:A:3, 22016:A:2 (docs/scenarios/vengeance-of-mordor/wrath-and-ruin.md, Table).
// The words of Wrath and Ruin's top-bar dials, seat marks and card previews (wrath.ts beside them). Pure.
import { listAnd, plural } from "../../words/list.ts";

/** "you" or "Player 2" in a sentence, and the verb that follows it ("you control", "Player 2 controls"). */
const who = (seatCount: number, seat: number): string => (seatCount > 1 ? `Player ${seat + 1}` : "you");
const controls = (seatCount: number, seat: number): string => (seatCount > 1 ? "controls" : "control");

/** What more than the staging area holds decides, for each of the two stages that print it. */
const ONLY_THEN: Readonly<Record<"22025" | "22026", string>> = {
  "22025": "Only then can this stage be defeated at the end of the round.",
  "22026": "Only then can the players travel to Gate of Dorwinion.",
};
const NO_WIN_AT_12 = "12 progress does not win: the players win at the end of a round in which they control Gate of Dorwinion.";

/** What a tap on the Control dial says: the locations the players control against those in the staging area, what that count decides on this stage, and X (Gate of Dorwinion's Threat now). */
export const controlWords = (held: readonly string[], staged: number, stage: "22025" | "22026"): string => {
  const now = held.length === 0 ? "The players control no location" : `The players control ${plural(held.length, "location")}: ${listAnd(held)}`;
  const gate = held.length > staged ? "They control more than the staging area holds" : `They need ${staged + 1 - held.length} more to control more than the staging area holds`;
  return `${now}. ${plural(staged, "location")} lie${staged === 1 ? "s" : ""} in the staging area (the active location is not counted). ${gate}. ${ONLY_THEN[stage]} X is ${held.length + 1}, 1 more than the locations controlled: it is Gate of Dorwinion's Threat now.`;
};

export const controlLimitWords = (staged: number): string => `More than the ${plural(staged, "location")} in the staging area must be controlled`;

/** What a tap on the Gate dial says: stage 2B's progress against the 12 that, with more locations controlled than in the staging area, let the players travel to Gate of Dorwinion. */
export const gateWords = (progress: number): string =>
  `${progress} of the 12 progress on Drive them Out. The players cannot travel to Gate of Dorwinion until stage 2B holds 12 progress and they control more locations than the staging area holds. ${NO_WIN_AT_12}`;

export const gateLimitWords = (): string => "12 progress, and more locations controlled than in the staging area, let the players travel to Gate of Dorwinion";

/** The seat mark of the locations a seat controls (the count stays in a two-handed bar's caption). */
export const controlMarkLabel = (seat: number, held: number): string => `P${seat + 1} ${held}`;

/** A seat's locations and what they count in: Street Fighting's X (1 more than the locations the seat controls), Ulchor's Revenge's +1 Attack for each (n, no more), and its When Revealed attack on a seat that controls one. */
export const controlMarkWords = (seatCount: number, seat: number, names: readonly string[]): string => {
  const n = names.length;
  const held = n === 0 ? `${who(seatCount, seat)} ${controls(seatCount, seat)} no location` : `${who(seatCount, seat)} ${controls(seatCount, seat)} ${plural(n, "location")}: ${listAnd(names)}`;
  const revenge = n === 0 ? "Ulchor's Revenge adds no Attack and Thane Ulchor does not attack for it" : `Ulchor's Revenge gives its attacker +${n} Attack and Thane Ulchor attacks for it`;
  return `${held}. Street Fighting's X is ${n + 1}, 1 more than that count. ${revenge}.`;
};

/** The preview of Gate of Dorwinion: its Threat now and what stops a travel. */
export const gateCardWords = (x: number, progress: number, held: number, staged: number): string =>
  `Threat ${x}, 1 more than the ${plural(held, "location")} the players control. The players cannot travel here until stage 2B holds 12 progress (${progress} now) and they control more locations than the staging area holds (${held} against ${staged}). ${NO_WIN_AT_12}`;

/** A controlled Contested Square or Ransacked House: the Forced line it gains under control, naming the controller's seat in a game of more players. */
export const squareHeld = (seatCount: number, seat: number): string => {
  const player = who(seatCount, seat);
  return `While ${player} ${controls(seatCount, seat)} it, it returns to the staging area after a character ${player} ${controls(seatCount, seat)} is destroyed.`;
};
export const houseHeld = (seatCount: number, seat: number): string => `While ${who(seatCount, seat)} ${controls(seatCount, seat)} it, it returns to the staging area after ${who(seatCount, seat)} ${seatCount > 1 ? "loses" : "lose"} control of another location.`;
