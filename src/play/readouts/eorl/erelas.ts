// Rules: alep.loot-piles, alep.errata.lootpiles, rr.quest-advancement (data/rules/entries.json); ledger lines 300086:B:3, 300048:A:1 (docs/scenarios/oaths-of-the-rohirrim/ambush-at-erelas.md, Table).
// The pieces Ambush at Erelas holds on the table: the loot pile of an enemy or objective (the player cards faceup under it, drawn like an attachment in the staging area and engaged, with a pill and the owner of each card
// named in the preview) and the resource tokens of stage 1B against the 1 + 2 for each player that advance it (a goal dial). The engine decided every number (the pile, the tokens, the record's own limit); nothing here changes
// one. Empty in any other scenario. Pure, so a test reads it.
import type { Condition } from "../../../catalog/boundary.ts";
import { livingSeats, type ScenarioState } from "../../../rules/core/state.ts";
import { lootPile } from "../../../rules/families/eorl/looter.ts";
import type { ReduceContext } from "../../../rules/engine/reduce.ts";
import { effectsOf } from "../../../rules/windows/listen.ts";

import { ownerWords } from "../../words/owner.ts";
import type { TableDial } from "../dials.ts";
import { lootPillWords, lootRoleWords, tokensLimitWords, tokensWords } from "./erelas-words.ts";

const SCENARIO = "ambush-at-erelas";
const STAGE_1 = "300086";
const NONE: readonly string[] = [];

/** Whether the game is Ambush at Erelas: every piece below is empty in any other game. */
export const live = (game: ScenarioState): boolean => game.scenarioId === SCENARIO;

/** The cards in the loot pile of a card, the first placed first, wherever the host lies (staging, engaged): drawn under it as attachments are. */
export const lootUnder = (game: ScenarioState, cardId: string): readonly string[] => (live(game) ? lootPile(game, cardId) : NONE);

/** The pill on a host with a loot pile ("3 loot"), or null. */
export function lootMark(game: ScenarioState, cardId: string): ReturnType<typeof lootPillWords> | null {
  const count = lootUnder(game, cardId).length;
  return count > 0 ? lootPillWords(count) : null;
}

/** The label of a pile card in a preview ("In Pillaging Swordsman's loot pile · Player 2's card"), or null for any other card. */
export function lootRole(game: ScenarioState, cardId: string, name: (id: string) => string): string | null {
  const card = game.cards[cardId];
  if (!live(game) || card?.loot !== true || card.host == null) return null;
  return lootRoleWords(name(card.host), ownerWords(game.seatCount, card.owner));
}

/** The resource tokens that advance a stage: the `tokens` condition its restriction record holds (1 + 2 for each living seat), or null. */
function advanceLimit(game: ScenarioState, ctx: ReduceContext): number | null {
  const found = (condition: Condition | undefined): number | null => {
    if (condition == null) return null;
    if (condition.kind === "tokens" && condition.code === STAGE_1) return condition.min * (condition.perPlayer ? livingSeats(game).length : 1) + (condition.plus ?? 0);
    if (condition.kind === "not") return found(condition.condition);
    if (condition.kind === "any" || condition.kind === "all") for (const inner of condition.conditions) { const number = found(inner); if (number != null) return number; }
    return null;
  };
  for (const effect of effectsOf(ctx, STAGE_1)) { const number = found(effect.condition); if (number != null) return number; }
  return null;
}

/** The dial of stage 1B: its resource tokens against the number that advances it. None on stage 1A, on stage 2 or in any other scenario. */
export function erelasDials(game: ScenarioState, ctx: ReduceContext, nameOf: (code: string) => string): readonly TableDial[] {
  if (!live(game)) return [];
  const stage = game.questStage ? game.cards[game.questStage] : undefined;
  if (stage?.code !== STAGE_1 || stage.face !== "B") return [];
  const limit = advanceLimit(game, ctx);
  if (limit == null) return [];
  return [{ id: "tokens", testID: "erelas-tokens", label: "Tokens", name: `Resource tokens on ${nameOf(stage.code)}`, value: stage.resources, limit, goal: true, cardId: stage.id, limitWords: tokensLimitWords(limit), note: tokensWords(stage.resources, limit) }];
}
