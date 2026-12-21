import { expect } from "vitest";

import type { Effect } from "../../../catalog/boundary.ts";
import { pileOf } from "../../../rules/core/piles.ts";
import type { ScenarioState } from "../../../rules/engine/reduce.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { resolveRecords, statOf, tableFromLayout } from "../../../../test/harness/scene-kit.ts";
import { loadCards } from "../../../../scripts/data/load-cards.ts";

// Test helper file. The Setup of each Wave objective (505021 to 505040, side A) and the hit points of the Commander enemies that print X (The Mirror of Galadriel, docs/scenarios/alep-standalone-scenarios/the-mirror-of-galadriel.md): the wave deck a Setup builds
// is the cards the printed words name, taken from the encounter sets of data/cards, less the cards it removes, sets aside or puts at the bottom.
const ID = "the-mirror-of-galadriel";
const CARDS = loadCards();

type Spec = {
  wave: "wave1Deck" | "wave2Deck";
  // The encounter sets searched, with every card (`all`) or the enemies only; or, for a list of named cards, `each`: name, set and number of copies.
  sets?: readonly string[];
  enemies?: true;
  each?: readonly (readonly [string, string, number])[];
  // The cards the Setup removes: the name, and the copies (all by default).
  remove?: readonly (readonly [string, number?])[];
  // The card set aside (name and set) and the one put under the deck, and the number of cards the printed words leave in the deck.
  aside?: readonly [string, string];
  bottom?: string;
  count: number;
};

const codesOf = (name: string, set: string): string => {
  const found = CARDS.find((card) => card.name === name && card.encounterSet === set);
  if (!found) throw new Error(`no card ${name} in ${set}`);
  return found.code;
};

function expectedDeck(spec: Spec): string[] {
  const copies = (code: string, n: number): string[] => Array.from({ length: n }, () => code);
  const base = spec.each
    ? spec.each.flatMap(([name, set, n]) => copies(codesOf(name, set), n))
    : (spec.sets ?? []).flatMap((set) => CARDS.filter((card) => card.encounterSet === set && (!spec.enemies || card.type === "enemy")).flatMap((card) => copies(card.code, card.quantity)));
  let deck = base;
  for (const [name, n] of spec.remove ?? []) {
    const code = CARDS.find((card) => card.name === name && deck.includes(card.code))?.code ?? "";
    let left = n ?? deck.length;
    deck = deck.filter((one) => one !== code || (left -= 1) < 0);
  }
  // The card put at the bottom stays in the deck.
  const aside = spec.aside ? codesOf(...spec.aside) : undefined;
  return aside ? deck.filter((code) => code !== aside).sort() : [...deck].sort();
}

// The Setup of the objective: the wave deck holds the cards, the set-aside card lies set aside, the objective itself lies set aside showing side B.
function setupCheck(effects: readonly Effect[], code: string, spec: Spec): void {
  const made = tableFromLayout(ID, {}, { effects });
  const done = resolveRecords(made.state, made.ctx, code, "setup");
  const state: ScenarioState = done.state;
  const deck = pileOf(state, spec.wave).map((id) => state.cards[id]?.code ?? "");
  const wanted = expectedDeck(spec);
  expect(wanted.length).toBe(spec.count);
  expect([...deck].sort()).toEqual(wanted);
  if (spec.aside) expect(Object.values(state.cards).filter((card) => card.zone === "setAside" && card.code === codesOf(...spec.aside!)).length).toBe(1);
  if (spec.bottom) expect(state.cards[pileOf(state, spec.wave).at(-1) ?? ""]?.code).toBe(CARDS.find((card) => card.name === spec.bottom)?.code);
  expect(state.cards[done.id]?.zone).toBe("setAside");
  expect(state.cards[done.id]?.face).toBe("B");
  // The other wave deck stays as it was.
  expect(pileOf(state, spec.wave === "wave1Deck" ? "wave2Deck" : "wave1Deck")).toEqual([]);
}

