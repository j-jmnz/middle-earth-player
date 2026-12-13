// The Middle-earth Map's pieces of the alep-standalone family (src/catalog/families/alep-standalone/regions.ts; the engine is src/rules/families/alep-standalone/regions/): templates for its verbs, the words of its conditions, pick filters and stat flags, and the notes a record on the map carries.
// The rules the map follows are in docs/scenarios/alep-standalone-scenarios/the-nine-are-abroad.md, Readings (the Nazgûl, the regions, the rumors).
import { amt, type ConditionTemplates, type Samples, type Templates } from "./family-kit.ts";
import { isObj, str, type Ctx, type Obj } from "./kit.ts";

const regionName = (code: unknown, ctx: Ctx): string => ctx.nameOf?.(str(code)) ?? str(code);

// The verbs of the map: a card whose own records use one is part of The Nine are Abroad's map rules.
const ownEffects = (ctx: Ctx): readonly Obj[] => (ctx.effects ?? []).filter((effect) => effect.cardCode === ctx.cardCode);
const MAP_VERBS = /"verb":"(PlaceOnRegion|PlaceRegionTokens|MoveCurrentRegion|InvestigateRumors|MoveRegionToken|RemoveRegionTokens)"/;
/** Whether one of the card's own records uses a verb of the map. */
export const onMap = (ctx: Ctx): boolean => ownEffects(ctx).some((effect) => MAP_VERBS.test(JSON.stringify(effect.instructions ?? null)));

const DIRECTION: Readonly<Record<string, string>> = { north: "north", south: "south", east: "east", west: "west", northeast: "north-east", southeast: "south-east", southwest: "south-west", northwest: "north-west" };
const directions = (value: unknown): string => (Array.isArray(value) ? value.map((entry) => DIRECTION[str(entry)] ?? str(entry)).join(" or ") : str(value));

// Where a PlaceOnRegion puts a card, said for the card's type: an enemy lies on a region only while it is in the staging area.
function placeWords(i: Obj, ctx: Ctx): string {
  const where = i.where;
  const enemy = ctx.cardType === "enemy";
  const lasting = enemy ? "; only while it is not engaged: it takes its place when its reveal starts and again each time it is back in the staging area, and an engaged enemy lies on no region" : "";
  if (where === "current") return `on the group's current region${enemy ? " (read when it is placed: the card does not follow the group when the group moves)" : ""}${lasting}`;
  if (where === "event") return "on the region the answered event names";
  if (isObj(where) && typeof where.code === "string") return `on the region ${regionName(where.code, ctx)}${lasting}`;
  if (isObj(where) && typeof where.trait === "string") return `on a ${where.trait} region with no copy of this card on it (a card with the same code); the first player chooses among them, and with none left the card lies on no region`;
  if (isObj(where) && Array.isArray(where.between)) return `on the border between ${where.between.map((code) => regionName(code, ctx)).join(" and ")} (on neither of them)`;
  if (isObj(where) && isObj(where.beside)) return `off the grid, on the ${str(where.beside.side)} side of ${regionName(where.beside.code, ctx)}`;
  return str(where);
}

