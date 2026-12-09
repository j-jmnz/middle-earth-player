// Rules: rr.quest-advancement, rr.cannot, rr.victory, rr.forced, rr.when, rr.then, faq.progress-without-advancing (data/rules/entries.json); ledger lines 305165:A:3, 305166:A:3, 305167:A:3, 305180:B:2, 305181:B:2
import { describe, expect, it } from "vitest";

import { EFFECTS } from "../../../effects/index.ts";
import { playedLayout } from "../../../../test/harness/card-spec-play.ts";
import { quest } from "../../../../test/harness/card-spec.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { finish, idOf, legalIntents, tableFromLayout, type Layout } from "../../../../test/harness/scene-kit.ts";
import type { EngineStep } from "../../../rules/core/intents.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";
import { settle } from "../../../rules/engine/machine.ts";
import { syncConstants } from "../../../rules/interpret/constants.ts";
import { defeatSideQuest } from "../../../rules/families/sidequests/quest.ts";
import { playerCardEffectCanChoose } from "../../../rules/core/keyword-flags.ts";

// The stage lines and the bars of the three Mustering side quests, played with the records of the scenario. A side quest is defeated by the engine's own `defeatSideQuest` (its bar is read there), a main stage by a successful quest.
const table = (layout: Layout, effects: Parameters<typeof tableFromLayout>[2]) => {
  const made = tableFromLayout("mustering-of-the-rohirrim", { stage: "305180", phase: "Planning", ...layout } as Layout, { round: 1, ...effects });
  return { ...made, state: syncConstants(made.state, made.ctx) };
};
type Made = ReturnType<typeof table>;
const defeated = (made: Made, code: string, pick?: (state: ScenarioState) => string): ScenarioState => {
  const steps: EngineStep[] = [];
  const done = defeatSideQuest({ ...made.state, window: null, mode: "stopped" }, idOf(made.state, code), made.ctx, steps);
  return syncConstants(finish({ state: settle(done, made.ctx, steps), steps }, made.ctx, pick).state, made.ctx);
};
const face = (state: ScenarioState, code: string) => state.cards[idOf(state, code)]?.face;

describe("a Mustering side quest cannot be defeated until its bar lifts", () => {
  lineSpec("305165:A:3", "Assassin at Edoras stays, full of progress, while an Assassin enemy is in play, and is defeated when none is", (effects) => {
    const held = table({ staging: [{ code: "305165", progress: 6 }, "305161"], setAside: ["305166"] }, { effects });
    expect(face(defeated(held, "305165"), "305165")).toBe("up");
    const free = table({ staging: [{ code: "305165", progress: 6 }], setAside: ["305166"] }, { effects });
    expect(face(defeated(free, "305165"), "305165")).toBe("B");
  });

  lineSpec("305166:A:3", "Road to Ruin stays until Orc-host Remnant is in the victory display", (effects) => {
    const held = table({ staging: [{ code: "305166", progress: 4 }, "305160"], setAside: ["305167"] }, { effects });
    expect(face(defeated(held, "305166"), "305166")).toBe("up");
    const free = table({ staging: [{ code: "305166", progress: 4 }], victory: ["305160"], setAside: ["305167"] }, { effects });
    expect(face(defeated(free, "305166"), "305166")).toBe("B");
  });

  lineSpec("305167:A:3", "Winter in Westemnet stays until Írensaga is in the victory display", (effects) => {
    const held = table({ staging: [{ code: "305167", progress: 4 }, "305164"], setAside: ["305165"] }, { effects });
    expect(face(defeated(held, "305167"), "305167")).toBe("up");
    const free = table({ staging: [{ code: "305167", progress: 4 }], victory: ["305164"], setAside: ["305165"] }, { effects });
    expect(face(defeated(free, "305167"), "305167")).toBe("B");
  });

  // Side A's lines end when the card flips: with Assassin at Edoras in play the Assassins are immune to player card effects, with the flipped Host of Rohan they are not.
  it("305165:A:2 the Assassin immunity ends when the side quest flips", () => {
    const before = table({ staging: [{ code: "305165", progress: 6 }, "305162"], setAside: ["305166"] }, { effects: EFFECTS });
    const printed = before.ctx.cards.get("305162")!;
    expect(playerCardEffectCanChoose(printed, before.state, idOf(before.state, "305162"))).toBe(false);
    const made = table({ staging: [{ code: "305165", progress: 6 }], setAside: ["305166", "305162"] }, { effects: EFFECTS });
    const flipped = defeated(made, "305165");
    const id = idOf(flipped, "305162");
    const added = syncConstants({ ...flipped, cards: { ...flipped.cards, [id]: { ...flipped.cards[id]!, zone: "staging" as const } } }, made.ctx);
    expect(face(added, "305165")).toBe("B");
    expect(playerCardEffectCanChoose(printed, added, id)).toBe(true);
  });

  // "This stage" is the side quest: its bar does not hold the main quest stage back, which advances on a successful quest.
  it("305165:A:3 the bar of Assassin at Edoras does not hold the main quest stage back", () => {
    const done = playedLayout("mustering-of-the-rohirrim", { stage: "305179", progress: 5, staging: ["305165", "305162"], setAside: ["305166"] } as Layout, quest("success"), EFFECTS);
    expect(done.run.state.cards[done.run.state.questStage ?? ""]?.code).toBe("305180");
  });
});

describe("stage 2B, Seeking Support", () => {
  lineSpec("305180:B:2", "when a Mustering side quest is defeated it is flipped and revealed, then the first player reveals another set-aside Mustering side quest", (effects) => {
    const made = table({ staging: [{ code: "305167", progress: 4 }], victory: ["305164"], setAside: ["305165", "305166"] }, { effects });
    const next = defeated(made, "305167", (state) => (state.window?.kind === "choose" ? (state.window.options.find((option) => option === idOf(state, "305166")) ?? state.window.options[0] ?? "") : ""));
    expect(face(next, "305167")).toBe("B");
    expect(next.cards[idOf(next, "305166")]?.zone).toBe("staging");
    expect(next.cards[idOf(next, "305165")]?.zone).toBe("setAside");
    expect(next.cards[idOf(next, "305180")]?.zone).toBe("questStage");
  });

  lineSpec("305180:B:2", "with no Mustering side quest left to choose the quest advances to stage 3A", (effects) => {
    const made = table({ staging: [{ code: "305167", progress: 4 }], victory: ["305164"] }, { effects });
    const next = defeated(made, "305167");
    expect(next.cards[idOf(next, "305181")]?.zone).toBe("questStage");
    expect(next.cards[idOf(next, "305180")]?.zone).not.toBe("questStage");
  });
});

describe("stage 3B, Halls of Ealdwulf", () => {
  lineSpec("305181:B:2", "the stage cannot be defeated while an Assassin enemy is in play; when none is the players win, and the verdict leaves no window and no legal intent", (effects) => {
    const settled = (layout: Layout) => {
      const made = table(layout, { effects });
      return settle({ ...made.state, window: null, mode: "stopped" }, made.ctx, []);
    };
    const held = settled({ stage: "305181", progress: 7, staging: ["305162"] } as Layout);
    expect(held.stageCleared).toBe(false);
    expect(held.lost).toBe(false);
    const free = settled({ stage: "305181", progress: 7 } as Layout);
    expect(free.stageCleared).toBe(true);
    expect(free.window).toBeNull();
    expect(legalIntents(free, table({ stage: "305181" } as Layout, { effects }).ctx)).toEqual([]);
  });
});
