// Rules: alep.faq-307014, alep.turncoat-characters (data/rules/entries.json); ledger line 308020:B:3. "The players lose the game" text is not modified by any card effect, so a character with it loses the game when it leaves play though its text box is blank with turncoat.
import { gameReads } from "../../../core/game-reads.ts";
import { effectsOf } from "../../../windows/listen.ts";
import { printedOf } from "../../../core/printed.ts";
import type { CardInstance, ScenarioState } from "../../../core/state.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";

/** Whether the card's own printed text loses the game as it leaves play: a `leftPlay` record that names itself and holds LoseGame. */
function losesOnLeaving(card: CardInstance, ctx: ReduceContext): boolean {
  // The card keeps the side it showed (zones.ts takes the turncoat suffix off as it leaves play).
  const code = card.code;
  return effectsOf(ctx, code).some((effect) => effect.trigger === "leftPlay" && effect.instructions.some((instruction) => instruction.verb === "LoseGame") && (effect.subject === "self" || (typeof effect.subject === "object" && effect.subject.names?.includes(printedOf(ctx.cards, code).name) === true)));
}

// What turns a character in a player's control: only a game that deals a card with one of these can have a card that left play with turncoat.
const TURNS = ['"breeTurnsSlain"', '"BreeTurnCostliest"', '"TurnCharacter"', '"TurnEveryFifth"', '"PlayDeckTop"'];

/** The settle sweep: an objective-ally that left play with turncoat is removed from the game (`temporary`), and the players lose if its printed text says so. */
export function loseTurnedAway(state: ScenarioState, ctx: ReduceContext): ScenarioState {
  if (state.lost || !TURNS.some((needle) => gameReads(state, ctx, needle))) return state;
  const gone = Object.values(state.cards).find((card) => card.temporary === true && card.zone === "removed" && losesOnLeaving(card, ctx));
  if (!gone) return state;
  const name = printedOf(ctx.cards, gone.code).name;
  return { ...state, lost: true, lossReason: `${name} left play. If ${name} leaves play, the players lose`, window: null };
}
