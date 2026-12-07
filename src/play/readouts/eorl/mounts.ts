// Rules: alep.faq-300071, rr.guarded, rr.damage, rr.travel (data/rules/entries.json); ledger lines 300071:A:1, 300071:A:2, 300080:A:1, 300091:B:1, 300092:B:2, 300093:B:3, 300041:A:1, 300081:A:1, 300082:A:1, 300021:A:2 to 300024:A:2 (docs/scenarios/oaths-of-the-rohirrim/the-horse-lords-ire.md, Table).
// The pieces The Horse Lord's Ire holds on the table: the Mounts dial (the Mounts the players control against what the stage needs, with who holds each Mount, the ones that lie unclaimed or guarded, and what Stolen Steeds costs at the end of the round), Orc Battalion's
// attackers against the 3 it needs, and the travel choice's words (a vast location cannot be chosen; the cost of ending the travel phase with no vast active location). The engine decided every number (`mountHolder`, `needsAttackers`, `mustTravelNonVast`);
// nothing here changes one. Empty in any other scenario. Pure, so a test reads it.
import { inPlay, flagged, heldAmount } from "../../../rules/core/state.ts";
import { printedOf } from "../../../rules/core/printed.ts";
import type { ReduceContext, ScenarioState } from "../../../rules/engine/reduce.ts";
import { attackersNow } from "../../../rules/families/eorl/attackers.ts";
import { guardOfMount, mountHolder, mountObjectives } from "../../../rules/families/eorl/mount-held.ts";
import { isVast } from "../../../rules/families/eorl/vast.ts";

import type { TableDial } from "../dials.ts";
import { ENDS_TRAVEL, attackersRuleNote, attackersShortResult, MOUNT_ON_ENEMY_WORDS, attackersDetail, attackersPill, attackersSpeech, forcedTravelNote, forcedTravelReason, guardedLine, heldLine, looseLine, mountsDiscWords, mountsLimitWords, mountsLines, noVastShort, noVastWords, roundEndLine, stolenWords } from "./mounts-words.ts";

const SCENARIO = "the-horse-lords-ire";
const STAGE_1 = "300091";
const STAGE_2 = "300092";
const STAGE_3 = "300093";
// The Mounts each stage's B side needs before it can be defeated (300091:B:1, 300092:B:2).
const NEED: Readonly<Record<string, number>> = { [STAGE_1]: 2, [STAGE_2]: 3 };

/** Whether the game is The Horse Lord's Ire: every piece below is empty in any other game. */
export const live = (game: ScenarioState): boolean => game.scenarioId === SCENARIO;

const currentStage = (game: ScenarioState) => (game.questStage ? game.cards[game.questStage] : undefined);

/** The Mounts in play split by who holds them: a hero (controlled), the enemy or location that guards it, or nobody (unclaimed in the staging area). */
function tally(game: ScenarioState, ctx: ReduceContext) {
  const held: { id: string; hero: string; seat: number }[] = [];
  const guarded: { id: string; guard: string }[] = [];
  const loose: string[] = [];
  for (const id of mountObjectives(game, ctx)) {
    const seat = mountHolder(game, id);
    const card = game.cards[id];
    if (seat != null && card?.host != null) held.push({ id, hero: card.host, seat });
    else {
      const guard = guardOfMount(game, id);
      if (guard != null) guarded.push({ id, guard });
      else loose.push(id);
    }
  }
  return { held, guarded, loose };
}

/** The Mounts dial: the Mounts the players control, with the need of stage 1B and 2B as its goal. Empty in any other scenario and before the Mounts are in play. */
export function mountsDials(game: ScenarioState, ctx: ReduceContext, nameOf: (code: string) => string): readonly TableDial[] {
  if (!live(game)) return [];
  const { held, guarded, loose } = tally(game, ctx);
  if (held.length + guarded.length + loose.length === 0) return [];
  const stage = currentStage(game);
  const need = stage?.face === "B" ? (NEED[stage.code] ?? null) : null;
  const stageName = stage ? nameOf(stage.code) : null;
  const uncontrolled = guarded.length + loose.length;
  const name = (id: string) => nameOf(game.cards[id]?.code ?? id);
  // A Mount held by an enemy loses the game on stage 3B at once; Stolen Steeds charges threat at the end of the round for every Mount no player controls.
  const loses = stage?.code === STAGE_3 && stage.face === "B" && guarded.length > 0;
  const costs = flagged(game, "table", "claimsMounts") && uncontrolled > 0;
  const warning = loses ? { level: "critical" as const, words: MOUNT_ON_ENEMY_WORDS } : costs ? { level: "near" as const, words: stolenWords(uncontrolled) } : null;
  const lines = mountsLines(held.length, uncontrolled, stageName, need);
  const lists = [
    ...(warning ? [{ heading: "Warning", lines: [warning.words] }] : []),
    ...held.map((one) => ({ heading: name(one.id), lines: [heldLine(name(one.hero), game.seatCount > 1 ? `Player ${one.seat + 1}` : null)] })),
    ...loose.map((id) => ({ heading: name(id), lines: [looseLine] })),
    ...guarded.map((one) => ({ heading: name(one.id), lines: [guardedLine(name(one.guard))] })),
    ...(flagged(game, "table", "claimsMounts") ? [{ heading: "End of the round", lines: [roundEndLine(held.length, uncontrolled)] }] : []),
  ];
  return [
    {
      id: "mounts",
      testID: "mounts-held",
      label: "Mounts",
      name: need != null ? `Mounts, ${held.length} of ${need} needed` : "Mounts",
      value: held.length,
      ...(need != null && stageName != null ? { limit: need, goal: true as const, word: mountsDiscWords(held.length, need), limitWords: mountsLimitWords(stageName, need) } : {}),
      ...(warning ? { warn: warning } : {}),
      note: [...lines, ...(warning ? [warning.words] : [])].join(". "),
      lists,
      said: `${[...lines, ...(warning ? [warning.words] : [])].join(". ")}.`,
    },
  ];
}

