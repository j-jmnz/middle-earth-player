// Rules: rr.objective-cards, rr.damage, rr.quest-advancement (data/rules/entries.json); ledger lines 301035:B:3, 301036:B:1, 301037:B:1, 301037:B:3, 301021:A:1, 301029:A:1, 301029:A:2, 301030:A:1, 301018:B:1 (docs/scenarios/oaths-of-the-rohirrim/the-aldburg-plot.md, Table).
// The pieces The Aldburg Plot holds on the table: the Clues dial (the Clue objectives attached to heroes against the 8 that exist, a goal the stages count), Ossian's damage cap for the round, the ally Misty Street holds facedown, and the progress Well-lit Hall allows; a Clue
// itself is an attachment of its hero and is drawn under it in every zone the hero lies in (`zoneSelector`, `entry.attached`). The engine decided every number (`clueCount`, `damageCap`, `roundDamage`, `questingProgressCap`); nothing here changes one. Empty in any other scenario. Pure.
import { heldAmount, heldLeast, inPlay, flagged, type CardInstance, type ScenarioState } from "../../../rules/core/state.ts";
import { printedOf } from "../../../rules/core/printed.ts";
import type { ReduceContext } from "../../../rules/engine/reduce.ts";
import { CLUE_CODES, clueCount, isClue } from "../../../rules/families/eorl/clues.ts";
import { questPointsOf } from "../../../rules/quest/quest.ts";
import { ownerWords } from "../../words/owner.ts";

import type { TableDial } from "../dials.ts";
import { clueAttachedWords, clueLooseWords, cluesLimitWords, cluesLines, hallCapWords, heldAllyWords, heldPill, hostHoldsWords, ossianLimitWords, ossianNoneWords, ossianPreview, ossianWords } from "./aldburg-words.ts";

const SCENARIO = "the-aldburg-plot";
const STAGES: readonly string[] = ["301035", "301036", "301037"];
const OSSIAN = "301021";
const MISTY_STREET = "301029";
const WELL_LIT_HALL = "301030";

/** Whether the game is The Aldburg Plot: every piece below is empty in any other game. */
export const live = (game: ScenarioState): boolean => game.scenarioId === SCENARIO;

/** The name a Clue shows: its side B title (data/overrides.json), else the card's. */
const clueName = (ctx: ReduceContext, card: CardInstance): string => printedOf(ctx.cards, card.code).back?.name ?? printedOf(ctx.cards, card.code).name;

