// Rules: rr.cost, rr.step-2-2 (data/rules/entries.json).
//
// What still stops a card the engine offers to play (legalIntents looks at the window, the sphere and the play restrictions, not at the
// cost or the host): no card can take the attachment, or the pools hold less than the cost. The table lights only a card that nothing
// stops, and the card's preview gives the reason (why.ts).
import { exhaustSlack } from "../../../rules/families/costs/play.ts";
import { payingSlack } from "../../../rules/families/deck/play.ts";
import { playsOntoHost, printedOf } from "../../../rules/core/printed.ts";
import { attachmentTargets } from "../../../rules/player/planning.ts";
import type { ReduceContext, ScenarioState } from "../../../rules/engine/reduce.ts";

import { playRequest } from "../pay.ts";

/** What stops an offered card: no host can take it, or its cost (`total`) against what the pools that can pay hold (`have`). */
export type PlayStop = { kind: "host" } | { kind: "cost"; total: number; have: number };

/** What stops the play of a card the engine offers, or null when the acting seat can play it and pay for it now. */
export function playStop(game: ScenarioState, ctx: ReduceContext, cardId: string): PlayStop | null {
  const card = game.cards[cardId];
  if (!card) return null;
  const hosts = playsOntoHost(printedOf(ctx.cards, card.code)) ? attachmentTargets(game, cardId, ctx) : null;
  if (hosts?.length === 0) return { kind: "host" };
  // An attachment is read at its cheapest host: a discount can hold on one host only (22049:A:2).
  const requests = hosts ? hosts.map((id) => playRequest(game, ctx, cardId, id)) : [playRequest(game, ctx, cardId)];
  if (requests.some((request) => request == null)) return null;
  const request = requests.reduce((best, next) => ((next?.total ?? 0) < (best?.total ?? 0) ? next : best));
  if (!request) return null;
  const have = request.pools.reduce((sum, pool) => sum + pool.max, 0);
  return have + playSlack(game, ctx, cardId) >= request.total ? null : { kind: "cost", total: request.total, have };
}

/** What lowers a played card's cost as it is paid (pay.ts leaves the sheet inexact for it), so a card it covers is payable. */
export function playSlack(game: ScenarioState, ctx: ReduceContext, cardId: string): number {
  return exhaustSlack(game, game.activeSeat, cardId, ctx) + payingSlack(game, game.activeSeat, cardId, ctx);
}
