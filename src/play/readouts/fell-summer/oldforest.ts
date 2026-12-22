// Rules: rr.engaged, rr.attachment-cards, rr.gains (data/rules/entries.json); ledger lines 307080:A:2, 307081:A:1, 307083:A:1, 307083:A:2, 307103:B:2, 307104:B:1, 307104:B:3, 307105:B:1 (docs/scenarios/fell-summer/secrets-of-the-old-forest.md, Table).
// What the table reads of Secrets of the Old Forest: a location that is also an enemy (the printed mark `alsoLocation`, only on this set's locations), the locations attached to the set-aside Grey Lady Poplar and the text they give her, and the allies facedown under Old Man Willow.
// The engine decided every number; nothing here changes one. Everything is null or empty in any other scenario. Pure, so a test reads it.
import { consideredEngagedSeats, engagesInPlace } from "../../../rules/core/engaged.ts";
import { modifiedStat } from "../../../rules/core/keywords.ts";
import { printedOf } from "../../../rules/core/printed.ts";
import { flagged, inPlay, livingSeats, type CardInstance, type ScenarioState } from "../../../rules/core/state.ts";
import { cardsUnder } from "../../../rules/core/under.ts";
import type { ReduceContext } from "../../../rules/engine/reduce.ts";
import { questPointsOf } from "../../../rules/quest/quest.ts";
import { effectsOf } from "../../../rules/windows/listen.ts";

import { ownerWords } from "../../words/owner.ts";
import { alsoDetail, gainedDetail, heldDetail, heldName, heldSpeech, heldText, poplarLimitWords, poplarName, poplarNearWords, poplarNote, reachWords, type AlsoNumbers } from "../../words/fell-summer/oldforest-table.ts";
import type { TableDial } from "../dials.ts";

const SCENARIO = "secrets-of-the-old-forest";
const [POPLAR, WILLOW] = ["307080", "307083"];

/** Damage on the enemies of this scenario is placed as progress, so an attack's progress is what it dealt (307081:A:1). */
export const damageIsProgress = (game: ScenarioState): boolean => game.scenarioId === SCENARIO;

export type AlsoLocation = AlsoNumbers & { zone: "staging" | "engaged" | "active"; reach: string };

const zoneOf = (card: CardInstance): AlsoLocation["zone"] | null =>
  card.zone === "staging" || card.zone === "engaged" ? card.zone : card.zone === "activeLocation" || card.zone === "secondActiveLocation" ? "active" : null;

/** The numbers of a location that is also an enemy, in the staging area, engaged or active; null for any other card. */
export function alsoLocationOf(game: ScenarioState, ctx: ReduceContext, cardId: string): AlsoLocation | null {
  const card = game.cards[cardId];
  if (!card || !inPlay(card.zone) || card.face === "down" || printedOf(ctx.cards, card.code).alsoLocation !== true) return null;
  const zone = zoneOf(card);
  if (!zone) return null;
  const seats = zone === "active" && engagesInPlace(game, cardId) ? consideredEngagedSeats(game, cardId, livingSeats(game)) : [];
  const who = seats.length === 0 ? null : game.seatCount > 1 ? seats.map((seat) => `Player ${seat + 1}`).join(" and ") : "you";
  return {
    zone,
    reach: reachWords(zone, who, flagged(game, cardId, "cannotBecomeActive")),
    threat: modifiedStat(game, card, "threat", ctx.cards),
    attack: modifiedStat(game, card, "attack", ctx.cards),
    defense: modifiedStat(game, card, "defense", ctx.cards),
    cost: modifiedStat(game, card, "engagementCost", ctx.cards),
    progress: card.progress,
    questPoints: questPointsOf(game, card, ctx.cards) ?? 0,
  };
}

// "Gimli (Player 2's ally)": each card facedown under Old Man Willow, with its owner when a player owns it.
function held(game: ScenarioState, ctx: ReduceContext, cardId: string): string[] {
  const card = game.cards[cardId];
  if (card?.code !== WILLOW) return [];
  return cardsUnder(game, cardId).map((id) => {
    const other = game.cards[id];
    return heldName(printedOf(ctx.cards, other?.code ?? "").name, ownerWords(game.seatCount, other?.owner));
  });
}

/** The pill on Old Man Willow while he holds allies ("2 held"), with their names for the screen reader; null otherwise. */
export function willowMark(game: ScenarioState, ctx: ReduceContext, cardId: string): { text: string; loses: false; speech: string; count: number } | null {
  const names = held(game, ctx, cardId);
  return names.length > 0 ? { text: heldText(names.length), loses: false, speech: heldSpeech(names), count: names.length } : null;
}

const attachedNames = (game: ScenarioState, ctx: ReduceContext, card: CardInstance, trait?: string): string[] =>
  card.attachments.flatMap((id) => {
    const printed = printedOf(ctx.cards, game.cards[id]?.code ?? "");
    return trait && !printed.traits.includes(trait) ? [] : [printed.name];
  });

/** What the preview of a card of this scenario adds: its two types and numbers, Poplar's gained text, Old Man Willow's held allies. Null for any other card. */
export function oldforestDetail(game: ScenarioState, ctx: ReduceContext, cardId: string): string | null {
  const card = game.cards[cardId];
  if (!card || game.scenarioId !== SCENARIO) return null;
  const parts: string[] = [];
  const also = alsoLocationOf(game, ctx, cardId);
  if (also) parts.push(alsoDetail(also.reach, also));
  const gained = card.code === POPLAR && also ? attachedNames(game, ctx, card, "Forest") : [];
  if (gained.length > 0) parts.push(gainedDetail(gained));
  const allies = held(game, ctx, cardId);
  if (allies.length > 0) parts.push(heldDetail(allies));
  return parts.length > 0 ? parts.join(" ") : null;
}

/** The dial of stages 1 and 2: the locations attached to the set-aside Grey Lady Poplar against the number that advances the stage, read from the stage's own record. */
export function oldforestDials(game: ScenarioState, ctx: ReduceContext): readonly TableDial[] {
  if (game.scenarioId !== SCENARIO) return [];
  const stage = game.questStage ? game.cards[game.questStage] : undefined;
  const attach = stage ? effectsOf(ctx, stage.code).flatMap((effect) => effect.instructions).find((step) => step.verb === "OldforestAttachExplored") : undefined;
  const poplar = Object.values(game.cards).find((card) => card.code === POPLAR && card.zone === "setAside");
  if (attach?.verb !== "OldforestAttachExplored" || !poplar) return [];
  const limit = attach.advanceAt;
  const names = attachedNames(game, ctx, poplar);
  return [
    {
      id: "poplar",
      testID: "oldforest-poplar",
      label: "Poplar",
      name: poplarName,
      value: names.length,
      limit,
      goal: true,
      cardId: poplar.id,
      ...(names.length === limit - 1 ? { warn: { level: "near" as const, words: poplarNearWords() } } : {}),
      limitWords: poplarLimitWords(limit),
      note: poplarNote(names, limit),
    },
  ];
}
