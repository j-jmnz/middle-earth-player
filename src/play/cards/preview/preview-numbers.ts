// Rules: rr.modifiers, rr.hit-points (data/rules/entries.json).
//
// A card in play's numbers now, for the long-press preview (preview-stats.tsx): the printed picture shows only the printed ones, and its effect lines only the changes, so the player would add them up (user request, 2026-12-26). The numbers
// are the engine's, read as a portrait's are (avatar-stats.ts); nothing here adds one up.
import type { ReduceContext } from "../../../rules/engine/reduce.ts";
import { heldBy } from "../../../rules/core/holder-classes.ts";
import { modifiedStat, printedStat } from "../../../rules/core/keywords.ts";
import { printedOf } from "../../../rules/core/printed.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";
import type { Words } from "../../../ui/words/index.ts";
import { questPointsOf } from "../../../rules/quest/quest.ts";
import { avatarStats, type AvatarStatName, statNamesOf } from "../avatar/avatar-stats.ts";
import type { BadgeStat } from "../card-effects.ts";

/** One number of the row: the one now and the printed one, null where the card prints X. `left` is a character's or an enemy's hit points less its damage. */
export type PreviewNumber = { stat: BadgeStat; now: number; printed: number | null; left?: number };

/** Up for a raised number, down for a lowered one, null for the printed one and for an X, which no effect changed. */
export const changeOf = (one: PreviewNumber): "up" | "down" | null => (one.printed == null || one.now === one.printed ? null : one.now > one.printed ? "up" : "down");

// A stat with no printed number is an X where the card's own record sets it (Stray Goblin's Attack, Amon Hen's Threat) or its keywords say so; any other is a dash, or is not on the card.
function xStat(game: ScenarioState, ctx: ReduceContext, cardId: string, stat: AvatarStatName): number | null {
  const card = game.cards[cardId];
  if (!card) return null;
  const printed = printedOf(ctx.cards, card.code);
  if (printed[stat] != null) return null;
  if (stat === "questPoints") return printed.questPointsX ? questPointsOf(game, card, ctx.cards) : null;
  const own = game.modifiers.some((modifier) => modifier.stat === stat && modifier.sourceId === cardId && heldBy(modifier, card, printed));
  return own ? modifiedStat(game, card, stat, ctx.cards) : null;
}

/** The numbers of a card in play in the order it prints them, or none for a card out of play, facedown or with no numbers (a quest stage and a side quest say their quest points on their strip). */
export function previewNumbers(game: ScenarioState, ctx: ReduceContext, cardId: string): PreviewNumber[] {
  const card = game.cards[cardId];
  const stats = avatarStats(game, ctx, cardId);
  if (!card || !stats) return [];
  const printed = printedOf(ctx.cards, card.code);
  const { engagementCost: cost, hitPoints, questPointsTotal: total } = stats;
  const row = statNamesOf(stats.master).flatMap((stat): PreviewNumber[] => {
    const known = stats.stats.find((one) => one.stat === stat);
    if (known) return [{ stat, now: known.current, printed: known.printed }];
    const x = xStat(game, ctx, cardId, stat);
    return x == null ? [] : [{ stat, now: x, printed: null }];
  });
  // The active location's quest points, which a portrait reads its progress against.
  const against = total != null && !row.some((one) => one.stat === "questPoints");
  return [
    ...(cost ? [{ stat: "engagementCost" as const, now: cost.current, printed: cost.printed }] : []),
    ...row,
    ...(against ? [{ stat: "questPoints" as const, now: total, printed: printed.questPoints == null ? null : printedStat(printed, "questPoints", card.face) }] : []),
    ...(hitPoints ? [{ stat: "hitPoints" as const, now: hitPoints.current, printed: printed.keywords.statsX ? null : hitPoints.printed, left: hitPoints.left }] : []),
  ];
}

/** The number as the row draws it: hit points as what is left of the maximum ("3/5"). */
export const numberText = (one: PreviewNumber): string => (one.left != null ? `${one.left}/${one.now}` : String(one.now));

const statWord = (stat: BadgeStat, w: Words): string =>
  ({ willpower: w.plStatWillpower, attack: w.plStatAttack, defense: w.plStatDefense, hitPoints: w.plStatHitPoints, threat: w.plStatThreat, questPoints: w.plStatQuestPoints, engagementCost: w.plStatEngagement })[stat];

const spokenNumber = (one: PreviewNumber, w: Words): string => (one.left != null ? w.cpStatLeft({ left: String(one.left), value: String(one.now) }) : String(one.now));

/** The row as a screen reader says it: "Willpower 4 (printed 2), Attack 3, Hit points 3 of 5". */
export const numbersSpeech = (numbers: readonly PreviewNumber[], w: Words): string =>
  numbers.map((one) => (changeOf(one) == null ? w.cpStat({ stat: statWord(one.stat, w), value: spokenNumber(one, w) }) : w.cpStatChanged({ stat: statWord(one.stat, w), value: spokenNumber(one, w), printed: String(one.printed) }))).join(", ");
