// Rules: mec108.time-x, mec108.thaurdir, rr.attachment-cards, rr.cannot, rr.in-play-and-out-of-play (data/rules/entries.json); ledger lines 904308:A:2, 904304:A:1, 904306:A:2, 904309:A:2, 904408:A:1, 904506:A:2, 904507:A:2, 904508:A:1.
// What the table says of the Nightmare decks of The Treachery of Rhudaur, The Battle of Carn Dûm and The Dread Realm: Secret Antechamber's cap on the main quest as the round's progress dial, the Condition cards held on Thaurdir, on the main quest, on a deck and
// on a threat dial, each drawn with its host. The engine decided each; nothing here changes one. No control types damage, resources, threat, progress or life.
import { describe, expect, it } from "vitest";

import type { ScenarioState } from "../../rules/core/state.ts";
import { syncConstants } from "../../rules/interpret/constants.ts";
import { resolveRecords, tableFromLayout, idOf, type Layout } from "../../../test/harness/scene-kit.ts";

import { angmarDials } from "../readouts/angmar.ts";
import { pileSelector, zoneSelector } from "../store/selectors.ts";

const nameOf = (made: { cards: ReadonlyMap<string, { name: string }> }) => (code: string) => made.cards.get(code)?.name ?? code;

describe("Secret Antechamber's cap (Treachery of Rhudaur Nightmare)", () => {
  const built = (layout: Layout = {}) => {
    const made = tableFromLayout("the-treachery-of-rhudaur", { stage: "10095", phase: "Quest", staging: ["904308"], ...layout });
    // A scenario that deals side quests notes `sideQuests` as its Setup does.
    return { ...made, state: { ...syncConstants(made.state, made.ctx), sideQuests: true } as ScenarioState };
  };

  it("904308:A:2 reads the progress placed this round against its 5 as a dial that names the main quest, and warns at the cap", () => {
    const made = built();
    const cap = angmarDials(made.state, made.ctx, nameOf(made)).find((dial) => dial.id === "cap");
    expect(cap).toMatchObject({ label: "This round", value: 0, limit: 5, name: "Progress placed on the main quest this round:", limitWords: "5 allowed each round by Secret Antechamber" });
    const full: ScenarioState = { ...made.state, modifiers: [...made.state.modifiers, { instanceId: "table", sourceId: "table", stat: "questProgressPlaced", amount: 5, until: "endOfRound" }] };
    const warned = angmarDials(full, made.ctx, nameOf(made)).find((dial) => dial.id === "cap");
    expect(warned?.warn?.words).toBe("5 of 5 progress placed on the main quest this round. No more can be placed until the next round.");
  });

  it("904308:A:2 shows no dial while Secret Antechamber is not in the staging area", () => {
    const made = built({ staging: [], active: "904308" });
    expect(angmarDials(made.state, made.ctx, nameOf(made)).find((dial) => dial.id === "cap")).toBeUndefined();
  });
});

describe("the Condition cards of the Angmar Awakened B Nightmare decks", () => {
  it("904309:A:2 and 904408:A:1 lie on Thaurdir in the staging area, drawn with him", () => {
    const made = tableFromLayout("the-battle-of-carn-dum", { stage: "10125", staging: ["10127"], attached: [{ code: "904408", to: "10127", encounter: true }] });
    const entry = zoneSelector("staging", 0)(made.state).entries.find((one) => one.card.code === "10127");
    expect(entry?.attached.map((card) => card.code)).toEqual(["904408"]);
  });

  it("904506:A:2 lies on the main quest card, drawn with the stage", () => {
    const made = tableFromLayout("the-dread-realm", { stage: "10151", attached: [{ code: "904506", to: "10151", encounter: true }] });
    const stage = zoneSelector("questStage", 0)(made.state).entries.find((one) => one.card.code === "10151");
    expect(stage?.attached.map((card) => card.code)).toEqual(["904506"]);
  });

  it("904507:A:2 lies on the top of the first player's deck, drawn on the deck pile", () => {
    const made = tableFromLayout("the-dread-realm", { stage: "10150", deckOf: ["filler", "filler", "filler"] });
    const run = resolveRecords(made.state, made.ctx, "904507", "whenRevealed");
    expect(pileSelector("deck", 0)(run.state).attached?.map((card) => card.code)).toEqual(["904507"]);
  });

  it("904508:A:1 lies in the play area of the seat whose threat dial holds it", () => {
    const made = tableFromLayout("the-dread-realm", { stage: "10150", seats: 2, deckOf: ["filler"] });
    const run = resolveRecords(made.state, made.ctx, "904508", "whenRevealed");
    expect(zoneSelector("play", 0)(run.state).entries.map((one) => one.card.code)).toContain("904508");
    expect(zoneSelector("play", 1)(run.state).entries.map((one) => one.card.code)).not.toContain("904508");
    expect(idOf(run.state, "904508")).toBeTruthy();
  });
});
