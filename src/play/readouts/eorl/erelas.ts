// Rules: alep.loot-piles, alep.errata.lootpiles, rr.quest-advancement (data/rules/entries.json); ledger lines 300086:B:3, 300048:A:1 (docs/scenarios/oaths-of-the-rohirrim/ambush-at-erelas.md, Table).
// The pieces Ambush at Erelas holds on the table: the loot pile of an enemy or objective (the player cards faceup under it, drawn like an attachment in the staging area and engaged, with a pill and the owner of each card
// named in the preview) and the resource tokens of stage 1B against the 1 + 2 for each player that advance it (a goal dial). The engine decided every number (the pile, the tokens, the record's own limit); nothing here changes
// one. Empty in any other scenario. Pure, so a test reads it.
import type { ScenarioState } from "../../../rules/core/state.ts";
import { tokensNeeded } from "../../../rules/interpret/condition-kinds/scenario.ts";
import { lootPile } from "../../../rules/families/eorl/looter.ts";
import type { ReduceContext } from "../../../rules/engine/reduce.ts";

import { ownerWords } from "../../words/owner.ts";
import { recordCondition } from "../kit/condition-search.ts";
import type { TableDial } from "../dials.ts";
import { LOOT_BLANK, lootPileWords, lootPillWords, lootRoleWords, TOKENS_NOTE, tokensLimitWords, tokensWords } from "./erelas-words.ts";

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

/** The chip on the peek of a pile card in a game of several players: its owner, "P2", and the words the reader says; null for any other card and in a solo game. */
export function lootChip(game: ScenarioState, cardId: string): { chip: string; speech: string } | null {
  const card = game.cards[cardId];
  if (!live(game) || card?.loot !== true || card.owner == null || game.seatCount < 2) return null;
  return { chip: `P${card.owner + 1}`, speech: `Player ${card.owner + 1}'s card` };
}

/** The label of a pile card in a preview ("In Pillaging Swordsman's loot pile · Player 2's card"), or null for any other card. */
export function lootRole(game: ScenarioState, cardId: string, name: (id: string) => string): string | null {
  const card = game.cards[cardId];
  if (!live(game) || card?.loot !== true || card.host == null) return null;
  return lootRoleWords(name(card.host), ownerWords(game.seatCount, card.owner));
}

/** The line a preview shows of the loot pile of a host ("Loot pile: 2 cards, faceup and out of play. They are blank but for cost, sphere and type.") and of a card in a pile (its text is blank), or null. */
export function erelasDetail(game: ScenarioState, ctx: ReduceContext, cardId: string): string | null {
  if (!live(game)) return null;
  const card = game.cards[cardId];
  if (card == null) return null;
  if (card.loot === true) return LOOT_BLANK;
  const pile = lootPile(game, cardId).length;
  return pile > 0 ? lootPileWords(pile) : null;
}

/** The lines stage 1B's preview adds to its own: its resource tokens against the limit ("This stage holds 2 of 5 resource tokens ..."). Empty for any other stage and game. */
export function erelasStageLines(game: ScenarioState, ctx: ReduceContext, stageId: string): readonly string[] {
  const card = game.cards[stageId];
  if (!live(game) || card?.code !== STAGE_1 || card.face !== "B") return NONE;
  const limit = advanceLimit(game, ctx);
  return limit != null ? [tokensWords(card.resources, limit)] : NONE;
}

/** The resource tokens that advance a stage: the `tokens` condition its restriction record holds (1 + 2 for each living seat), or null. */
const advanceLimit = (game: ScenarioState, ctx: ReduceContext): number | null =>
  recordCondition(ctx, STAGE_1, (condition) => (condition.kind === "tokens" && condition.code === STAGE_1 ? tokensNeeded(game, condition) : null), "not");

/** The dial of stage 1B: its resource tokens against the number that advances it. None on stage 1A, on stage 2 or in any other scenario. */
export function erelasDials(game: ScenarioState, ctx: ReduceContext, nameOf: (code: string) => string): readonly TableDial[] {
  if (!live(game)) return [];
  const stage = game.questStage ? game.cards[game.questStage] : undefined;
  if (stage?.code !== STAGE_1 || stage.face !== "B") return [];
  const limit = advanceLimit(game, ctx);
  if (limit == null) return [];
  return [{ id: "tokens", testID: "erelas-tokens", label: "Tokens", name: `Resource tokens on ${nameOf(stage.code)}:`, value: stage.resources, limit, goal: true, word: `${stage.resources}/${limit}`, cardId: stage.id, limitWords: tokensLimitWords, note: TOKENS_NOTE }];
}
