// Rules: rr.quest-advancement, rr.destroy, rr.search, rr.reveal, rr.cannot, rr.first-player (data/rules/entries.json); ledger lines 306207:B:2, 306208:A:1, 306208:B:3, 306209:A:1, 306209:B:1 (docs/scenarios/oaths-of-the-rohirrim/blood-in-the-isen.md, the stages; faq.progress-without-advancing).
import { describe, expect } from "vitest";

import { quest, resolve, type Act } from "../../../../test/harness/card-spec.ts";
import { playedLayout } from "../../../../test/harness/card-spec-play.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { idOf, run, type Layout } from "../../../../test/harness/scene-kit.ts";
import { ISEN, isenTable } from "../../../../test/scenarios/blood-in-the-isen/moments.ts";
import type { Effect } from "../../../catalog/boundary.ts";
import { flagged, type ScenarioState } from "../../../rules/core/state.ts";

// The quest stages played with the records of the scenario: stage 1B held back while West Bank is in play and advancing in the settle that sees it leave, stage 2A's discards for one and two players, stage 2B's last quest point destroying Grimrede before the stage advances, and stage 3A's reveal.
const played = (layout: Layout, act: Act | readonly Act[], effects: readonly Effect[], line: string) => playedLayout(ISEN, layout, act, effects, !effects.some((effect) => effect.lines.includes(line)));
const stageOf = (state: ScenarioState): string | undefined => state.cards[state.questStage ?? ""]?.code;
const zoneOf = (state: ScenarioState, code: string): string | undefined => state.cards[idOf(state, code)]?.zone;

describe("stage 1B, Crossing the Fords", () => {
  lineSpec("306207:B:2", "the stage has 0 quest points but is not defeated while West Bank is in play: a quest that explores nothing leaves it; exploring West Bank advances it in the same settle", (effects) => {
    const held = played({ stage: "306207", side: "B", staging: ["306194", "306195"] }, [quest("success")], effects, "306207:B:2");
    expect(stageOf(held.run.state), "West Bank still in the staging area").toBe("306207");
    const freed = played({ stage: "306207", side: "B", staging: ["306194"], active: { code: "306195", progress: 3 } }, [quest("success")], effects, "306207:B:2");
    expect(zoneOf(freed.run.state, "306195")).toBe("victory");
    expect(stageOf(freed.run.state)).toBe("306208");
  });
});

describe("stage 2A, The Battle is Joined", () => {
  const revealed = (seats: 1 | 2, effects: readonly Effect[]) => played({ stage: "306208", side: "A", seats, deck: ["treachery"], discard: ["f3"] }, [resolve("306208", "whenRevealed")], effects, "306208:A:1");

  lineSpec("306208:A:1", "with 2 players the discard pile is shuffled in and cards are discarded until 1 enemy is: it joins the staging area", (effects) => {
    const { state } = revealed(2, effects).run;
    expect(zoneOf(state, "f3")).toBe("staging");
    expect(state.encounterDiscard).not.toContain(idOf(state, "f3"));
  });

  lineSpec("306208:A:1", "with 1 player X is 0: the discard pile is shuffled into the deck and no enemy is discarded or added", (effects) => {
    const { state } = revealed(1, effects).run;
    expect(state.encounterDiscard, "the discard pile went into the deck").toEqual([]);
    expect(zoneOf(state, "f3")).toBe("encounterDeck");
    expect(zoneOf(state, "treachery")).toBe("encounterDeck");
  });
});