/** The characters attacking the enemy now, and the number it needs, or null for a card that holds no such flag. */
function attackersOf(game: ScenarioState, cardId: string): { now: number; need: number } | null {
  if (!live(game)) return null;
  const need = heldAmount(game, cardId, "needsAttackers");
  if (need <= 0) return null;
  return { now: attackersNow(game, cardId), need };
}

/** The result line of a player attack on a card that needs more attackers than are picked or declared (300041:A:1), or null: the attackers in play against the characters it needs. */
export function attackersShortLine(game: ScenarioState, enemyId: string, attackerIds: readonly string[], name: string): string | null {
  if (!live(game)) return null;
  const need = heldAmount(game, enemyId, "needsAttackers");
  const now = attackerIds.filter((id) => inPlay(game.cards[id]?.zone ?? "removed")).length;
  return need > 0 && now < need ? attackersShortResult(name, now, need) : null;
}

/** The rule of the attack sheet on a card that needs attackers, or null. */
export function attackersSheetNote(game: ScenarioState, enemyId: string): string | null {
  const need = live(game) ? heldAmount(game, enemyId, "needsAttackers") : 0;
  return need > 0 ? attackersRuleNote(need) : null;
}

/** The pill on Orc Battalion: "Atk 1/3", the characters attacking it against the 3 it needs to take combat damage. Null for any other card and in any other scenario. */
export function attackersMark(game: ScenarioState, cardId: string): { word: string; speech: string } | null {
  const found = attackersOf(game, cardId);
  return found ? { word: attackersPill(found.now, found.need), speech: attackersSpeech(found.now, found.need) } : null;
}

/** The line in Orc Battalion's preview: why an attack by fewer characters does nothing. Null for any other card. */
export function attackersLine(game: ScenarioState, cardId: string): string | null {
  const found = attackersOf(game, cardId);
  return found ? attackersDetail(found.now, found.need) : null;
}

/** The names of the cards in play with the card's code among `codes`, as a sentence list. */
const namesOf = (game: ScenarioState, codes: readonly string[], name: (id: string) => string): string =>
  Object.values(game.cards)
    .filter((card) => inPlay(card.zone) && codes.includes(card.code))
    .map((card) => name(card.id))
    .join(" and ");

/** The note of the travel choice while the Hovel or the Lodge is in play: a vast location cannot be chosen. Null otherwise. */
export function forcedTravelWords(game: ScenarioState, name: (id: string) => string): string | null {
  if (!live(game) || !flagged(game, "table", "mustTravelNonVast")) return null;
  return forcedTravelNote(namesOf(game, ["300081", "300082"], name));
}

/** Why a vast location is no choice of the travel: the card that forces the players to a non-vast location, or null. */
export function forcedTravelReasonOf(game: ScenarioState, ctx: ReduceContext, locationId: string, name: (id: string) => string): string | null {
  if (!live(game) || !flagged(game, "table", "mustTravelNonVast") || !isVast(game, locationId, ctx)) return null;
  return forcedTravelReason(namesOf(game, ["300081", "300082"], name));
}

/** The cards of the four Rohan locations in play that take effect at the end of the travel phase when no vast location is active. */
const endsTravel = (game: ScenarioState, ctx: ReduceContext) => Object.values(game.cards).filter((card) => inPlay(card.zone) && ENDS_TRAVEL[card.code] != null && printedOf(ctx.cards, card.code).type === "location");

/** Whether the travel phase ends with no vast active location: `target` is the location the players would travel to (null: they do not travel). */
const noVastAfter = (game: ScenarioState, ctx: ReduceContext, target: string | null): boolean => {
  const after = target ?? game.activeLocation;
  return live(game) && !(after != null && isVast(game, after, ctx));
};

/**
 * The warning of a travel choice: with the four Rohan locations in play, ending the travel phase with no vast active location takes their Forced effects.
 * Null when a vast location would be active, no such location is in play, or in any other scenario.
 */
export function noVastWarning(game: ScenarioState, ctx: ReduceContext, target: string | null, name: (id: string) => string): string | null {
  const cards = noVastAfter(game, ctx, target) ? endsTravel(game, ctx) : [];
  return cards.length > 0 ? noVastWords(cards.map((card) => `${name(card.id)}: ${ENDS_TRAVEL[card.code]}`)) : null;
}

/** The short warning the Travel readout adds to its result for the picked location (null: none picked yet). Null when nothing is due. */
export function noVastShortWarning(game: ScenarioState, ctx: ReduceContext, target: string | null): string | null {
  const cards = noVastAfter(game, ctx, target) ? endsTravel(game, ctx) : [];
  return cards.length > 0 ? noVastShort(cards.length) : null;
}
