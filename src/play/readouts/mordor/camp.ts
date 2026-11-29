// Rules: rr.guarded, rr.in-play-and-out-of-play (data/rules/entries.json); ledger lines 22135:A:1, 22121:A:1, 22121:A:2 (docs/scenarios/vengeance-of-mordor/the-land-of-sorrow.md, Readings).
// The pill on a Camp of The Land of Sorrow: the Warden that lies faceup under it (out of play until the Camp becomes the active location) and the Captive it guards. Both lie faceup, so the pill names them; the engine decided them (`cardsUnder`, the Camp attached to the
// Captive as its guard); nothing here changes one. Empty on any other card and in any other scenario. Pure.
import { printedOf } from "../../../rules/core/printed.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";
import { cardsUnder } from "../../../rules/core/zones.ts";
import type { ReduceContext } from "../../../rules/engine/reduce.ts";

const CAMPS: ReadonlySet<string> = new Set(["22121", "22122", "22123"]);

/** The pill of a Camp in the staging area or as the active location that holds a Warden or guards a Captive, or null. */
export function campMark(game: ScenarioState, ctx: ReduceContext, cardId: string): { text: string; loses: boolean; speech: string; belowName: true } | null {
  const card = game.cards[cardId];
  if (game.scenarioId !== "the-land-of-sorrow" || !card || !CAMPS.has(card.code) || (card.zone !== "staging" && card.zone !== "activeLocation")) return null;
  const warden = cardsUnder(game, cardId).map((id) => printedOf(ctx.cards, game.cards[id]?.code ?? "").name)[0];
  const host = card.guard === true && card.host != null ? game.cards[card.host] : undefined;
  const captive = host && host.zone === "staging" ? printedOf(ctx.cards, host.code).name : undefined;
  if (!warden && !captive) return null;
  const text = [warden ? `Warden: ${warden}` : null, captive ? `Guards: ${captive}` : null].filter((part): part is string => part != null).join(" / ");
  const speech = [warden ? `${warden} lies under this Camp, out of play, until it becomes the active location.` : null, captive ? `This Camp guards ${captive}. The first player gains control of the Captive when the Camp is explored.` : null].filter((part): part is string => part != null).join(" ");
  return { text, loses: false, speech, belowName: true };
}
