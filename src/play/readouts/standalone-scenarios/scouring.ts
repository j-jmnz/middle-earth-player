// Rules: alep.saga-rules-the-scouring-of-the-shire, rr.in-play-and-out-of-play (data/rules/entries.json); ledger lines 500001:B:1, 500005:B:1, 500007:A:2, 500027:A:2 (docs/scenarios/alep-standalone-scenarios/the-scouring-of-the-shire.md, Table).
// The pieces The Scouring of the Shire's cards hold on the table: one top-bar dial for the resource tokens on Saruman (he lies set aside until the first Sharkey reveal; on the last stage the dial counts the stage's progress against those tokens, its cap), and the pill of The Lockholes
// that holds a captured ally. The Sharkey deck is a pile (store/pile-ids.ts). The engine decided every number (`tokenCapRoom`, the tokens); nothing here changes one. Empty in any other scenario. Pure, so a test reads it.
import type { CardInstance, ScenarioState } from "../../../rules/core/state.ts";
import type { ReduceContext } from "../../../rules/engine/reduce.ts";
import { tokenCapRoom } from "../../../rules/families/alep-standalone/token-cap.ts";
import { capturedUnder } from "../../../rules/families/captured/pile.ts";
import { printedOf } from "../../../rules/core/printed.ts";
import { ownerWords } from "../../words/owner.ts";
import type { TableDial } from "../dials.ts";

import { capLimitWords, capNearWords, capWords, lockholesLine, tokensWords } from "./scouring-words.ts";

const SCENARIO = "the-scouring-of-the-shire";
const SARUMAN = "500007";
const LAST_STROKE = "500005";
const LOCKHOLES = "500027";

/** The Very Last Stroke against Saruman's tokens while he is in play: the progress it holds, the limit the engine's `tokenCapRoom` holds it to and the room left, or null. */
function capOf(game: ScenarioState): { saruman: CardInstance; stage: CardInstance; limit: number; room: number } | null {
  const stage = game.questStage ? game.cards[game.questStage] : undefined;
  if (stage?.code !== LAST_STROKE) return null;
  const saruman = Object.values(game.cards).find((card) => card.code === SARUMAN && (card.zone === "staging" || card.zone === "engaged"));
  if (!saruman) return null;
  // The room the reducer holds the stage to: the dial and the preview read it, so the limit and the near mark are the engine's.
  const room = tokenCapRoom(game, stage.id);
  return { saruman, stage, limit: room === Number.MAX_SAFE_INTEGER ? saruman.resources : stage.progress + room, room };
}

/** The dial of Saruman's tokens while he lies set aside or is in play, or the Cap dial on the last stage while he is in play. None while he is nowhere, or he holds no token before the first stage, and in any other scenario. */
export function scouringDials(game: ScenarioState, nameOf: (code: string) => string): readonly TableDial[] {
  if (game.scenarioId !== SCENARIO) return [];
  const saruman = Object.values(game.cards).find((card) => card.code === SARUMAN && (card.zone === "setAside" || card.zone === "staging" || card.zone === "engaged"));
  if (!saruman) return [];
  const cap = capOf(game);
  if (cap) {
    const near = cap.room === 0;
    return [{ id: "cap", testID: "scouring-cap", label: "Cap", name: `Progress on ${nameOf(LAST_STROKE)} against the tokens on ${nameOf(SARUMAN)}`, value: cap.stage.progress, limit: cap.limit, cardId: saruman.id, extra: [cap.stage.id], ...(near ? { warn: { level: "near" as const, words: capNearWords() } } : {}), limitWords: capLimitWords(cap.limit), note: capWords(cap.stage.progress, cap.limit) }];
  }
  if (saruman.resources === 0 && !game.questStage) return [];
  return [{ id: "saruman", testID: "scouring-saruman", label: "Saruman", name: `Resource tokens on ${nameOf(SARUMAN)}`, value: saruman.resources, cardId: saruman.id, note: tokensWords(saruman.resources, saruman.zone !== "setAside") }];
}

/** The line The Very Last Stroke's preview adds while Saruman caps its progress, or null. */
export function capPreview(game: ScenarioState, cardId: string): string | null {
  const cap = game.scenarioId === SCENARIO ? capOf(game) : null;
  return cap && cap.stage.id === cardId ? capWords(cap.stage.progress, cap.limit) : null;
}

/** The allies captured under The Lockholes, each with its owner ("Faramir, your ally", "Faramir, Player 2's ally"), or empty for any other card or scenario. */
export function capturedAllies(game: ScenarioState, ctx: ReduceContext, cardId: string): string[] {
  if (game.scenarioId !== SCENARIO || game.cards[cardId]?.code !== LOCKHOLES) return [];
  return capturedUnder(game, cardId).map((id) => `${printedOf(ctx.cards, game.cards[id]?.code ?? "").name}, ${ownerWords(game.seatCount, game.cards[id]?.owner ?? 0)} ally`);
}

/** The line The Lockholes' preview adds, or null. */
export function lockholesPreview(game: ScenarioState, ctx: ReduceContext, cardId: string): string | null {
  const allies = capturedAllies(game, ctx, cardId);
  return allies.length > 0 ? lockholesLine(allies) : null;
}
