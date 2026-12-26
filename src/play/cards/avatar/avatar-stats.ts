// Rules: rr.modifiers, rr.exhausted, hob.unconscious-characters, rr.attachment-cards (data/rules/entries.json).
//
// What an avatar on the table shows for a card in play (docs/design-system-table.md, Avatars): the frame it takes, its
// portrait, its sphere, each stat with the printed value and the current one, and the marks the badges draw (hit points,
// resources, progress, engagement cost, the attachments). A pure read of the state, worked out once per state object; the
// numbers are the engine's (modifiedStat, as cardEffects reads them), nothing here adds one up. The table slot stays geometry.
import { memoOf, type StateMemo } from "../../../rules/interpret/constant-records.ts";
import { modifiedStat, printedStat } from "../../../rules/core/keywords.ts";
import { isLocationCard, printedOf, type PrintedCard } from "../../../rules/core/printed.ts";
import { engagementCostOf, questPointsOf, questStatOf } from "../../../rules/quest/quest.ts";
import { committedInStaging } from "../../../rules/families/pelargir/committed.ts";
import type { ReduceContext } from "../../../rules/engine/reduce.ts";
import { inPlay, type ScenarioState } from "../../../rules/core/state.ts";
import { shadowCards } from "../../../rules/core/zones.ts";
import { portraitOf, type Portrait } from "../../../ui/art/portrait.ts";
import { willowMark } from "../../readouts/fell-summer/oldforest.ts";
import { consideredChip } from "../../readouts/haradrim/serpent.ts";

/** The kind of piece a card in play is. */
export type AvatarCardKind = "hero" | "ally" | "enemy" | "location" | "objective";

/** The master a card's frame is drawn from, tinted by kind (an objective takes the master of the card it plays as). */
export type AvatarMaster = "hero" | "ally" | "enemy" | "location" | "objectiveHero" | "objectiveAlly" | "objectiveLocation";

export type AvatarStatName = "willpower" | "attack" | "defense" | "threat" | "questPoints";

/** A shown number: the printed value and the one now, so the strip colours a changed one good or danger. */
export type AvatarStat = { stat: AvatarStatName; printed: number; current: number };

/** An attachment on the card: its sphere's colour, or the danger colour when `encounter`. */
export type AvatarAttachment = { id: string; code: string; sphere: PrintedCard["sphere"]; encounter: boolean };

export type AvatarStats = {
  kind: AvatarCardKind;
  master: AvatarMaster;
  /** The portrait's layout, region and focus; null for a card no avatar draws. */
  portrait: Portrait | null;
  sphere: PrintedCard["sphere"];
  /** The numbers the strip shows, in order: willpower, attack, defense on a character; threat, attack, defense on an enemy; threat, quest points on a location. A stat the card does not print is absent. */
  stats: readonly AvatarStat[];
  /** Hit points: the printed number, the maximum now, the damage on the card and what is left. Null on a card with none. */
  hitPoints: { printed: number; current: number; damage: number; left: number } | null;
  /** A hero shows its resources always (0 too); an ally or enemy never; an objective only when it holds some. */
  resources: number | null;
  /** Progress on a location or an objective that prints quest points: shown only above 0, or on the active location. */
  progress: number | null;
  /** The quest points of the active location, which its progress badge reads against ("3/4"); null elsewhere. Its strip then holds no quest points number. */
  questPointsTotal: number | null;
  /** The enemy's engagement cost, only while it is in the staging area (a location that is also an enemy shows it wherever it lies). */
  engagementCost: { printed: number; current: number } | null;
  /** The stat the quest counts for a committed character (willpower unless the quest says otherwise). */
  commitStat: "willpower" | "attack" | "defense";
  committed: boolean;
  exhausted: boolean;
  unconscious: boolean;
  /** The active location (either one). */
  active: boolean;
  attachments: readonly AvatarAttachment[];
  /** The face-down shadow cards dealt to the card: the disc at its lower left counts them. */
  shadows: number;
  /** Fell Summer's small badges, top to bottom: Old Man Willow's held allies ("1 held") and the chip of a card considered engaged ("Engaged"); absent with none. */
  badges?: readonly string[];
  /** A location that is also an enemy (Secrets of the Old Forest): an enemy's frame and numbers, a location's picture, and its "progress/quest points" where an enemy's hit points stand. */
  alsoLocation?: true;
};

const AVATARS: StateMemo<Map<string, AvatarStats | null>> = new WeakMap();

/** The avatar numbers of one card in play, or null for a card out of play, face down or of a kind no avatar draws. */
export function avatarStats(game: ScenarioState, ctx: ReduceContext, cardId: string): AvatarStats | null {
  const known = memoOf(AVATARS, game, ctx, () => new Map<string, AvatarStats | null>());
  if (known.has(cardId)) return known.get(cardId) ?? null;
  const built = statsOfCard(game, ctx, cardId);
  known.set(cardId, built);
  return built;
}

function kindOf(card: ScenarioState["cards"][string], printed: PrintedCard): AvatarCardKind | null {
  if (card.zone === "heroes") return "hero";
  if (printed.alsoLocation) return "enemy";
  if (isLocationCard(printed)) return printed.type === "location" ? "location" : "objective";
  switch (printed.type) {
    case "hero":
    case "ally":
    case "enemy":
    case "location":
    case "objective":
      return printed.type;
    default:
      return null;
  }
}