export const ALEP_REGION_TEMPLATES: Templates = {
  AssembleMap: () => ({ text: "Setup: the ten set-aside Region cards form the Middle-earth Map, a grid of 3 columns by 4 rows (Blue Mountains, Arnor, Rhovanion; Harlindon, Eriador, Mirkwood; one gap, Enedwaith, Rohan; one gap, The Outlands, Gondor)", read: [] }),
  PlaceStartRegion: () => ({ text: "Setup: 1 progress token marks the group's current region, the region that shares a Trait with the most heroes (each hero counts once for a region, and a hero sharing no Trait counts for none); the first player chooses among a tie, among all the regions when no hero shares a Trait", read: [] }),
  PlaceOnRegion: (i, ctx) => ({ text: `${i.card === "picked" ? "the card last picked" : "this card"} is placed ${placeWords(i, ctx)}${i.track === true ? "; it is also noted as the Nazgûl enemy that entered play last (the one Chief of the Nine attaches to)" : ""}`, read: ["card", "where", "track"] }),
  PlaceRegionTokens: (i, ctx) => {
    const where = i.where;
    const place = where === "current" ? "the group's current region" : where === "event" ? "the region the answered event names" : isObj(where) && Array.isArray(where.oneOf) ? `a region the acting player chooses next to the current region, ${directions(where.oneOf)} of it (nothing at an edge of the map)` : isObj(where) ? `the region ${regionName(where.code, ctx)}` : str(where);
    return { text: `place ${str(i.amount)} resource token${i.amount === 1 ? "" : "s"} on ${place} (a third token on a region is announced: regionHoldsThree)`, read: ["amount", "where"] };
  },
  RemoveRegionTokens: (i) => ({ text: `remove ${i.amount === undefined ? "all the resource tokens" : `${str(i.amount)} resource token${i.amount === 1 ? "" : "s"}`} from ${i.on === "every" ? "every region" : i.on === "event" ? "the region the answered event names" : str(i.on)}`, read: ["amount", "on"] }),
  MoveRegionToken: () => ({ text: "move 1 resource token from the group's current region to a region north, east, south or west of it that the acting player chooses (nothing when the current region holds no token)", read: [] }),
  MoveCurrentRegion: (i) => ({
    text: isObj(i.to) ? `the first player moves the group, free, to any other ${str(i.to.trait)} region (the current region is left out; the move is announced: groupMoved)` : i.to === "any" ? "the first player may move the group, free, to any other region (the current region is left out; the first player may stay; the move is announced: groupMoved)" : `the first player moves the group, free, to ${str(i.to)}`,
    read: ["to"],
  }),
  InvestigateRumors: () => ({ text: "the group investigates rumors: with a ready character the players must begin, and each pass exhausts 1 ready character and discards the top X cards of the encounter deck, X being that character's highest of Willpower, Attack and Defense, setting aside the discarded cards that print a Rumor effect; the players may stop after any pass; the first player chooses 1 set-aside card, all of them are discarded and the chosen card's Rumor effect resolves for the first player (a card in play with a Forced effect on investigationBegins replaces all of this)", read: [] }),
  ResolveShadowEffect: (i) => ({
    text: `the shadow effect of ${i.of === "self" ? "this card" : i.of === "subject" ? "the card the answered event is about" : i.of === "picked" ? "the card last picked" : i.of === "witchKing" ? "the Witch-king" : str(i.of)} resolves outside an attack (an instruction that names the attacking enemy does nothing), with ${i.by === "eachPlayer" ? "each player in turn, the first player first, as the defending player" : i.by === "firstPlayer" ? "the first player as the defending player" : i.by === "actor" ? "the acting player as the defending player" : str(i.by)}; a card with no shadow effect resolves nothing`,
    read: ["of", "by"],
  }),
  RevealBottomOfDiscard: (i) => ({ text: `the acting player reveals the bottommost ${str(i.type)} in the encounter discard pile (the first put there) as an encounter card, with its When Revealed effects`, read: ["type"] }),
  AttachSetAsideToLastNazgul: (i, ctx) => ({ text: `the set-aside ${regionName(i.code, ctx)} attaches to the Nazgûl enemy that entered play last (a Nazgûl in play, by any route; with none in play it attaches to nothing)`, read: ["code"] }),
  DamageHostOfPicked: (i) => ({ text: `deal ${str(i.amount)} damage to the character the last picked attachment is attached to (nothing when it is attached to no card)`, read: ["amount"] }),
  MainQuestProgress: (i, ctx) => ({ text: `place ${amt(i.amount, ctx)} progress on the main quest card itself, bypassing the active locations (the locations on the current region take none of it)`, read: ["amount"] }),
};

export const ALEP_REGION_SAMPLES: Samples = {
  AssembleMap: [{ verb: "AssembleMap" }],
  PlaceStartRegion: [{ verb: "PlaceStartRegion" }],
  PlaceOnRegion: [
    { verb: "PlaceOnRegion", where: "current" },
    { verb: "PlaceOnRegion", card: "picked", where: "event", track: true },
    { verb: "PlaceOnRegion", where: { code: "501005" } },
    { verb: "PlaceOnRegion", where: { trait: "River" } },
    { verb: "PlaceOnRegion", where: { between: ["501005", "501006"] } },
    { verb: "PlaceOnRegion", where: { beside: { code: "501001", side: "west" } } },
  ],
  PlaceRegionTokens: [
    { verb: "PlaceRegionTokens", amount: 1, where: "current" },
    { verb: "PlaceRegionTokens", amount: 2, where: { oneOf: ["east", "west"] } },
    { verb: "PlaceRegionTokens", amount: 1, where: { code: "501006" } },
  ],
  RemoveRegionTokens: [{ verb: "RemoveRegionTokens", amount: 3, on: "event" }, { verb: "RemoveRegionTokens", on: "every" }],
  MoveRegionToken: [{ verb: "MoveRegionToken" }],
  MoveCurrentRegion: [{ verb: "MoveCurrentRegion", to: "any" }, { verb: "MoveCurrentRegion", to: { trait: "Coastland" } }],
  InvestigateRumors: [{ verb: "InvestigateRumors" }],
  ResolveShadowEffect: [{ verb: "ResolveShadowEffect", of: "self", by: "actor" }, { verb: "ResolveShadowEffect", of: "witchKing", by: "eachPlayer" }, { verb: "ResolveShadowEffect", of: "subject", by: "firstPlayer" }],
  RevealBottomOfDiscard: [{ verb: "RevealBottomOfDiscard", type: "location" }],
  AttachSetAsideToLastNazgul: [{ verb: "AttachSetAsideToLastNazgul", code: "501013" }],
  DamageHostOfPicked: [{ verb: "DamageHostOfPicked", amount: 1 }],
  MainQuestProgress: [{ verb: "MainQuestProgress", amount: 3 }],
};

