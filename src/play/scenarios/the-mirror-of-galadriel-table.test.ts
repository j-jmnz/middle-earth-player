// Rules: alep.faq-the-mirror-of-galadriel-decks, alep.the-mirror-of-galadriel-mirror-log, alep.faq-the-mirror-of-galadriel-the-one-ring, alep.the-mirror-of-galadriel-deserter (data/rules/entries.json); ledger lines 505019:A:1, 505019:A:2, 505005:B:1, 505044:A:2, 505057:A:1, 505058:A:2, 506087:B:2 (docs/scenarios/alep-standalone-scenarios/the-mirror-of-galadriel.md, Table).
// The table of The Mirror of Galadriel: the Waves, Boons and Ring dials, the second player's active location, the Ring-lord, Deserter and Turncoat pills and the faceup deck tops of Gandalf.
import { describe, expect, it } from "vitest";

import type { Layout } from "../../../test/harness/layout.ts";
import { tableFromLayout } from "../../../test/harness/scene-kit.ts";
import { updateCard } from "../../rules/core/state.ts";
import { deckTopFaceUp } from "../../rules/player/deck-play.ts";
import { mirrorMark } from "../cards/alep/mirror-mark.ts";
import { mirrorDials } from "../readouts/standalone-scenarios/mirror.ts";
import { zoneIds } from "../store/selectors.ts";

const WAVE_1 = ["505021", "505021", "505021"];
const table = (layout: Layout) => tableFromLayout("the-mirror-of-galadriel", { stage: "505007", ...layout }, { extra: ["01013"] });
const dialsOf = (made: ReturnType<typeof table>) => mirrorDials(made.state, made.ctx, (code) => made.ctx.cards.get(code)?.name ?? code);

describe("The Mirror of Galadriel's active locations (505019:A:1)", () => {
  it("draws the second player's active location beside the first player's", () => {
    const made = table({ seats: 2, active: "505045", mirror: { second: "505046" } });
    expect(made.state.widgets.secondActiveLocation).toBe(true);
    expect(zoneIds(made.state, "activeLocation", 0)).toHaveLength(1);
    expect(zoneIds(made.state, "secondActiveLocation", 0)).toHaveLength(1);
  });
});

describe("The Mirror of Galadriel's Waves dial (505019:A:2)", () => {
  it("counts the cards of the current wave deck and lists the three decks with the current one marked", () => {
    const made = table({ piles: { wave1Deck: WAVE_1, wave2Deck: ["505032"], villainDeck: ["505058"] }, mirror: { current: "wave1" } });
    const dial = dialsOf(made).find((one) => one.id === "mirror-waves")!;
    expect(dial).toMatchObject({ value: 3, label: "Waves" });
    expect(dial.lists?.[0]?.lines).toEqual(["Wave 1 deck: 3 cards (current)", "Wave 2 deck: 1 card", "Villain deck: 1 card"]);
    expect(dial.note).toContain("Wave 1 deck");
  });

  it("warns that the current deck is empty and reveals nothing", () => {
    const made = table({ piles: { wave1Deck: WAVE_1 }, mirror: { current: "wave1" } });
    const emptied = { ...made, state: { ...made.state, piles: { ...made.state.piles, wave1Deck: [] } } };
    const dial = dialsOf(emptied).find((one) => one.id === "mirror-waves")!;
    expect(dial.value).toBe(0);
    expect(dial.warn?.words).toContain("empty");
    expect(dial.note).toContain("reveals nothing");
  });

  it("shows no dial before a deck exists, and none in another scenario", () => {
    expect(dialsOf(table({}))).toEqual([]);
    expect(mirrorDials(tableFromLayout("passage-through-mirkwood", {}).state, tableFromLayout("passage-through-mirkwood", {}).ctx, (code) => code)).toEqual([]);
  });
});

describe("The Mirror of Galadriel's Boons dial (505005:B:1)", () => {
  it("reads B as the size of each player's Mirror log and lists each log with its copies", () => {
    const made = table({ seats: 2, mirror: { log: [["505011", "505011", "505010"], ["505009"]] } });
    const dial = dialsOf(made).find((one) => one.id === "mirror-boons")!;
    expect(dial.word, "both players' own counts, as the seat dials show each seat").toBe("3 · 1");
    expect(dial.note).toContain("Player 1 3, Player 2 1");
    expect(dial.lists?.[0]?.lines).toEqual(["Player 1: Drop of Miruvor x2, Chance Meeting", "Player 2: Ring-bound Soldiers"]);
  });

  it("puts the Ring dial first and the Boons dial last, so a short top bar scrolls the least urgent one out of view", () => {
    const made = table({ seats: 2, claimed: [{ code: "505044", by: "dh1" }], mirror: { log: [["505011"], []] } });
    const ids = dialsOf(made).map((one) => one.id);
    expect(ids[0]).toBe("mirror-ring");
    expect(ids.at(-1)).toBe("mirror-boons");
  });

  it("shows no dial while every log is empty", () => {
    expect(dialsOf(table({ mirror: { log: [[]] } })).some((one) => one.id === "mirror-boons")).toBe(false);
  });
});

describe("The Mirror of Galadriel's Ring dial and pills (505044:A:2, 505057:A:1, 505058:A:2)", () => {
  const made = table({ seats: 2, staging: ["505057", "505022"], claimed: [{ code: "505044", by: "dh1" }], mirror: {}, play: [{ code: "01013", seat: 0 }] });

  it("names the bearer, the Ring-lord player, the Ring's side and the Villain with the Commanders that shield it", () => {
    const dial = dialsOf(made).find((one) => one.id === "mirror-ring")!;
    expect(dial.word).toBe("Free");
    expect(dial.note).toContain("dh1");
    expect(dial.lists?.[0]?.lines).toEqual(["Bearer: dh1", "Ring-lord player: Player 1", "The One Ring: ready, Tempting side", expect.stringMatching(/^Villain: Sauron, 0 damage\. Commanders in play: Arûk Rhaín/)]);
  });

  it("puts the Ring-lord pill on the hero and the Deserter pill on a character with 1 printed Willpower", () => {
    const hero = mirrorMark(made.state, made.hero);
    expect(hero?.text).toBe("Ring-lord");
    const ally = Object.values(made.state.cards).find((card) => card.code === "01013")!;
    expect(mirrorMark(made.state, ally.id)?.text).toBe("Deserter");
    expect(mirrorMark(made.state, made.hero2)).toBeNull();
  });

  it("puts the Turncoat pill on a turned character and nothing on a card of another scenario", () => {
    const ally = Object.values(made.state.cards).find((card) => card.code === "01013")!;
    const turned = updateCard(made.state, ally.id, { code: "01013~turned" });
    expect(mirrorMark(turned, ally.id)?.text).toContain("Turncoat");
    const other = tableFromLayout("passage-through-mirkwood", {});
    expect(mirrorMark(other.state, other.hero)).toBeNull();
  });
});

describe("Gandalf's faceup deck tops (506087:B:2)", () => {
  it("plays with the top card faceup only after Gandalf shows his Villain side", () => {
    const down = table({ stage: "505008", deckOf: ["505011"] });
    expect(deckTopFaceUp(down.state, 0, down.ctx)).toBe(false);
    const up = table({ stage: "505008", deckOf: ["505011"], mirror: { topFaceup: true } });
    expect(deckTopFaceUp(up.state, 0, up.ctx)).toBe(true);
  });
});
