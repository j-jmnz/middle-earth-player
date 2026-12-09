// Rules: alep.caves-movement, alep.search-this-cave, alep.clues, rr.cost (data/rules/entries.json); ledger lines 304130:A:1 to 304141:A:2, 304142:B:2, 304143:B:2, 304114:A:2, 304129:A:2.
// What a cave costs and does, in short words for a row: the line a move to the cave shows ("Arrive: raise your threat by 3"), the label of a Travel Action that searches it ("Search Crossroads (raise your threat by 3)"), the label of
// the stage's move, and the warning when a threat raise takes the player to the elimination level. Read from the caves' printed lines; nothing here changes a fact. Pure.
import type { ScenarioState } from "../../../../rules/core/state.ts";
import { eliminationLevel } from "../../../../rules/core/eliminate.ts";
import type { Effect } from "../../../../catalog/boundary.ts";
import { cavesAmount } from "../../../../rules/families/eorl/caves/amount.ts";
import { caveOfSeat } from "../../../../rules/families/eorl/caves/map.ts";
import type { ReduceContext } from "../../../../rules/interpret/interpret.ts";
import { effectsOf } from "../../../../rules/windows/listen.ts";
import { capital, plural } from "../../list.ts";

// A cave's Forced line after a move there (`arrive`), or the line that holds while a player is there (`here`); `search` is the cost of its Travel Action.
const CAVES: Readonly<Record<string, { arrive?: string; here?: string; search: string }>> = {
  "304130": { arrive: "discard encounter cards until an enemy, then engage it", search: "discard a costly ally or attachment" },
  "304131": { here: "you cannot draw cards and your heroes cannot gain resources", search: "remove your events" },
  "304132": { arrive: "discard characters until you control 6 or fewer", search: "exhaust each ready character" },
  "304133": { here: "the cards you play cost 1 more", search: "discard heroes' resources" },
  "304134": { here: "characters here cannot be readied by player card effects", search: "remove its 8 progress" },
  "304135": { arrive: "raise your threat by 3", search: "raise your threat by 3" },
  "304136": { here: "characters get -1 Attack and -1 Defense and are removed from the game when they leave play", search: "reveal an encounter card" },
  "304137": { arrive: "exhaust 2 characters", search: "name a type and sphere" },
  "304138": { arrive: "reveal a treachery from the discard pile", search: "remove 6 progress" },
  "304139": { here: "engaged enemies are dealt an extra shadow card", search: "engage a discarded enemy" },
  "304140": { arrive: "discard attachments until no character has more than 2", search: "discard attachments" },
  "304141": { arrive: "discard an ally or attachment of cost 2 or more", search: "raise threat by 1 per clue" },
};

const codeOf = (game: ScenarioState, id: string): string => game.cards[id]?.code ?? "";

/** What a move to the cave brings, as a row's line: "Arrive: raise your threat by 3", "While there: ..." for a standing line. */
export function arrivalLine(game: ScenarioState, id: string): string {
  const cave = CAVES[codeOf(game, id)];
  if (cave?.arrive) return `Arrive: ${cave.arrive}.`;
  return cave?.here ? `While there: ${cave.here}.` : "";
}

// The threat the cave's record of that timing raises ("forced": after a move there, "action": its Travel Action): the amount its `RaiseThreat` holds, counted for one that reads the clues in play (Cave Opening). 0 when the record raises none.
function raisedBy(game: ScenarioState, ctx: ReduceContext, code: string, timing: Effect["timing"]): number {
  const raise = effectsOf(ctx, code).find((effect) => effect.timing === timing)?.instructions.find((instruction) => instruction.verb === "RaiseThreat");
  const amount = raise?.verb === "RaiseThreat" ? raise.amount : undefined;
  if (amount == null) return 0;
  return typeof amount === "number" ? amount : (cavesAmount(game, amount, { actor: game.activeSeat, sourceId: null }, ctx) ?? 0);
}

/** How many threat a move to the cave raises, from the cave's Forced record (3 at Crossroads, else 0). */
export const arrivalThreat = (game: ScenarioState, ctx: ReduceContext, id: string): number => raisedBy(game, ctx, codeOf(game, id), "forced");

/** The armed line when a threat raise of `amount` takes the seat to its elimination level; null when it does not. */
export function eliminationCaution(game: ScenarioState, seat: number, amount: number): string | null {
  if (amount <= 0 || (game.seats[seat]?.threat ?? 0) + amount < eliminationLevel(game, seat)) return null;
  return `Tap again: this takes your threat to ${eliminationLevel(game, seat)} and eliminates you. If you are the last player, the game is lost`;
}

/** The label of a Travel Action of a cave, the stage or a card that moves a token, or null for any other card: it names what the action does and what it costs, not the card that prints it. */
export function caveActionLabel(game: ScenarioState, id: string, nameOf: (id: string) => string): string | null {
  const code = codeOf(game, id);
  const here = caveOfSeat(game, game.activeSeat);
  const cave = CAVES[code];
  if (cave) return code === "304138" ? `${nameOf(id)}: search or move (${cave.search})` : `Search ${nameOf(id)} (${cave.search})`;
  if (code === "304142" || code === "304143") {
    const there = here ? (game.cards[here]?.progress ?? 0) : 0;
    return `Move to a connected cave (remove 4 of ${there} progress)`;
  }
  if (code === "304114") return "Move to a cave next to yours (remove it)";
  const host = game.cards[id]?.host;
  return code === "304129" ? `Swap ${host ? nameOf(host) : "this cave"} with a cave next to it` : null;
}

/** The armed line of a Travel Action that raises the acting player's threat to the elimination level, or null. */
export function searchCaution(game: ScenarioState, ctx: ReduceContext, id: string): string | null {
  return eliminationCaution(game, game.activeSeat, raisedBy(game, ctx, codeOf(game, id), "action"));
}

/** "2 steps from Fork" in a row about a cave that is some steps from another. */
export const stepsFrom = (steps: number, from: string): string => `${capital(plural(steps, "step"))} from ${from}.`;

/** How many of the Actions offered move a token or search a cave, in the Travel phase of this scenario; 0 anywhere else. */
export function caveActionCount(game: ScenarioState, offered: readonly { cardId: string }[]): number {
  if (game.scenarioId !== "the-glittering-caves" || game.phase !== "Travel") return 0;
  return offered.filter((item) => caveActionLabel(game, item.cardId, () => "") != null).length;
}

/** The line of the Travel phase's action window that names what the Actions button holds: "Move or search a cave: Actions (2)". Null when no Action of a cave, the stage or Twisting Paths is offered. */
export function travelActionsNote(game: ScenarioState, offered: readonly { cardId: string }[]): string | null {
  const count = caveActionCount(game, offered);
  return count > 0 ? `Move or search a cave: Actions (${count}).` : null;
}

/** The first-game guide's line for that window: the same words with the count, in place of the general "An action window" line. */
export function travelActionsGuide(count: number): string {
  return `An action window: move or search a cave from Actions (${count}), or pass and the game moves on.`;
}
