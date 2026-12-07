// Rules: ats.prowl, ats.villagers, rr.keywords, rr.blank, rr.sentinel, rr.ranged, rr.surge, dwd.ambush, mec109.indestructible, mec109.toughness, mec109.archery, mec113.phantom, alep.devoted, alep.vast, alep.looter-x (data/rules/entries.json).
//
// A card's keywords as they stand now, for the table's card preview: the printed ones, the ones a card effect gives (Sentinel, Ranged, Surge,
// Toughness, Archery, Immune, Phantom), and the printed ones an effect or a blank text box takes away. Every reading goes through the engine's own
// reader where it has one (hasKeyword, hasPhantom, indestructible, playerCardEffectCanChoose, heldAmount); this file only puts the answers in a list.
import { cardArchery } from "../../rules/combat/archery.ts";
import { isLostIsland } from "../../rules/families/uncharted/pick.ts";
import { hasSpectral } from "../../rules/families/attack/spectral.ts";
import { losesKeyword } from "../../rules/families/pelargir/stage-keyword.ts";
import { hasPhantom } from "../../rules/families/grey-company/phantom.ts";
import { hasKeyword, indestructible, playerCardEffectCanChoose, printedKeywordsBlank, toughnessOf } from "../../rules/core/keywords.ts";
import { printedOf } from "../../rules/core/printed.ts";
import type { ReduceContext, ScenarioState } from "../../rules/engine/reduce.ts";
import { flagged, heldAmount } from "../../rules/core/state.ts";

import { printsArcheryX, prowlValue } from "../readouts/against-the-shadow/druadan.ts";
import { villagersValue } from "../readouts/against-the-shadow/amon-din.ts";
import { underworldValue } from "../readouts/against-the-shadow/stewards-fear.ts";
import { KEYWORD_RULES, type KeywordKey } from "./keyword-rules.ts";

/** One keyword chip: its key in KEYWORD_RULES, the word with its value now ("Archery 2"), and whether an effect has taken it away (drawn struck through). */
export type CardKeyword = { key: KeywordKey; word: string; lost: boolean };

// Keywords with a printed flag or value and no reader of their own: shown while the text counts, struck through when the card lost its keywords.
const PRINTED_FLAGS = ["peril", "permanent", "battle", "siege", "sailing", "dire", "pass", "devoted", "vast"] as const;
const PRINTED_VALUES = ["hide", "secrecy", "boarding", "aflame", "burn"] as const;