lineSpec("505021:A:1", "Mirkwood Foes: the 10 enemies of Dol Guldur Orcs and Spiders of Mirkwood less Ungoliant's Spawn, Chieftan Ufthak aside, make the Wave 1 deck", (e) => setupCheck(e, "505021", { wave: "wave1Deck", sets: ["Dol Guldur Orcs", "Spiders of Mirkwood"], enemies: true, remove: [["Ungoliant's Spawn"]], aside: ["Chieftan Ufthak", "Dol Guldur Orcs"], count: 8 }));
lineSpec("505022:A:1", "Plundering Goblins: the 8 enemies of the set make the Wave 1 deck", (e) => setupCheck(e, "505022", { wave: "wave1Deck", sets: ["Plundering Goblins"], enemies: true, count: 8 }));
lineSpec("505023:A:1", "Brigands: the encounter set makes the Wave 1 deck", (e) => setupCheck(e, "505023", { wave: "wave1Deck", sets: ["Brigands"], count: 8 }));
lineSpec("505024:A:1", "Ravaging Orcs: the encounter set makes the Wave 1 deck", (e) => setupCheck(e, "505024", { wave: "wave1Deck", sets: ["Ravaging Orcs"], count: 8 }));
lineSpec("505025:A:1", "Misty Mountain Orcs: the set less 2 Orc Hunting Party makes the Wave 1 deck", (e) => setupCheck(e, "505025", { wave: "wave1Deck", sets: ["Misty Mountain Orcs"], remove: [["Orc Hunting Party", 2]], count: 8 }));
lineSpec("505026:A:1", "Dunland Warriors: the encounter set makes the Wave 1 deck", (e) => setupCheck(e, "505026", { wave: "wave1Deck", sets: ["Dunland Warriors"], count: 9 }));
lineSpec("505027:A:1", "Harad Foes: 3 Umbar Sentry, 3 Southron Soldier and 3 Southron Archer make the Wave 1 deck", (e) => setupCheck(e, "505027", { wave: "wave1Deck", each: [["Umbar Sentry", "Escape from Umbar", 3], ["Southron Soldier", "Harad Soldiers", 3], ["Southron Archer", "Harad Soldiers", 3]], count: 9 }));
lineSpec("505028:A:1", "Wild Creatures: the encounter set makes the Wave 1 deck", (e) => setupCheck(e, "505028", { wave: "wave1Deck", sets: ["Wild Creatures"], count: 8 }));
lineSpec("505029:A:1", "Dunlending Warriors: the 9 enemies less Dunland Chieftain make the Wave 1 deck", (e) => setupCheck(e, "505029", { wave: "wave1Deck", sets: ["Dunlending Warriors"], enemies: true, aside: ["Dunland Chieftain", "Dunlending Warriors"], count: 8 }));
lineSpec("505030:A:1", "Orcs of Mordor: the encounter set makes the Wave 1 deck", (e) => setupCheck(e, "505030", { wave: "wave1Deck", sets: ["Orcs of Mordor"], count: 9 }));
lineSpec("505032:A:1", "Dunland Raiders: the encounter set makes the Wave 2 deck", (e) => setupCheck(e, "505032", { wave: "wave2Deck", sets: ["Dunland Raiders"], count: 9 }));
lineSpec("505033:A:1", "Angmar Orcs: the set less Orc Ambush makes the Wave 2 deck", (e) => setupCheck(e, "505033", { wave: "wave2Deck", sets: ["Angmar Orcs"], remove: [["Orc Ambush"]], count: 8 }));
lineSpec("505034:A:1", "Cursed Dead: the set less Seal the Tomb makes the Wave 2 deck", (e) => setupCheck(e, "505034", { wave: "wave2Deck", sets: ["Cursed Dead"], remove: [["Seal the Tomb"]], count: 9 }));
lineSpec("505035:A:1", "Corsair Raiders: the encounter set makes the Wave 2 deck and Captain Sahír is set aside", (e) => setupCheck(e, "505035", { wave: "wave2Deck", sets: ["Corsair Raiders"], aside: ["Captain Sahír", "The Stormcaller Elite"], count: 9 }));
lineSpec("505036:A:1", "Drowned Dead: the set less 1 Curse of the Downfallen makes the Wave 2 deck", (e) => setupCheck(e, "505036", { wave: "wave2Deck", sets: ["Drowned Dead"], remove: [["Curse of the Downfallen", 1]], count: 8 }));
lineSpec("505037:A:1", "Easterling Raiders: the set less Warriors of the East makes the Wave 2 deck", (e) => setupCheck(e, "505037", { wave: "wave2Deck", sets: ["Easterling Raiders"], remove: [["Warriors of the East"]], count: 10 }));
lineSpec("505038:A:1", "The Nazgûl: the set less 2 Power In Their Terror, The Witch-king aside, makes the Wave 2 deck", (e) => setupCheck(e, "505038", { wave: "wave2Deck", sets: ["The Nazgûl"], remove: [["Power In Their Terror", 2]], aside: ["The Witch-king", "The Nazgûl"], count: 8 }));
lineSpec("505039:A:1", "Uruk-hai Foes: 4 Soldier of Isengard, 3 Isengard Uruk and 3 Uruk-hai Fighter make the Wave 2 deck and Uglúk is set aside", (e) => setupCheck(e, "505039", { wave: "wave2Deck", each: [["Soldier of Isengard", "Helm's Deep", 4], ["Isengard Uruk", "Orcs of the White Hand", 3], ["Uruk-hai Fighter", "Orcs of the White Hand", 3]], aside: ["Uglúk", "The Uruk-hai"], count: 10 }));
lineSpec("505040:A:1", "Orc-host: the 8 enemies make the Wave 2 deck, Orc Battalion at its bottom", (e) => setupCheck(e, "505040", { wave: "wave2Deck", sets: ["Orc-host"], enemies: true, bottom: "Orc Battalion", count: 8 }));