// The two regions a `movedBetween` card lies between: read from the card's own PlaceOnRegion record.
function bordersOf(ctx: Ctx): string {
  for (const effect of ownEffects(ctx)) {
    for (const step of Array.isArray(effect.instructions) ? effect.instructions : []) {
      if (isObj(step) && step.verb === "PlaceOnRegion" && isObj(step.where) && Array.isArray(step.where.between)) return step.where.between.map((code) => regionName(code, ctx)).join(" and ");
    }
  }
  return "the two regions this card lies between";
}

export const ALEP_REGION_CONDITIONS: ConditionTemplates = {
  currentRegionIs: (c, ctx) => ({ text: `the group's current region ${typeof c.code === "string" ? `is ${regionName(c.code, ctx)}` : `has the Trait ${str(c.trait)}`}`, read: ["code", "trait"] }),
  movedBetween: (_c, ctx) => ({ text: `the move the event announces was between ${bordersOf(ctx)}, in either direction`, read: [] }),
  regionHasToken: () => ({ text: "the group's current region holds at least 1 resource token", read: [] }),
  mapEasy: () => ({ text: "the map is on Easy mode", read: [] }),
  shadowEffectDealt: () => ({ text: "this enemy was dealt a shadow card with a shadow effect this round (a card with no shadow effect is blank)", read: [] }),
};

export const ALEP_REGION_CONDITION_SAMPLES: Samples = {
  currentRegionIs: [{ kind: "currentRegionIs", code: "501005" }, { kind: "currentRegionIs", trait: "River" }],
  movedBetween: [{ kind: "movedBetween" }],
  regionHasToken: [{ kind: "regionHasToken" }],
  mapEasy: [{ kind: "mapEasy" }],
  shadowEffectDealt: [{ kind: "shadowEffectDealt" }],
};

export const ALEP_REGION_STAT_NOTES: Readonly<Record<string, string>> = {
  nazgulImmuneAnywhere: " (Nazgûl enemies are immune to player card effects in every zone: the encounter deck and its discard pile too)",
  blackSpeechUncancelable: " (no Response cancels the effects of a Black Speech card)",
};

// Who acts in the Rumor effects and the replacement of an investigation: the first player, since the group investigates for the first player.
export function regionActorNote(effect: Obj, ctx: Ctx): string {
  if (effect.trigger === "rumorChosen" || effect.trigger === "investigationBegins") return "the acting player is the first player (the investigation runs for the first player: the effect names no other player)";
  if (effect.trigger === "leftPlay" && ctx.cardType === "location" && onMap(ctx)) return "the acting player is the first player (a location leaving play names no player, so its Forced effect answers to the first player)";
  return "";
}

// A line of what a record does on the map that its own steps do not say.
export function regionNote(effect: Obj, ctx: Ctx): string {
  const json = JSON.stringify(effect.instructions ?? null);
  if (effect.timing === "shadow" && json.includes('"verb":"EngageShadowCard"') && onMap(ctx)) return "the shadow card is put into play engaged with the defending player (the player the attack is against), not in the staging area; engaged, it lies on no region";
  if (json.includes('"verb":"ImmediateAttackBy"') && onMap(ctx)) return "an enemy that lies in the staging area but is considered engaged with the actor (a Nazgûl) counts as engaged with the actor: it makes the additional attack from there";
  if (json.includes('"notTraits":["Nazgûl"]') && json.includes('"engaged":"other"') && json.includes('"engaged":"you"') && onMap(ctx)) return "a Nazgûl in the staging area is considered engaged with each player, but takes the damage once: the first step reaches it as engaged with the chosen player, the second leaves Nazgûl out";
  return "";
}
