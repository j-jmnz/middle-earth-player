// Rules: alep.the-mirror-of-galadriel-easy-mode (data/rules/entries.json); ledger lines 506068:A:1, 506068:A:2.
// Easy Mode is a card: the app's Easy difficulty attaches 506068 to Siege of Middle-earth at Setup, any other game removes it, and `mirror.is easy` reads the card in play.
import { describe, expect, it } from "vitest";

import { flagged } from "../../../core/state.ts";
import type { ScenarioState } from "../../../core/state.ts";
import { syncConstants } from "../../../interpret/constants.ts";
import { idOf, resolveRecords, tableFromLayout } from "../../../../../test/harness/scene-kit.ts";
import { removeUnchosen } from "./setup.ts";
import { mirrorOf } from "./types.ts";

const table = () => tableFromLayout("the-mirror-of-galadriel", { seats: 1, phase: "Quest", staging: ["505019"], deck: ["506068", "f0"] });
const dealt = (state: ScenarioState, easy: boolean): ScenarioState => ({ ...state, mirror: { ...mirrorOf(state), ...(easy ? { easy: true as const } : {}) } });

describe("506068 Easy Mode (A:1)", () => {
  it("is removed from the game in a game that is not Easy", () => {
    const made = table();
    const id = idOf(made.state, "506068");
    expect(removeUnchosen(dealt(made.state, false), made.ctx).cards[id]?.zone).toBe("removed");
    expect(removeUnchosen(dealt(made.state, true), made.ctx).cards[id]?.zone).toBe("encounterDeck");
  });

  it("attaches to Siege of Middle-earth when its Setup resolves, and the table plays easy mode from the card in play", () => {
    const made = table();
    const start = dealt(made.state, true);
    expect(flagged(syncConstants(start, made.ctx), "table", "easyMode")).toBe(false);
    const run = resolveRecords(start, made.ctx, "506068", "setup", idOf(start, "506068"));
    const card = run.state.cards[idOf(run.state, "506068")];
    expect(card?.host).toBe(idOf(run.state, "505019"));
    expect(flagged(syncConstants(run.state, made.ctx), "table", "easyMode")).toBe(true);
  });
});
