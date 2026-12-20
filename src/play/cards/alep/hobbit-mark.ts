// Rules: alep.the-hobbit-stages (data/rules/entries.json); ledger lines 503004:A:1, 503004:B:1, 503005:A:1 (docs/scenarios/alep-standalone-scenarios/alep-the-hobbit.md, Table). The poison and barrel tokens of The Hobbit on a card, as the night pill the cards held under another wear: "2 poison" (threat red when one
// more poison takes the last hit point), "1 barrel", or both, and "P2 B1" where the card is too narrow for the words. The engine keeps the counts in `hobbit`; a progress token laid on the card in their place is the table's own, so nothing here reads it. Null in any other game. Pure.
import type { UnderMark } from "../card-effects.ts";
import { modifiedStat } from "../../../rules/core/keywords.ts";
import { printedOf } from "../../../rules/core/printed.ts";
import { needsBarrels } from "../../../rules/families/alep-standalone/hobbit/barrels.ts";
import { poisonOn } from "../../../rules/families/alep-standalone/hobbit/poison.ts";
import { plural } from "../../words/list.ts";
import type { ReduceContext } from "../../../rules/engine/reduce.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";

/** The pill of a card with poison or barrel tokens, or null for any other card. */
export function hobbitMark(game: ScenarioState, ctx: ReduceContext, cardId: string): UnderMark | null {
  const state = game.hobbit;
  const card = game.cards[cardId];
  if (!state || !card) return null;
  const poison = poisonOn(game, cardId);
  const barrels = state.barrels[cardId] ?? 0;
  // The handout of Barrels out of Bond (503005:A:1) is open while its stage 5A is the main quest on side A: a card below the number it needs to stay shows its barrels in threat red, a card with none too.
  const quest = game.questStage == null ? undefined : game.cards[game.questStage];
  const handout = quest?.code === "503005" && quest.face === "A";
  const short = handout && needsBarrels(game, cardId, ctx);
  if (poison === 0 && barrels === 0 && !short) return null;
  // The hit points left after the modifiers (the poison already takes its share) and the damage: one more poison token takes the last one when 1 is left.
  const left = modifiedStat(game, card, "hitPoints", ctx.cards) - card.damage;
  const parts = [...(poison > 0 ? [`${poison} poison`] : []), ...(barrels > 0 || short ? [plural(barrels, "barrel", "barrels")] : [])];
  const speech = [...(poison > 0 ? [`${poison} poison tokens, each takes 1 hit point`] : []), ...(barrels > 0 || short ? [plural(barrels, "barrel token", "barrel tokens") + (short ? ", too few to stay" : "")] : [])].join(", ");
  return { text: parts.join(" · "), loses: short || (poison > 0 && (printedOf(ctx.cards, card.code).health ?? 0) > 0 && left <= 1), speech, short: [...(poison > 0 ? [`P${poison}`] : []), ...(barrels > 0 || short ? [`B${barrels}`] : [])].join(" "), clearName: true, startAt: true };
}
