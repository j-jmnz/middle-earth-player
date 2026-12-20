// Rules: alep.the-hobbit-quest-structure, alep.the-hobbit-stages, alep.the-hobbit-boons-area, alep.the-hobbit-letter-b (data/rules/entries.json); ledger lines 503001:A:1, 503001:B:2, 503024:A:1, 503024:A:2, 503024:B:3, 503002:A:1. The stage piles, the Adventure objective and the boons area of The Hobbit on the game.
import { beforeAll, describe, expect, it } from "vitest";

import { hobbitStart, hobbitWorld } from "../../../../../test/scenarios/alep-the-hobbit/game.ts";
import { codesIn, drive, finish, idsOf, send, start, where } from "../../../../../test/harness/scene-kit.ts";
import type { ScenarioState } from "../../../core/state.ts";
import { startScenario } from "../../../engine/reduce.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { stageNumber } from "./piles.ts";

let ctx: ReduceContext;
let kept: ScenarioState;
beforeAll(async () => {
  const world = await hobbitWorld("strong");
  ctx = world.ctx;
  kept = send(start(startScenario(hobbitStart(1, 1, "Normal"), ctx)), { type: "Keep" }, ctx).state;
});

describe("the Setup (503001:A:1)", () => {
  it("sorts the encounter cards into the five stage piles and leaves the encounter deck empty", () => {
    expect(codesIn(kept, "stage2Pile").length).toBeGreaterThan(5);
    expect(codesIn(kept, "stage3Pile")).toContain("503044");
    expect(codesIn(kept, "stage5Pile")).toEqual(["503057"]);
    expect(codesIn(kept, "stage6Pile")).toContain("503068");
    expect(kept.encounterDeck).toHaveLength(0);
    expect(where(kept, "503007")).toBe("setAside");
    expect(where(kept, "503025")).toBe("staging");
    expect(kept.hobbit).toBeDefined();
  });
});

describe("the end of the first planning phase (503001:B:2, 503024:A:1)", () => {
  let planned: ScenarioState;
  beforeAll(() => {
    planned = drive({ ctx }, { state: kept, steps: [] }, (state) => stageNumber(state) >= 2).state;
  });

  it("gives Bilbo to the first player, reveals We Must Away and advances to stage 2 with the stage 2 cards in the encounter deck", () => {
    expect(where(planned, "503007")).toBe("heroes");
    expect(where(planned, "503024")).toBe("staging");
    expect(stageNumber(planned)).toBe(2);
    expect(planned.encounterDeck.length).toBeGreaterThan(5);
    expect(planned.encounterDeck.every((id) => planned.cards[id]?.code !== "503026" && planned.cards[id]?.code !== "503027")).toBe(true);
    expect(codesIn(planned, "stage2Pile")).toEqual([]);
    expect(where(planned, "503026")).toBe("setAside");
  });

  it("flips We Must Away at the end of the round, reveals the Plight, and two rounds later advances to stage 3", () => {
    const flipped = drive({ ctx }, { state: planned, steps: [] }, (state) => state.cards[idsOf(state, "503024")[0] ?? ""]?.face === "B").state;
    expect(where(flipped, "503026")).toBe("staging");
    const advanced = drive({ ctx }, { state: flipped, steps: [] }, (state) => stageNumber(state) >= 3).state;
    expect(stageNumber(advanced)).toBe(3);
    expect(where(advanced, "503026")).toBe("stage2Pile");
    expect(where(advanced, "503024")).toBe("staging");
    expect(finish).toBeDefined();
  });
});

describe("the boons (503007:A:1, 503008:A:1)", () => {
  it("lets the first player use Lucky Number once Bilbo is in play, and moves it to the victory display", () => {
    const planned = drive({ ctx }, { state: kept, steps: [] }, (state) => stageNumber(state) >= 2);
    const lucky = idsOf(planned.state, "503008")[0] ?? "";
    expect(planned.state.cards[lucky]?.zone).toBe("boonsArea");
    const used = send(planned, { type: "Trigger", cardId: lucky, effectId: "503008:action:1" } as never, ctx);
    const done = finish(used, ctx).state;
    expect(done.cards[lucky]?.zone).toBe("victory");
  });
});
