// Rules: alep.steeds, alep.wild-steeds, alep.capturing-steeds, rr.winning-the-game (data/rules/entries.json); ledger lines 302052:A:1, 302052:A:2, 302053:A:1, 302053:A:2, 302055:A:2, 302070:B:1, 302070:B:3 (docs/scenarios/oaths-of-the-rohirrim/fire-on-the-eastemnet.md, Table).
// The words of the pieces Fire on the Eastemnet holds on the table (steeds.ts beside it): the Steeds dial of Wild Steeds against Captured Steeds, the steeds a card holds and where they go when it leaves, Morgahk's gate and the verdict of stage 3B. Pure.
const plural = (count: number, one: string, many: string): string => `${count} ${count === 1 ? one : many}`;

/** What the Steeds dial's ring counts toward: the steeds on Wild Steeds and on Captured Steeds, so a ring past half means Wild Steeds is ahead. */
export const steedsLimitWords = (total: number): string => `${plural(total, "steed", "steeds")} on Wild Steeds and Captured Steeds`;

/** The disc of the Steeds dial: the steeds on Wild Steeds, then the steeds on Captured Steeds. */
export const steedsDiscWords = (wild: number, captured: number): string => `${wild}/${captured}`;

/** The warning of the dial: the players lose at the end of the round with no steed on Wild Steeds (302052:A:2); near that, it asks the players to guard the last steeds. */
export const noWildWords = "No steeds on Wild Steeds: the players lose the game at the end of the round.";
export const fewWildWords = (wild: number): string => `Only ${plural(wild, "steed", "steeds")} left on Wild Steeds. With none at the end of the round the players lose the game.`;

/** The panel lines of the dial: the two counts and who is ahead. */
export const steedsLines = (wild: number, captured: number): readonly string[] => [
  `${plural(wild, "steed", "steeds")} on Wild Steeds, ${plural(captured, "steed", "steeds")} on Captured Steeds`,
  wild > captured ? `Wild Steeds is ahead by ${wild - captured}` : wild < captured ? `Captured Steeds is ahead by ${captured - wild}` : "Both hold the same number",
];

/** The panel's first list, one line: the two counts, then who is ahead. */
export const steedsLead = (wild: number, captured: number): string => steedsLines(wild, captured).join(". ");

/** What stage 3B does with the count once Morgahk is destroyed (302070:B:3): more on Wild Steeds wins, a tie or fewer loses. With Shores of Anduin in the victory display the optional Response can still win it ("response"). */
export const verdictWords = (wild: number, captured: number, verdict: "win" | "response" | "lose"): string => {
  if (verdict === "win") return "Wild Steeds holds more than Captured Steeds: the players win the game when Morgahk is destroyed";
  const state = wild === captured ? "Both hold the same number" : "Captured Steeds holds more than Wild Steeds";
  return verdict === "response" ? `${state}: the players lose the game when Morgahk is destroyed, unless Shores of Anduin's Response moves enough steeds to Wild Steeds` : `${state}: the players lose the game when Morgahk is destroyed`;
};

/** Morgahk's gate on stage 3B (302070:B:1): he leaves the staging area only with 15 progress tokens on the stage. */
export const GATE_NEED = 15;
export const GATE_LABEL = "Morgahk";
/** The disc of the gate: the progress tokens on the stage against the 15 he needs. */
export const gateDiscWords = (progress: number): string => `${progress}/${GATE_NEED}`;
export const gateWords = (progress: number): string => (progress >= GATE_NEED ? "Morgahk can leave the staging area to be engaged" : `Morgahk cannot be engaged until ${GATE_NEED} progress tokens are on To the River! (${progress} now)`);
export const gateLimitWords = `${GATE_NEED} progress tokens on the stage`;
export const gatePreview = (progress: number): string => `Cannot leave the staging area, so cannot be engaged, until ${GATE_NEED} progress tokens are on the stage (${progress} now).`;

/** The pill of a card that holds steeds: "3 steeds", spoken as where they are. */
export const steedsPill = (count: number, loses = false): { text: string; loses: boolean; speech: string; count: number } => ({ text: plural(count, "steed", "steeds"), loses, speech: `${plural(count, "steed", "steeds")} on it`, count });

/** The preview of a holder: the steeds it holds and where they go when it leaves play (302053:A:1, 302053:A:2, 302052:A:1). */
export const holderWords = (count: number, kind: "enemy" | "location" | "stage"): string => {
  const held = `Holds ${plural(count, "steed", "steeds")}.`;
  if (kind === "enemy") return `${held} If it is defeated they move to Wild Steeds; if it leaves play any other way they move to Captured Steeds. It keeps them while engaged or in the staging area. When it captures, its steeds move to Captured Steeds and it takes 1 steed from Wild Steeds.`;
  if (kind === "location") return `${held} If it is explored they move to Wild Steeds; if it leaves play any other way they move to Captured Steeds.`;
  return `${held} If the stage is defeated they move to Wild Steeds.`;
};

/** The previews of the two objective cards that count the steeds. */
export const wildWords = (count: number): string => `${plural(count, "steed", "steeds")} on Wild Steeds. Each enemy that enters play takes one. At the end of the round with none left the players lose the game.`;
export const capturedWords = (count: number): string => `${plural(count, "steed", "steeds")} on Captured Steeds. When an enemy leaves play without being defeated, or a location without being explored, its steeds move here.`;

/** Shores of Anduin's Response, told in the victory display (302055:A:2). */
export const shoresVictoryWords = "In the victory display: the current quest has \"Response: When an enemy is destroyed, move X steeds from Captured Steeds to Wild Steeds\", X the destroyed enemy's printed Threat.";

/** The moves a banner tells, one sentence each (steeds.ts, `steedsBeats`). */
export const movedWords = (count: number, from: string, to: string): string => `${plural(count, "steed", "steeds")} moved from ${from} to ${to}`;
export const placedWords = (count: number, to: string): string => `${plural(count, "steed", "steeds")} placed on ${to}`;
export const capturedLead = (enemy: string): string => `${enemy} captured its steeds`;
export const STEEDS_TITLE = "Steeds";

/** The armed line of an attack on Morgahk while the verdict is a loss (302070:B:3): destroying him loses the game, unless the optional Response of Shores of Anduin wins it. */
export const morgahkAttackCaution = (verdict: "response" | "lose"): string => `Tap again: if this attack destroys Morgahk, the players lose the game${verdict === "response" ? ", unless Shores of Anduin's Response moves enough steeds to Wild Steeds" : ""}`;

/** The Defeat note when stage 3B read the count (302070:B:3), and the Victory line. */
export const verdictLossNote = (wild: number, captured: number): string => `Morgahk was destroyed with ${plural(wild, "steed", "steeds")} on Wild Steeds against ${captured} on Captured Steeds: the players need more on Wild Steeds.`;
export const verdictWinNote = (wild: number, captured: number): string => `Morgahk was destroyed with ${plural(wild, "steed", "steeds")} on Wild Steeds against ${captured} on Captured Steeds.`;