// X is 3 plus 2 Per Player (Wave 1) or 6 plus 4 Per Player (Wave 2): the hit points of the Commander.
function hitPoints(effects: readonly Effect[], code: string, base: number, each: number): void {
  for (const seats of [1, 2] as const) {
    const made = tableFromLayout(ID, { seats, staging: [{ code, upgraded: true }] }, { effects });
    expect(statOf(made.state, made.cards, code, "hitPoints")).toBe(base + each * seats);
  }
}

lineSpec("505022:B:1", "Arûk Rhaín: X is 3 plus 2 Per Player", (e) => hitPoints(e, "505022", 3, 2));
lineSpec("505023:B:1", "Torsea Stanomir: X is 3 plus 2 Per Player", (e) => hitPoints(e, "505023", 3, 2));
lineSpec("505025:B:1", "Zaca, Hunter of Whispers: X is 3 plus 2 Per Player", (e) => hitPoints(e, "505025", 3, 2));
lineSpec("505026:B:1", "Tharu, Deer Clan Founder: X is 3 plus 2 Per Player", (e) => hitPoints(e, "505026", 3, 2));
lineSpec("505030:B:1", "Chieftain Shellûn: X is 3 plus 2 Per Player", (e) => hitPoints(e, "505030", 3, 2));
lineSpec("505032:B:1", "Chief Turch: X is 6 plus 4 Per Player", (e) => hitPoints(e, "505032", 6, 4));
lineSpec("505033:B:1", "Grípswatch the Flayer: X is 6 plus 4 Per Player", (e) => hitPoints(e, "505033", 6, 4));
lineSpec("505034:B:1", "Dreaded Gravelord: X is 6 plus 4 Per Player", (e) => hitPoints(e, "505034", 6, 4));
lineSpec("505036:B:1", "The Drowned King: X is 6 plus 4 Per Player", (e) => hitPoints(e, "505036", 6, 4));
lineSpec("505040:B:1", "Anzu, Horse-blood Drinker: X is 6 plus 4 Per Player", (e) => hitPoints(e, "505040", 6, 4));
