// Rules: rr.guarded, rr.in-play-and-out-of-play (data/rules/entries.json); ledger lines 22135:A:1, 22121:A:1, 22121:A:2 (docs/scenarios/vengeance-of-mordor/the-land-of-sorrow.md, Table).
// The pills of The Land of Sorrow's Camps and Captives: the Warden that lies faceup under a Camp (out of play until the Camp becomes the active location), then the Captive it guards; both lie faceup, so they may be named. A Captive a player controls wears "Lose if gone".
// The engine decided them (`cardsUnder`, the Camp attached to the Captive as its guard); nothing here changes one. Empty on any other card and in any other scenario. Pure.
import { printedOf } from "../../../rules/core/printed.ts";
import { inPlayerArea, type ScenarioState } from "../../../rules/core/state.ts";
import { cardsUnder } from "../../../rules/core/zones.ts";
import type { ReduceContext } from "../../../rules/engine/reduce.ts";

const CAMPS: ReadonlySet<string> = new Set(["22121", "22122", "22123"]);

const CAPTIVES: ReadonlySet<string> = new Set(["22124", "22125", "22126"]);
type CampPill = { text: string; short: string; loses: boolean; speech: string; belowName: true };

/**
 * The pill of a Camp in the staging area or as the active location, or null: "Under: Ulwarth" while a Warden lies under it, "Guards: Edrahil" once the Warden is out and the Captive is still guarded (the Captive lies beside the Camp as a card, so the pill is what links the two).
 * `short` is the name alone, for a card too narrow for the words (the speech keeps them).
 */
export function campMark(game: ScenarioState, ctx: ReduceContext, cardId: string): CampPill | null {
  const card = game.cards[cardId];
  if (game.scenarioId !== "the-land-of-sorrow" || !card || !CAMPS.has(card.code) || (card.zone !== "staging" && card.zone !== "activeLocation")) return null;
  const warden = cardsUnder(game, cardId).map((id) => printedOf(ctx.cards, game.cards[id]?.code ?? "").name)[0];
  const host = card.guard === true && card.host != null ? game.cards[card.host] : undefined;
  const captive = host && host.zone === "staging" ? printedOf(ctx.cards, host.code).name : undefined;
  const freed = "The first player gains control of the Captive when the Camp is explored.";
  if (warden) {
    const speech = [`${warden} lies under this Camp, out of play, until it becomes the active location.`, captive ? `This Camp guards ${captive}. ${freed}` : null].filter((part): part is string => part != null).join(" ");
    return { text: `Under: ${warden}`, short: warden, loses: false, speech, belowName: true };
  }
  return captive ? { text: `Guards: ${captive}`, short: captive, loses: false, speech: `This Camp guards ${captive}. ${freed}`, belowName: true } : null;
}

/** The pill of a Captive a player controls: threat red "Lose if gone", since the players lose the game when it leaves play (22124:A:3, 22125:A:3, 22126:A:3). */
export function captiveMark(game: ScenarioState, cardId: string): { text: string; short: string; loses: true; speech: string } | null {
  const card = game.cards[cardId];
  if (game.scenarioId !== "the-land-of-sorrow" || !card || !CAPTIVES.has(card.code) || !inPlayerArea(card)) return null;
  return { text: "Lose if gone", short: "Lose", loses: true, speech: "If this Captive leaves play, the players lose the game." };
}
