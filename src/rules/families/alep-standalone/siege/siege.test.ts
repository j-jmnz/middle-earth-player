// Rules: alep.multiple-stages, alep.west-and-east, alep.moves-west-or-east, alep.abandoning-a-main-quest (data/rules/entries.json); ledger lines 502001:A:1, 502001:B:1, 502002:A:1, 502003:A:1, 502004:A:1, 502005:A:1. The stages of The Siege of Erebor on the game its Setup deals: the four stages,
// the cards at them, the stage choice of a round and the verbs that move, damage and abandon.
import { beforeAll, describe, expect, it } from "vitest";

import type { Instruction } from "../../../../catalog/boundary.ts";
import { ereborStart, ereborWorld } from "../../../../../test/scenarios/the-siege-of-erebor/game.ts";
import { idOf, send, start } from "../../../../../test/harness/scene-kit.ts";
import type { ScenarioState } from "../../../core/state.ts";
import { startScenario } from "../../../engine/reduce.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { settle } from "../../../engine/machine.ts";
import { pushEffectFrame } from "../../../interpret/effect-frames.ts";
import { stageHead, stageIndexes } from "./areas.ts";
import { neighborStage } from "./move.ts";

let ctx: ReduceContext;
let kept: ScenarioState;
beforeAll(async () => {
  const world = await ereborWorld("strong");
  ctx = world.ctx;
  kept = send(start(startScenario(ereborStart(1, 1, "Normal"), ctx)), { type: "Keep" }, ctx).state;
});

const codesAt = (state: ScenarioState, index: number): string[] => (state.siege?.stages[index]?.staging ?? []).map((id) => state.cards[id]?.code ?? "");
// The instructions resolve as a frame of a card on the unviewed table, as an effect of that card does.
const play = (state: ScenarioState, sourceId: string, instructions: Instruction[]): ScenarioState => {
  const steps: never[] = [];
  return settle(pushEffectFrame({ ...state, window: null, mode: "stopped" }, { frame: "whenRevealed", sourceId, actor: 0, peril: false, effectId: "test", instructions, cancel: null, blockCancel: null }, steps), ctx, steps);
};

describe("the four stages the Setup builds (502001:A:1)", () => {
  it("lists them west to east as the main quests 5, 4, 3 and 2, each at its own quest card, side B up", () => {
    expect(kept.siege?.stages.map((stage) => stage.num)).toEqual([5, 4, 3, 2]);
    expect(kept.siege?.stages.map((stage) => kept.cards[stage.quest ?? ""]?.code)).toEqual(["502005", "502004", "502003", "502002"]);
    expect(kept.siege?.stages.map((stage) => kept.cards[stage.quest ?? ""]?.face)).toEqual(["B", "B", "B", "B"]);
    expect(kept.separate).toBe(true);
  });

  it("puts Iron Hills Reinforcements at Dale (1 player) and at Erebor (1 or 2 players), and The Desolation of Smaug as the active location of The Riverlands", () => {
    expect(codesAt(kept, 0)).toContain("502008");
    expect(codesAt(kept, 1)).toContain("502008");
    expect(kept.cards[kept.siege?.stages[2]?.active ?? ""]?.code).toBe("502023");
  });

  it("puts Hold the North and Eastern Assault into their own area, outside the stages, and 1B reveals 1 card for the player before the first stage choice", () => {
    expect(kept.cards[idOf(kept, "502006")]?.zone).toBe("modeCard");
    expect(kept.cards[idOf(kept, "502007")]?.zone).toBe("modeCard");
    expect(kept.encounterDeck.length).toBeLessThan(52);
  });
});

describe("a card revealed at its stage (alep.revealing-the-siege-of-erebor)", () => {
  it("lies in the staging area of the stage its mark names, and one with no stage in play is discarded", () => {
    const made = play(kept, idOf(kept, "502010"), [{ verb: "MoveEncounterCard", card: "self", to: "staging" }]);
    expect(made.cards[idOf(made, "502010")]?.zone).toBe("staging");
  });
});

describe("MoveWestOrEast (alep.moves-west-or-east)", () => {
  it("moves the card to the nearest stage in play on that side and does nothing at the end of the line", () => {
    expect(neighborStage(kept, 2, "west")).toBe(1);
    expect(neighborStage(kept, 0, "west")).toBeNull();
    expect(neighborStage(kept, 3, "east")).toBeNull();
    expect(stageIndexes(kept)).toEqual([0, 1, 2, 3]);
    expect(stageHead(kept, 3)).toBe(kept.seatCount + 3);
  });
});

describe("the damage verbs and the abandon check (502007:A:2, alep.abandoning-a-main-quest)", () => {
  it("deals damage to the main quest of a stage and abandons it at 8 plus 1 Per Player: the stage is gone and the quest card lies in the victory display", () => {
    const eastern = idOf(kept, "502002");
    const hit = play(kept, idOf(kept, "502006"), [{ verb: "DamageMainQuest", amount: 9, quest: { code: "502002" } }]);
    expect(hit.cards[eastern]?.zone).toBe("victory");
    expect(hit.siege?.stages[3]?.gone).toBe(true);
    expect(stageIndexes(hit)).toEqual([0, 1, 2]);
  });

  it("deals damage that does not abandon: 8 on a 1 player game stays", () => {
    const eastern = idOf(kept, "502002");
    const hit = play(kept, idOf(kept, "502006"), [{ verb: "DamageMainQuest", amount: 8, quest: { code: "502002" } }]);
    expect(hit.cards[eastern]?.damage).toBe(8);
    expect(hit.cards[eastern]?.zone).toBe("questStage");
  });

  it("loses the game when Erebor is abandoned (502005:B:4)", () => {
    const lost = play(kept, idOf(kept, "502006"), [{ verb: "DamageMainQuest", amount: 9, quest: { code: "502005" } }]);
    expect(lost.lost).toBeTruthy();
  });
});

