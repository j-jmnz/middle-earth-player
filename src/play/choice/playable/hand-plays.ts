// Rules: rr.action, rr.play-and-put-into-play, rr.cost (data/rules/entries.json).
// The cards an action window lets the seat play: what the engine offers, split by whether the pools and the hosts allow it now (play-stop.ts), and what an open
// sheet holds of them. The ordinary action window and the window inside a test (test-window-sheet.ts) both play from here.
import type { LegalIntent, ReduceContext, ScenarioState } from "../../../rules/engine/reduce.ts";

import type { Sheet } from "../sheet-types.ts";
import { playStop } from "./play-stop.ts";

const NONE: readonly string[] = [];

/** `plays`: the cards that can be played and paid for now; `unpaid`: those the engine offers that their cost or their host stops. */
export function offeredPlays(game: ScenarioState, ctx: ReduceContext, legal: readonly LegalIntent[]): { plays: readonly string[]; unpaid: readonly string[] } {
  const offered = legal.flatMap((intent) => (intent.type === "PlayCard" ? [intent.cardId] : []));
  const unpaid = offered.filter((id) => playStop(game, ctx, id) != null);
  return { plays: offered.filter((id) => !unpaid.includes(id)), unpaid };
}

/** The cards the open sheet plays on a tap. */
export function playsOf(sheet: Sheet): readonly string[] {
  if (sheet.kind === "window") return sheet.plays;
  return sheet.kind === "trigger" ? (sheet.plays?.map((item) => item.id) ?? NONE) : NONE;
}

/** The cards the open sheet offers that cannot be played now: their preview says why (why.ts). */
export function unpaidOf(sheet: Sheet): readonly string[] {
  return sheet.kind === "window" || sheet.kind === "trigger" ? (sheet.unpaid ?? NONE) : NONE;
}

/** The cards of the seat's discard pile the open window lets it play (Elven-light, 10145:A:1): its pile glows and its list plays them. */
export function discardPlays(game: ScenarioState, seat: number, sheet: Sheet): readonly string[] {
  return playsOf(sheet).filter((id) => game.cards[id]?.zone === "discard" && game.cards[id]?.controller === seat);
}
