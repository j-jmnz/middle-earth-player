// Rules: rr.card-types, mec108.reanimated-dead (data/rules/entries.json); ledger lines 142083:A:1, 12125:A:3.
// The printed cards the engine derives from another card's, each under that card's code and a suffix: a fallen hero (an enemy), a Ship enemy taken as a Ship-objective and a Reanimated Dead. printed.ts reads them (printedOf) and re-exports the codes;
// the turncoat card is in turncoat-card.ts.
import { SIDE_B_SUFFIX, VILLAIN_SUFFIX } from "../../catalog/effect-index.ts";
import { definePrinted, type PrintedCard } from "./printed.ts";

// A hero that Fallen Into Evil (142083) made an enemy keeps its card with the code `<code>~enemy`: "Attached hero loses the hero card type and gains the enemy
// card type with Threat equal to its Willpower and engagement cost equal to its threat cost". The printed card is made from the hero's; its game text is blank.
export const FALLEN_SUFFIX = "~enemy";
const FALLEN = new WeakMap<PrintedCard, PrintedCard>();
// A Ship enemy that a player took control of as a Ship-objective (Corsair Skirmisher, 12125:A:3) keeps its card with the code `<code>~ship`: "It loses the Ship-Enemy card type and gains the Ship-Objective
// card type ... with Willpower equal to its Threat". The printed card is made from the enemy's: its Attack, Defense, hit points, Traits and keywords stay, its Threat and engagement cost go, and its game
// text is blank (the Response was for the enemy). The sea family turns the card back into the enemy when it leaves play (families/sea/skirmisher.ts).
export const SHIP_SUFFIX = "~ship";

// A player card reanimated (The Dread Realm, mec108.reanimated-dead) keeps its card with the code `<code>~dead`: it lies facedown and acts as an Undead enemy with 0 engagement cost, 2 Threat, 2 Attack, 2 Defense and 2 hit points, with no game text of its own. The
// engine puts the printed code back when the card leaves play, for its owner's discard pile (zones.ts moveCard). Only a card with this code is affected, so no other game reads it.
export const DEAD_SUFFIX = "~dead";
const DEAD = new WeakMap<PrintedCard, PrintedCard>();
// A Reanimated Dead made by The Mirror of Galadriel (Wraiths from the North, 506083:A:1) keeps its card with the code `<code>~wraith~dead` and counts as an Undead enemy with 1 Threat, 1 Attack, 1 Defense and 1 hit point.
export const WRAITH_SUFFIX = "~wraith";
const WRAITH = new WeakMap<PrintedCard, PrintedCard>();

/** Whether the code is that of a Reanimated Dead (a card turned facedown into an Undead enemy). */
export function isReanimatedCode(code: string): boolean {
  return code.endsWith(DEAD_SUFFIX);
}

/** The printed code of a card turned into a Reanimated Dead. The table never shows it (picture-key.ts keeps the suffix, so a facedown player card is never drawn as its face or named by it). */
export function reanimatedBase(code: string): string {
  return isReanimatedCode(code) ? code.slice(0, -DEAD_SUFFIX.length).replace(WRAITH_SUFFIX, "") : code;
}

function reanimatedOf(card: PrintedCard): PrintedCard {
  let made = DEAD.get(card);
  if (!made) {
    made = definePrinted({ code: card.code + DEAD_SUFFIX, name: "Reanimated Dead", type: "enemy", traits: ["Undead"], threat: 2, engagementCost: 0, attack: 2, defense: 2, health: 2 });
    DEAD.set(card, made);
  }
  return made;
}
function wraithOf(card: PrintedCard): PrintedCard {
  let made = WRAITH.get(card);
  if (!made) {
    made = definePrinted({ code: card.code + WRAITH_SUFFIX + DEAD_SUFFIX, name: "Wraith from the North", type: "enemy", traits: ["Undead"], threat: 1, engagementCost: 0, attack: 1, defense: 1, health: 1 });
    WRAITH.set(card, made);
  }
  return made;
}
const SHIPPED = new WeakMap<PrintedCard, PrintedCard>();

// The code of a ship-objective made from a Ship enemy, and the enemy's own code for it.
export function shipObjectiveCode(code: string): string {
  return code + SHIP_SUFFIX;
}
export function isShipObjectiveCode(code: string): boolean {
  return code.endsWith(SHIP_SUFFIX);
}

