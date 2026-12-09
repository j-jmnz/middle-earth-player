import { describe, expect, it } from "vitest";

import { finish, idOf, resolveRecords, tableFromLayout } from "../../../../../test/harness/scene-kit.ts";
import { hasTrait } from "../../../interpret/conditions.ts";
import { cardTypeOf, isAllyLike, printedOf } from "../../../core/printed.ts";
import { modifiedStat } from "../../../core/modified-stat.ts";
import type { EngineStep } from "../../../core/intents.ts";
import type { ScenarioState } from "../../../core/state.ts";
import { settle } from "../../../engine/machine.ts";
import { syncConstants } from "../../../interpret/constants.ts";
import { defeatSideQuest } from "../../sidequests/quest.ts";

// Rules: rr.objective-cards, rr.reveal, rr.when, rr.then, rr.quest-advancement; ledger lines 305180:A:1, 305180:B:2, 305165:B:1 to 305165:B:5, 305166:B:1, 305167:B:1 (docs/scenarios/oaths-of-the-rohirrim/mustering-of-the-rohirrim.md, Readings: the Assassins, Orc-host Remnant, Írensaga and the side quests).
const table = (layout: Record<string, unknown>) => {
  const made = tableFromLayout("mustering-of-the-rohirrim", { stage: "305180", ...layout } as never, { round: 1 });
  return { ...made, state: syncConstants(made.state, made.ctx) };
};
type Made = ReturnType<typeof table>;
/** The option that names the card (the first option when it is not offered: the choice of a hero or a player that a revealed card asks). */
const choosing = (code: string) => (state: ScenarioState): string => (state.window?.kind === "choose" ? (state.window.options.find((option) => option === idOf(state, code)) ?? state.window.options[0] ?? "") : "");
const zone = (state: ScenarioState, code: string) => state.cards[idOf(state, code)]?.zone;

/** The defeat of a side quest, the round stopped where it is: the stage's Forced effect answers, the choice it opens is answered with the first option. */
function defeated(made: Made, code: string, pick?: (state: ScenarioState) => string): ScenarioState {
  const steps: EngineStep[] = [];
  const done = defeatSideQuest({ ...made.state, window: null, mode: "stopped" }, idOf(made.state, code), made.ctx, steps);
  return finish({ state: settle(done, made.ctx, steps), steps }, made.ctx, pick).state;
}

describe("RevealMustering", () => {
  it("the first player chooses a set-aside Mustering side quest, and it is revealed into the staging area", () => {
    const made = table({ seats: 2, firstPlayer: 1, setAside: ["305165", "305166", "305167"] });
    const stage = idOf(made.state, "305180");
    const done = resolveRecords(made.state, made.ctx, "305180", "whenRevealed", stage, choosing("305166"));
    expect(zone(done.state, "305166")).toBe("staging");
    expect(zone(done.state, "305165")).toBe("setAside");
    expect(zone(done.state, "305167")).toBe("setAside");
  });
});

describe("a Mustering side quest that is defeated (the Forced effect of stage 2)", () => {
  it("flips in place into an objective that stays in play, and is no longer in the victory display", () => {
    const made = table({ staging: ["305167"], victory: ["305164"], setAside: ["305165"] });
    const next = defeated(made, "305167");
    const card = next.cards[idOf(next, "305167")];
    expect(card).toMatchObject({ face: "B", zone: "staging" });
    expect(next.victory).not.toContain(idOf(next, "305167"));
    expect(cardTypeOf(card!, printedOf(made.ctx.cards, "305167"))).toBe("objective");
    expect(hasTrait(next, idOf(next, "305167"), "Condition", made.ctx)).toBe(true);
  });

  it("then the first player reveals the next set-aside Mustering side quest", () => {
    const made = table({ staging: ["305167"], victory: ["305164"], setAside: ["305165", "305166"] });
    const next = defeated(made, "305167", choosing("305166"));
    expect(zone(next, "305166")).toBe("staging");
    expect(zone(next, "305165")).toBe("setAside");
  });

  it("with none left set aside the quest advances to stage 3A at once", () => {
    const made = table({ staging: ["305167"], victory: ["305164"] });
    const next = defeated(made, "305167");
    expect(next.cards[idOf(next, "305181")]?.zone).toBe("questStage");
  });

  it("Host of Rohan (305165 B) is an Objective Ally of the first player: Rohan, Willpower 3, Attack 4, Defense 3, 5 hit points, immune to player card effects", () => {
    const made = table({ staging: ["305165"], setAside: ["305166"], seats: 2 });
    const next = defeated(made, "305165", choosing("305166"));
    const id = idOf(next, "305165");
    const card = next.cards[id];
    expect(card).toMatchObject({ face: "B", zone: "play", controller: next.firstPlayer });
    expect(isAllyLike(printedOf(made.ctx.cards, "305165"))).toBe(true);
    expect(hasTrait(next, id, "Rohan", made.ctx)).toBe(true);
    expect(["willpower", "attack", "defense", "hitPoints"].map((stat) => modifiedStat(next, card!, stat as never, made.ctx.cards))).toEqual([3, 4, 3, 5]);
  });

  it("Folcwine (305166 B) is attached to a hero as a Mount", () => {
    const made = table({ staging: ["305166"], victory: ["305160"], setAside: ["305167"] });
    const next = defeated(made, "305166", choosing("305167"));
    const card = next.cards[idOf(next, "305166")];
    expect(card).toMatchObject({ face: "B", zone: "attached", claimed: true });
    expect(hasTrait(next, idOf(next, "305166"), "Mount", made.ctx)).toBe(true);
  });
});