/** The dials of the game now: the Clues dial from the first stage on, and Ossian's cap while he is in the staging area or engaged. */
export function aldburgDials(game: ScenarioState, ctx: ReduceContext, nameOf: (code: string) => string): readonly TableDial[] {
  if (!live(game)) return [];
  const dials: TableDial[] = [];
  const stage = game.questStage ? game.cards[game.questStage] : undefined;
  if (stage && STAGES.includes(stage.code)) {
    const count = clueCount(game);
    const all = Object.values(game.cards).filter((card) => isClue(game, card.id) && inPlay(card.zone));
    const loose = all.filter((card) => card.zone === "staging").length;
    const points = stage.code === "301037" ? questPointsOf(game, stage, ctx.cards) : null;
    const lines = cluesLines(count, loose, stage.code, nameOf(stage.code), points);
    const attached = all.filter((card) => card.host != null && game.cards[card.host] != null);
    dials.push({
      id: "clues",
      testID: "aldburg-clues",
      label: "Clues",
      name: "Clue objectives attached to heroes:",
      value: count,
      limit: CLUE_CODES.size,
      goal: true,
      limitWords: cluesLimitWords(CLUE_CODES.size),
      note: `${lines.join(". ")}.`,
      foot: `${lines[1] ?? ""}.`,
      lists: [
        ...attached.map((card) => ({ heading: clueName(ctx, card), lines: [`On ${nameOf(game.cards[card.host ?? ""]?.code ?? "")}${game.seatCount > 1 && card.controller != null ? `, Player ${card.controller + 1}'s hero` : ""}`] })),
        ...all.filter((card) => card.zone === "staging").map((card) => ({ heading: clueName(ctx, card), lines: ["In the staging area: counts for nothing"] })),
      ],
      said: `${lines.join(". ")}.`,
    });
  }
  const ossian = Object.values(game.cards).find((card) => card.code === OSSIAN && card.face !== "B" && (card.zone === "staging" || card.zone === "engaged"));
  if (ossian) {
    const cap = heldAmount(game, ossian.id, "damageCap");
    const taken = game.roundDamage?.[ossian.id] ?? 0;
    const none = flagged(game, ossian.id, "cannotTakeDamage");
    dials.push({
      id: "ossian",
      testID: "aldburg-ossian",
      label: "Ossian",
      name: "Damage Ossian took this round:",
      value: none ? 0 : taken,
      ...(none ? { word: "None" } : { limit: Math.max(cap, 1), limitWords: ossianLimitWords(cap), ...(taken >= cap ? { warn: { level: "near" as const, words: ossianWords(taken, cap) } } : {}) }),
      cardId: ossian.id,
      note: none ? ossianNoneWords : ossianWords(taken, cap),
    });
  }
  return dials;
}

/** The pill on a card that holds an ally facedown (Misty Street), or null. */
export function aldburgHeldMark(game: ScenarioState, ctx: ReduceContext, cardId: string): { text: string; loses: boolean; speech: string; count: number } | null {
  const held = live(game) ? heldUnder(game, cardId) : undefined;
  return held ? heldPill(printedOf(ctx.cards, held.code).name, ownerWords(game.seatCount, held.owner ?? held.controller) ?? "an unknown player's") : null;
}

const heldUnder = (game: ScenarioState, cardId: string): CardInstance | undefined =>
  game.cards[cardId]?.code === MISTY_STREET ? Object.values(game.cards).find((card) => card.zone === "under" && card.host === cardId) : undefined;

/** The line in the preview of a card of this scenario: the ally under Misty Street, Ossian's cap, a Clue. Null for any other card and game. */
export function aldburgDetail(game: ScenarioState, cardId: string, name: (id: string) => string): string | null {
  const card = game.cards[cardId];
  if (!card || !live(game)) return null;
  if (card.zone === "under" && card.host != null && game.cards[card.host]?.code === MISTY_STREET) return heldAllyWords(name(card.host), ownerWords(game.seatCount, card.owner ?? card.controller) ?? "an unknown player's");
  const held = heldUnder(game, cardId);
  if (held) return hostHoldsWords(name(cardId), name(held.id), ownerWords(game.seatCount, held.owner ?? held.controller) ?? "an unknown player's");
  if (card.code === OSSIAN && card.face !== "B" && flagged(game, cardId, "cannotTakeDamage")) return ossianNoneWords;
  if (card.code === OSSIAN && card.face !== "B" && (card.zone === "staging" || card.zone === "engaged")) return ossianPreview(game.roundDamage?.[cardId] ?? 0, heldAmount(game, cardId, "damageCap"));
  if (!isClue(game, cardId)) return null;
  const host = card.host != null ? game.cards[card.host] : undefined;
  return card.zone === "attached" && host ? clueAttachedWords(name(host.id), ownerWords(game.seatCount, host.controller) ?? "an unknown player's") : clueLooseWords;
}

/** The role a Clue shows in its hero's preview strip: the Clue side is an objective whatever its side A prints (an enemy, a location), as Ruby Cloak-pin's printed line says. Null for any other card and game. */
export const clueRole = (game: ScenarioState, cardId: string): string | null => (live(game) && isClue(game, cardId) ? "Objective" : null);

/** What the quest result line adds while Well-lit Hall is in the staging area and a successful quest would place more than its cap. Null otherwise. */
export function aldburgCapWords(game: ScenarioState, margin: number): string | null {
  if (!live(game) || margin <= 0 || !Object.values(game.cards).some((card) => card.code === WELL_LIT_HALL && card.zone === "staging")) return null;
  const cap = heldLeast(game, "table", "questingProgressCap");
  return cap > 0 && margin > cap ? hallCapWords(cap, margin) : null;
}