describe("stage 2B, the last quest point", () => {
  // Grimrede stands engaged with 6 damage (his 6 hit points) while the stage holds 7 of its 10 quest points; two heroes quest for 4.
  const layout = (damage: number): Layout => ({ stage: "306208", side: "B", progress: 7, engaged: [{ code: "306194", seat: 0, damage }] });

  lineSpec("306208:B:3", "Grimrede cannot be defeated while the stage has quest points left: 6 damage on his 6 hit points leave him in play", (effects) => {
    const t = isenTable(layout(6), effects);
    expect(zoneOf(t.state, "306194")).toBe("engaged");
    const hit = run(t, t.state, { verb: "DamageCard", amount: 1, target: "self" }, { sourceId: idOf(t.state, "306194") });
    expect(zoneOf(hit, "306194")).toBe("engaged");
  });

  lineSpec("306208:B:3", "the last quest point destroys Grimrede and advances the stage in the same settle: he is in the victory display and stage 3 is the quest", (effects) => {
    // Before the last quest point a settle leaves him alive; the quest then ends him in that same settle.
    const t = isenTable(layout(6), effects);
    expect(zoneOf(run(t, t.state, { verb: "DamageCard", amount: 0, target: "self" }, { sourceId: idOf(t.state, "306194") }), "306194")).toBe("engaged");
    const done = played(layout(6), [quest("success")], effects, "306208:B:3");
    expect(zoneOf(done.run.state, "306194")).toBe("victory");
    expect(stageOf(done.run.state)).toBe("306209");
  });

  lineSpec("306208:B:3", "the stage cannot be defeated unless Grimrede is in the victory display: full of quest points with him alive it stays on stage 2", (effects) => {
    const done = played(layout(0), [quest("success")], effects, "306208:B:3");
    expect(done.run.state.cards[done.run.state.questStage ?? ""]?.progress).toBeGreaterThanOrEqual(10);
    expect(stageOf(done.run.state)).toBe("306208");
    // Grimrede is then destroyed: the stage is defeated at once.
    const t = { state: done.run.state, ctx: done.table.ctx };
    const dead = run(t, t.state, { verb: "DamageCard", amount: 6, target: "self" }, { sourceId: idOf(t.state, "306194") });
    expect(zoneOf(dead, "306194")).toBe("victory");
    expect(dead.cards[dead.questStage ?? ""]?.code).toBe("306209");
  });
});

describe("stage 3, The Flight of Ealdwulf", () => {
  const reveal = (effects: readonly Effect[], line: string, layout: Layout = {}) => played({ stage: "306209", side: "A", seats: 2, staging: [{ code: "306193", resources: 4 }], setAside: ["306192"], deck: ["treachery"], discard: ["306196"], ...layout }, [resolve("306209", "whenRevealed")], effects, line);

  lineSpec("306209:A:1", "Ealdwulf joins the staging area, the other player finds a Rohan Renegade in the discard pile and engages it, and the objective turns over with its 4 tokens", (effects) => {
    const { state } = reveal(effects, "306209:A:1").run;
    expect(zoneOf(state, "306192")).toBe("staging");
    expect(zoneOf(state, "306196")).toBe("engaged");
    expect(state.cards[idOf(state, "306196")]?.controller).toBe(1);
    const fords = state.cards[idOf(state, "306193")];
    expect([fords?.face, fords?.resources]).toEqual(["B", 4]);
  });

  lineSpec("306209:A:1", "the Renegade is found in the deck too: a copy there is taken, and the other stays in the discard pile", (effects) => {
    const { state } = reveal(effects, "306209:A:1", { deck: ["306196", "treachery"], discard: ["306196"] }).run;
    const copies = Object.values(state.cards).filter((card) => card.code === "306196");
    expect(copies.filter((card) => card.zone === "engaged")).toHaveLength(1);
    expect(copies.filter((card) => card.zone === "encounterDeck" || card.zone === "encounterDiscard")).toHaveLength(1);
  });

  lineSpec("306209:B:1", "Ealdwulf cannot be optionally engaged while the stage has quest points left, and can once it has none (12 of 12)", (effects) => {
    const flaggedAt = (progress: number): boolean => {
      const t = isenTable({ stage: "306209", side: "B", progress, staging: ["306192"] }, effects);
      return flagged(t.state, idOf(t.state, "306192"), "cannotBeOptionallyEngaged");
    };
    expect(flaggedAt(11)).toBe(true);
    expect(flaggedAt(12)).toBe(false);
  });
});