// An objective plays as the card it prints: a hero, an ally (it prints hit points), a location, or none of them.
function masterOf(kind: AvatarCardKind, printed: PrintedCard): AvatarMaster {
  if (kind !== "objective") return kind;
  if (printed.objectiveLocation) return "objectiveLocation";
  if (printed.typeName === "Objective Hero") return "objectiveHero";
  return printed.health != null || printed.back?.typeName === "Objective Ally" ? "objectiveAlly" : "objectiveLocation";
}

// The data type the portrait crop is keyed by: a ship is cut from its own printed layout, and a location that is also an enemy from the location's, which it is printed on (307081:A:1).
function portraitType(printed: PrintedCard): string {
  if (printed.alsoLocation) return "location";
  return printed.ship === "enemy" ? "ship-enemy" : printed.ship === "objective" ? "ship-objective" : printed.type;
}

// The marks a full card wears as pills that a portrait has no room to draw on its picture: Secrets of the Old Forest's, and the chip Sundown on the Shire gives Packleader and Bloodfeather (docs/design-system-table.md, Avatars).
function badgesOf(game: ScenarioState, ctx: ReduceContext, cardId: string, also: boolean): string[] {
  if (!also && game.scenarioId !== "sundown-on-the-shire") return [];
  return [willowMark(game, ctx, cardId)?.text, consideredChip(game, cardId)?.chip].filter((text): text is string => text != null);
}

const CHARACTER: readonly AvatarStatName[] = ["willpower", "attack", "defense"];
const ENEMY: readonly AvatarStatName[] = ["threat", "attack", "defense"];
const PLACE: readonly AvatarStatName[] = ["threat", "questPoints"];

/** The stats a card of the master shows, in order (`AvatarStats.stats`). */
export const statNamesOf = (master: AvatarMaster): readonly AvatarStatName[] => (master === "enemy" ? ENEMY : master === "location" || master === "objectiveLocation" ? PLACE : CHARACTER);

function statsOfCard(game: ScenarioState, ctx: ReduceContext, cardId: string): AvatarStats | null {
  const card = game.cards[cardId];
  if (!card || !inPlay(card.zone) || card.face === "down") return null;
  const printed = printedOf(ctx.cards, card.code);
  const kind = kindOf(card, printed);
  if (kind === null) return null;
  const master = masterOf(kind, printed);
  const shown = statNamesOf(master);
  const stats: AvatarStat[] = [];
  for (const stat of shown) {
    if (printed[stat] == null) continue;
    const base = printedStat(printed, stat, card.face);
    // The quest points a Lost Island's side prints no number for stay absent (questPointsOf).
    const current = stat === "questPoints" ? questPointsOf(game, card, ctx.cards) : modifiedStat(game, card, stat, ctx.cards);
    if (current == null) continue;
    stats.push({ stat, printed: base, current });
  }
  const health = printed.health == null ? null : printedStat(printed, "hitPoints", card.face);
  const hitPoints = health == null ? null : { printed: health, current: modifiedStat(game, card, "hitPoints", ctx.cards), damage: card.damage, left: Math.max(0, modifiedStat(game, card, "hitPoints", ctx.cards) - card.damage) };
  const also = printed.alsoLocation === true;
  const cost = (card.zone === "staging" || also) && kind === "enemy" ? engagementCostOf(game, card, ctx.cards) : null;
  const badges = badgesOf(game, ctx, cardId, also);
  const takesProgress = printed.questPoints != null || printed.questPointsX;
  const active = card.zone === "activeLocation" || card.zone === "secondActiveLocation";
  // The active location has one "progress/quest points" badge; any other card shows progress only once it holds some.
  const total = stats.find((one) => one.stat === "questPoints")?.current ?? null;
  const against = active && takesProgress && total != null;
  return {
    kind,
    master,
    portrait: portraitOf(card.code, portraitType(printed)),
    sphere: printed.sphere,
    stats: against ? stats.filter((one) => one.stat !== "questPoints") : stats,
    hitPoints,
    resources: kind === "hero" ? card.resources : card.resources > 0 && kind === "objective" ? card.resources : null,
    progress: takesProgress && (card.progress > 0 || active || also) ? card.progress : null,
    questPointsTotal: also ? questPointsOf(game, card, ctx.cards) : against ? total : null,
    ...(also ? { alsoLocation: true as const } : {}),
    ...(badges.length > 0 ? { badges } : {}),
    engagementCost: cost == null ? null : { printed: printedStat(printed, "engagementCost", card.face), current: cost },
    commitStat: questStatOf(game, cardId, ctx.cards),
    committed: card.committed || committedInStaging(game, cardId),
    exhausted: card.exhausted && card.unconscious !== true,
    unconscious: card.unconscious === true,
    active,
    shadows: shadowCards(card).filter((id) => game.cards[id]?.face === "down").length,
    attachments: card.attachments.flatMap((id) => {
      const held = game.cards[id];
      if (!held) return [];
      const attached = printedOf(ctx.cards, held.code);
      return [{ id, code: held.code, sphere: attached.sphere, encounter: attached.encounterSet != null && attached.encounterSet !== "" }];
    }),
  };
}