/** The card's keywords now, in KEYWORD_RULES' order. Empty for a card that is not in the game. */
export function cardKeywords(game: ScenarioState, ctx: ReduceContext, cardId: string): CardKeyword[] {
  const instance = game.cards[cardId];
  if (!instance) return [];
  const printed = printedOf(ctx.cards, instance.code);
  const kw = printed.keywords;
  // A blank text box has none of its printed keywords unless a modifier keeps them (rr.blank); a card that lost its keywords has none of the printed ones.
  const usable = !printedKeywordsBlank(game, cardId, ctx.cards);
  const lostAll = flagged(game, cardId, "losesKeywords");
  const found = new Map<KeywordKey, CardKeyword>();
  const add = (key: KeywordKey, lost: boolean, value?: number) => {
    found.set(key, { key, word: value == null || value <= 0 ? KEYWORD_RULES[key].word : `${KEYWORD_RULES[key].word} ${value}`, lost });
  };
  // A printed keyword: drawn while the text counts, struck through when the card lost its keywords.
  const shown = (key: KeywordKey, has: boolean, value?: number) => {
    if (has && usable) add(key, lostAll, value);
  };

  for (const key of PRINTED_FLAGS) shown(key, kw[key] === true);
  // The Last Battle's own text takes its printed Siege away once the players hold 4 victory points (05076:B:3): the chip stays, struck through, beside the Battle it gains. The Cross-roads takes Captured!'s printed Battle away (06123:A:1).
  for (const key of ["siege", "battle"] as const) if (found.has(key) && losesKeyword(game, cardId, key)) add(key, true);
  // Battle or Siege a card effect gives the card (the last stage of Into Ithilien gains Siege, 05071:B:1): drawn like a printed one.
  for (const key of ["battle", "siege"] as const) if (!found.has(key) && flagged(game, cardId, key)) add(key, false);
  for (const key of PRINTED_VALUES) shown(key, (kw[key] ?? 0) > 0, kw[key] ?? undefined);
  // Uncharted is on the Lost Island side only (dcce.uncharted); the charted side of a double-sided location has none.
  shown("uncharted", isLostIsland(instance, ctx));
  shown("grapple", kw.grapple != null);
  // Looter 0 is a keyword too, so it is shown at 0 (alep.looter-x); a value-0 chip elsewhere hides its 0.
  if (kw.looter != null && usable) found.set("looter", { key: "looter", word: `${KEYWORD_RULES.looter.word} ${kw.looter}`, lost: lostAll });
  shown("doomed", (kw.doomed ?? 0) > 0, kw.doomed ?? undefined);
  shown("regenerate", (kw.regenerate ?? 0) > 0, kw.regenerate ?? undefined);
  shown("restricted", kw.restricted);

  if (heldAmount(game, cardId, "gainsSurge") > 0) add("surge", false);
  else shown("surge", kw.surge);
  // Ambush: printed, or given by a card (Goblin Gate, 04043:A:1).
  if (hasKeyword(game, cardId, "gainedAmbush", ctx.cards)) add("ambush", false);
  else shown("ambush", kw.ambush);

  // Sentinel and Ranged: the engine's reader says whether the card has it now; one the card prints and does not have now is struck through.
  for (const key of ["sentinel", "ranged"] as const) {
    const now = hasKeyword(game, cardId, key, ctx.cards);
    if (now && flagged(game, cardId, key)) add(key, false);
    else if (kw[key] && usable) add(key, lostAll || !now);
  }

  // A number a card effect adds to the printed one: Archery and Toughness show their sum.
  const { keyword, own } = cardArchery(game, ctx.cards, instance);
  const archery = keyword - (kw.archery ?? 0) + own;
  if (archery > 0) add("archery", false, (usable ? (kw.archery ?? 0) : 0) + archery);
  else shown("archery", (kw.archery ?? 0) > 0, kw.archery ?? undefined);
  const toughness = toughnessOf(game, cardId, printed) - (printed.type === "enemy" ? (kw.toughness ?? 0) : 0);
  if (toughness > 0) add("toughness", false, (usable ? (kw.toughness ?? 0) : 0) + toughness);
  else shown("toughness", (kw.toughness ?? 0) > 0, kw.toughness ?? undefined);

  // Pillage X: the printed number and what an effect adds to it (Belfalas Shipyard's Shadow, 40034:A:2).
  const pillage = (usable ? (kw.pillage ?? 0) : 0) + heldAmount(game, cardId, "pillage");
  if (pillage > 0) add("pillage", false, pillage);
  else shown("pillage", (kw.pillage ?? 0) > 0, kw.pillage ?? undefined);
  // Massive: an enemy that stays in the staging area, engaged with every player, which every player may attack (the Dreadnaught).
  if (flagged(game, cardId, "attackableEngagedWithAll")) add("massive", false);

  // Underworld X: the value its own record takes (06018:A:1 and the other four Underworld locations); none in any other scenario.
  const underworld = underworldValue(game, ctx, cardId);
  if (underworld > 0 && usable) add("underworld", lostAll, underworld);

  // Prowl X: the value its own record takes (06047, 06048, 06049, 06054); none in any other scenario. The Hunter's Archery X shows its number at 0 too, as it is printed (06048:A:1).
  const prowl = prowlValue(game, ctx, cardId);
  if (prowl > 0 && usable) add("prowl", lostAll, prowl);
  // Villagers X: the value its own record takes (the three locations that print it and stage 1B); none in any other scenario.
  const villagers = villagersValue(game, ctx, cardId);
  if (villagers > 0 && usable) add("villagers", lostAll, villagers);
  if (usable && printsArcheryX(game, ctx, instance.code) && archery <= 0) found.set("archery", { key: "archery", word: "Archery 0", lost: lostAll });

  // A card that prints no Indestructible but cannot leave play (Chief Turch) shows the words it prints, not a keyword it does not have.
  if (indestructible(game, cardId, printed)) add(!kw.indestructible && flagged(game, cardId, "cannotLeavePlay") ? "cannotLeave" : "indestructible", false);
  else shown("indestructible", kw.indestructible);
  if (!playerCardEffectCanChoose(printed, game, cardId)) add("immune", false);
  else shown("immune", kw.immuneToPlayerCardEffects);
  if (hasPhantom(game, cardId, ctx)) add("phantom", false);
  else if (kw.phantom && usable) add("phantom", true);
  if (kw.spectral && usable) add("spectral", lostAll || !hasSpectral(game, cardId, ctx.cards));

  return (Object.keys(KEYWORD_RULES) as KeywordKey[]).flatMap((key) => found.get(key) ?? []);
}