// The card's own code for the code of a derived card (a fallen hero, a Ship enemy taken as a Ship-objective or an enemy that holds turncoat), or the code itself.
export function fallenBase(code: string): string {
  return code.replace(/~(ship|enemy|turncoat|turned|villain|back)$/, "");
}

function shipObjectiveOf(enemy: PrintedCard): PrintedCard {
  let made = SHIPPED.get(enemy);
  if (!made) {
    made = definePrinted({
      code: shipObjectiveCode(enemy.code),
      name: enemy.name,
      type: "objective",
      ship: "objective",
      traits: enemy.traits,
      willpower: enemy.threat ?? 0,
      attack: enemy.attack,
      defense: enemy.defense,
      health: enemy.health,
      isUnique: false,
      encounterSet: enemy.encounterSet,
      keywords: { ...enemy.keywords, boarding: null },
    });
    SHIPPED.set(enemy, made);
  }
  return made;
}

function fallenOf(hero: PrintedCard): PrintedCard {
  let made = FALLEN.get(hero);
  if (!made) {
    made = definePrinted({
      code: hero.code + FALLEN_SUFFIX,
      name: hero.name,
      type: "enemy",
      traits: hero.traits,
      // An ally made an enemy prints no Threat for it (Secret Cultist, 21039:A:1): 0.
      threat: hero.type === "ally" ? 0 : (hero.willpower ?? 0),
      engagementCost: hero.threat ?? 0,
      attack: hero.attack,
      defense: hero.defense,
      health: hero.health,
      isUnique: hero.isUnique,
    });
    FALLEN.set(hero, made);
  }
  return made;
}

// A printed character that gained turncoat (The Mirror of Galadriel, alep.turncoat-characters) keeps its card with the code `<code>~turned`: it loses its card type and gains the enemy type, with Threat equal to its printed Willpower and an engagement cost of 0, its Attack, Defense, hit points and Traits kept and
// its text box blank. It engages its former controller and is that player's card again, in the owner's discard pile, when it leaves play (zones.ts moveCard).
export const TURNED_SUFFIX = "~turned";
const TURNED = new WeakMap<PrintedCard, PrintedCard>();

export function isTurnedCode(code: string): boolean {
  return code.endsWith(TURNED_SUFFIX);
}

function turnedOf(character: PrintedCard): PrintedCard {
  let made = TURNED.get(character);
  if (!made) {
    made = definePrinted({ code: character.code + TURNED_SUFFIX, name: character.name, type: "enemy", traits: character.traits, threat: character.willpower ?? 0, engagementCost: 0, attack: character.attack, defense: character.defense, health: character.health, isUnique: character.isUnique });
    TURNED.set(character, made);
  }
  return made;
}

/** The card a derived code names, made from the card table's base card, or undefined when the code is not a derived one the table can make. */
export function derivedPrinted(cards: ReadonlyMap<string, PrintedCard>, code: string): PrintedCard | undefined {
  const dead = isReanimatedCode(code) ? cards.get(reanimatedBase(code)) : undefined;
  if (dead) return code.endsWith(WRAITH_SUFFIX + DEAD_SUFFIX) ? wraithOf(dead) : reanimatedOf(dead);
  const enemy = code.endsWith(SHIP_SUFFIX) ? cards.get(fallenBase(code)) : undefined;
  if (enemy) return shipObjectiveOf(enemy);
  // A side B card that turned coat is side B still (side-b.ts).
  const turned = isTurnedCode(code) ? (cards.get(fallenBase(code)) ?? derivedPrinted(cards, fallenBase(code))) : undefined;
  if (turned) return turnedOf(turned);
  const sideB = code.endsWith(SIDE_B_SUFFIX) ? cards.get(fallenBase(code))?.flipped : undefined;
  if (sideB) return sideB;
  const villain = code.endsWith(VILLAIN_SUFFIX) ? cards.get(fallenBase(code))?.flipped : undefined;
  if (villain) return villain;
  const hero = code.endsWith(FALLEN_SUFFIX) ? cards.get(fallenBase(code)) : undefined;
  return hero ? fallenOf(hero) : undefined;
}
