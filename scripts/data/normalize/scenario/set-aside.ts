import type { Card } from "../../../../src/catalog/card-facts.ts";
import type { ScenarioDef } from "../../campaign-defs.ts";
import type { ProductDef } from "../../product-defs.ts";
import { clausesOf, type ParsedSetup } from "../setup-text.ts";
import type { Loaded } from "../setup-piles.ts";

// Cards a scenario's Setup sets aside that its DragnCards load list does not deal: they are added to both decks, set aside, so the pile checks see them.

// A card of an encounter set that a module objective's Setup searches for (The Mirror of Galadriel's Gondor and Sauron sets).
export const isModuleSet = (def: ScenarioDef, set: string, canon: (name: string) => string): boolean => (def.moduleSets ?? []).some((module) => canon(module) === canon(set));

type Context = {
  def: ScenarioDef;
  product: ProductDef;
  quest: ParsedSetup;
  cards: readonly Card[];
  byCode: ReadonlyMap<string, Card>;
  canon: (name: string) => string;
  keyOf: (code: string, pile: string) => string;
};

export function addSetAsideExtras({ def, product, quest, cards, byCode, canon, keyOf }: Context, normal: Loaded, easy: Loaded): void {
  // "Players prepare their fleet" deals all six ship-objectives of The Dream-chaser's Fleet (dcce.prepare-your-fleet), set aside until
  // the players choose; the load list holds the four of the original box, so each ship it lacks (by name) is added, in both decks.
  // (The Hunt for the Dreadnaught's fleet is its own six ship-objectives, which the load list holds.)
  if (product.home === "dream-chaser" && clausesOf(quest, "step").some((clause) => clause.step === "prepareFleet")) {
    const dealt = new Set([...normal.placements.keys()].map((key) => byCode.get(key.split("\u0000")[0] ?? "")?.name));
    for (const ship of cards.filter((card) => card.type === "ship-objective" && canon(card.encounterSet ?? "") === canon("The Dream-chaser's Fleet") && !dealt.has(card.name))) {
      normal.placements.set(keyOf(ship.code, "setAside"), 1);
      easy.placements.set(keyOf(ship.code, "setAside"), 1);
    }
  }
  // The encounter sets of the product that a module objective's Setup searches for: the load list does not deal them, so each card of them is set
  // aside, as many copies as the pack holds, in both decks.
  for (const card of cards.filter((item) => isModuleSet(def, item.encounterSet ?? "", canon))) {
    normal.placements.set(keyOf(card.code, "setAside"), card.quantity);
    easy.placements.set(keyOf(card.code, "setAside"), card.easyQuantity ?? card.quantity);
  }
  // Cards of another product that the scenario's rules deal (`addedCards`), in the pile each list names.
  for (const [pile, codes] of Object.entries(def.addedCards ?? {})) {
    for (const code of codes) {
      const card = byCode.get(code);
      if (!card) continue;
      normal.placements.set(keyOf(code, pile), card.quantity);
      easy.placements.set(keyOf(code, pile), card.easyQuantity ?? card.quantity);
    }
  }
}
