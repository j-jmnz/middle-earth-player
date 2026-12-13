// Rules: alep.saga-rules-the-scouring-of-the-shire, rr.in-play-and-out-of-play (data/rules/entries.json); ledger lines 500001:B:1, 500005:B:1, 500007:A:2, 500027:A:2 (docs/scenarios/alep-standalone-scenarios/the-scouring-of-the-shire.md, Table).
// The pieces The Scouring of the Shire's cards hold on the table: one top-bar dial for the resource tokens on Saruman (he lies set aside until the first Sharkey reveal; on the last stage the dial counts the stage's progress against those tokens, its cap), and the pill of The Lockholes
// that holds a captured ally. The Sharkey deck is a pile (store/pile-ids.ts). The engine decided every number (`tokenCapRoom`, the tokens); nothing here changes one. Empty in any other scenario. Pure, so a test reads it.
import type { ScenarioState } from "../../../rules/core/state.ts";
import type { ReduceContext } from "../../../rules/engine/reduce.ts";
import { capturedUnder } from "../../../rules/families/captured/pile.ts";
import { printedOf } from "../../../rules/core/printed.ts";
import type { UnderMark } from "../../cards/card-effects.ts";
import { ownerWords } from "../../words/owner.ts";
import type { TableDial } from "../dials.ts";

import { capLimitWords, capNearWords, capWords, lockholesLine, lockholesPill, tokensWords } from "./scouring-words.ts";

const SCENARIO = "the-scouring-of-the-shire";
const SARUMAN = "500007";
const LAST_STROKE = "500005";
const LOCKHOLES = "500027";

/** The dial of Saruman's tokens: none until he holds one, in any other scenario. */
export function scouringDials(game: ScenarioState, nameOf: (code: string) => string): readonly TableDial[] {
  if (game.scenarioId !== SCENARIO) return [];
  const saruman = Object.values(game.cards).find((card) => card.code === SARUMAN && (card.zone === "setAside" || card.zone === "staging" || card.zone === "engaged"));
  if (!saruman) return [];
  const inPlay = saruman.zone !== "setAside";
  const stage = game.questStage ? game.cards[game.questStage] : undefined;
  if (stage?.code === LAST_STROKE && inPlay) {
    const near = stage.progress >= saruman.resources;
    return [{ id: "cap", testID: "scouring-cap", label: "Cap", name: `Progress on ${nameOf(LAST_STROKE)} against the tokens on ${nameOf(SARUMAN)}`, value: stage.progress, limit: saruman.resources, cardId: saruman.id, ...(near ? { warn: { level: "near" as const, words: capNearWords() } } : {}), limitWords: capLimitWords(saruman.resources), note: capWords(stage.progress, saruman.resources) }];
  }
  if (saruman.resources === 0 && !stage) return [];
  return [{ id: "saruman", testID: "scouring-saruman", label: "Saruman", name: `Resource tokens on ${nameOf(SARUMAN)}`, value: saruman.resources, cardId: saruman.id, note: tokensWords(saruman.resources, inPlay) }];
}

/** The owners of the ally captured under The Lockholes, in words ("Player 2's", "yours" solo), or empty. */
function heldOwners(game: ScenarioState, cardId: string): string[] {
  if (game.scenarioId !== SCENARIO || game.cards[cardId]?.code !== LOCKHOLES) return [];
  return capturedUnder(game, cardId).map((id) => ownerWords(game.seatCount, game.cards[id]?.owner ?? 0));
}

/** The pill of The Lockholes while an ally lies captured under it, or null. */
export function lockholesMark(game: ScenarioState, cardId: string): UnderMark | null {
  const owners = heldOwners(game, cardId);
  return owners.length > 0 ? lockholesPill(owners.length, owners) : null;
}

/** The line The Lockholes' preview adds, or null. */
export function lockholesPreview(game: ScenarioState, ctx: ReduceContext, cardId: string): string | null {
  const owners = capturedUnder(game, cardId);
  if (heldOwners(game, cardId).length === 0) return null;
  const names = owners.map((id) => `${printedOf(ctx.cards, game.cards[id]?.code ?? "").name} (${ownerWords(game.seatCount, game.cards[id]?.owner ?? 0)})`);
  return lockholesLine(names);
}
