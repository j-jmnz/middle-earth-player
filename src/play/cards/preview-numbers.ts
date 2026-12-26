// Rules: rr.modifiers, rr.hit-points (data/rules/entries.json).
//
// A card in play's numbers now, for the long-press preview (preview-stats.tsx): the printed picture shows only the printed ones, and its effect lines only the changes, so the player would add them up (user request, 2026-12-26). The numbers
// are the engine's, read as a portrait's are (avatar-stats.ts); nothing here adds one up.
import type { ReduceContext } from "../../rules/engine/reduce.ts";
import { printedStat } from "../../rules/core/keywords.ts";
import { printedOf } from "../../rules/core/printed.ts";
import type { ScenarioState } from "../../rules/core/state.ts";
import type { Words } from "../../ui/words/index.ts";
import { avatarStats } from "./avatar/avatar-stats.ts";
import type { BadgeStat } from "./card-effects.ts";

/** One number of the row: the one now and the printed one. `left` is a character's or an enemy's hit points less its damage. */
export type PreviewNumber = { stat: BadgeStat; now: number; printed: number; left?: number };

/** The numbers of a card in play in the order it prints them, or none for a card out of play, facedown or with no numbers (a quest stage says its own in its title). */
export function previewNumbers(game: ScenarioState, ctx: ReduceContext, cardId: string): PreviewNumber[] {
  const card = game.cards[cardId];
  const stats = avatarStats(game, ctx, cardId);
  if (!card || !stats) return [];
  const { engagementCost: cost, hitPoints, questPointsTotal: total } = stats;
  return [
    ...(cost ? [{ stat: "engagementCost" as const, now: cost.current, printed: cost.printed }] : []),
    ...stats.stats.map((one) => ({ stat: one.stat, now: one.current, printed: one.printed })),
    // The active location's quest points, which a portrait reads its progress against.
    ...(total != null ? [{ stat: "questPoints" as const, now: total, printed: printedStat(printedOf(ctx.cards, card.code), "questPoints", card.face) }] : []),
    ...(hitPoints ? [{ stat: "hitPoints" as const, now: hitPoints.current, printed: hitPoints.printed, left: hitPoints.left }] : []),
  ];
}

/** The number as the row draws it: hit points as what is left of the maximum ("3/5"). */
export const numberText = (one: PreviewNumber): string => (one.left != null ? `${one.left}/${one.now}` : String(one.now));

const statWord = (stat: BadgeStat, w: Words): string =>
  ({ willpower: w.plStatWillpower, attack: w.plStatAttack, defense: w.plStatDefense, hitPoints: w.plStatHitPoints, threat: w.plStatThreat, questPoints: w.plStatQuestPoints, engagementCost: w.plStatEngagement })[stat];

/** The row as a screen reader says it: "Willpower 4 (printed 2), Attack 3, Hit points 3/5". */
export const numbersSpeech = (numbers: readonly PreviewNumber[], w: Words): string =>
  numbers.map((one) => (one.now === one.printed ? w.cpStat({ stat: statWord(one.stat, w), value: numberText(one) }) : w.cpStatChanged({ stat: statWord(one.stat, w), value: numberText(one), printed: String(one.printed) }))).join(", ");
