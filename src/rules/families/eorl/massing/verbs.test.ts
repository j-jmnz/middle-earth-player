import { describe, expect, it } from "vitest";

import { answer, finish, fight, idOf, idsOf, tableFromLayout } from "../../../../../test/harness/scene-kit.ts";
import { ruleCause } from "../../../core/cause.ts";
import type { EngineStep } from "../../../core/intents.ts";
import type { ScenarioState } from "../../../core/state.ts";
import { settle } from "../../../engine/machine.ts";
import { syncConstants } from "../../../interpret/constants.ts";
import { pushEffectFrame } from "../../../interpret/effect-frames.ts";
import type { Instruction } from "../../../../catalog/boundary.ts";

// Rules: rr.engaged, rr.first-player, rr.step-5-1, rr.ownership-and-control; ledger lines 305161:A:1, 305162:A:1, 305163:A:1, 305159:A:1 (docs/scenarios/oaths-of-the-rohirrim/mustering-of-the-rohirrim.md, Readings: the Assassins and the Massing treacheries).
const table = (layout: Record<string, unknown>) => {
  const made = tableFromLayout("mustering-of-the-rohirrim", { stage: "305181", ...layout } as never, { extra: ["01018", "02008"] });
  return { ...made, state: syncConstants(made.state, made.ctx) };
};
type Made = ReturnType<typeof table>;

/** The instructions run in an effect frame of the card (the frame a Forced or When Revealed effect has, which a choice needs), the choices answered by `pick` (the first option by default). */
function frame(made: Made, instructions: readonly Instruction[], source: string | null, seat = 0) {
  const steps: EngineStep[] = [];
  const pushed = pushEffectFrame({ ...made.state, window: null, mode: "stopped" }, { frame: "forced", sourceId: source, actor: seat, peril: false, effectId: "test:forced:1", instructions: [...instructions], cancel: null, blockCancel: null, cause: ruleCause("rr.engaged") }, steps);
  return { state: settle(pushed, made.ctx, steps), steps };
}
const inFrame = (made: Made, instructions: readonly Instruction[], source: string | null, pick?: (state: ScenarioState) => string) => finish(frame(made, instructions, source), made.ctx, pick);

describe("EngageSeatBy", () => {
  it("engages the player with the highest threat", () => {
    const made = table({ seats: 2, staging: ["305161"], threat: [28, 33] });
    const next = inFrame(made, [{ verb: "EngageSeatBy", measure: "highestThreat" }], idOf(made.state, "305161")).state;
    expect(next.cards[idOf(next, "305161")]).toMatchObject({ zone: "engaged", controller: 1 });
  });

  it("engages the player with the most cards in hand", () => {
    const made = table({ seats: 2, staging: ["305162"], hand: [{ code: "filler", seat: 1 }, { code: "filler", seat: 1 }, { code: "filler", seat: 0 }] });
    const next = inFrame(made, [{ verb: "EngageSeatBy", measure: "mostCardsInHand" }], idOf(made.state, "305162")).state;
    expect(next.cards[idOf(next, "305162")]).toMatchObject({ zone: "engaged", controller: 1 });
  });

  it("engages the player who controls the fewest characters (heroes and allies)", () => {
    const made = table({ seats: 2, staging: ["305163"], play: [{ code: "ally", seat: 0 }] });
    const next = inFrame(made, [{ verb: "EngageSeatBy", measure: "fewestCharacters" }], idOf(made.state, "305163")).state;
    expect(next.cards[idOf(next, "305163")]).toMatchObject({ zone: "engaged", controller: 1 });
  });

  it("asks the first player to choose among players that tie", () => {
    const made = table({ seats: 2, firstPlayer: 1, staging: ["305161"], threat: [30, 30] });
    const asked = frame(made, [{ verb: "EngageSeatBy", measure: "highestThreat" }], idOf(made.state, "305161"));
    expect(asked.state.window?.kind === "choose" ? asked.state.window.seat : -1).toBe(1);
    const done = answer(asked, made.ctx, () => "seat:0").state;
    expect(done.cards[idOf(done, "305161")]).toMatchObject({ zone: "engaged", controller: 0 });
  });

  it("moves an enemy engaged with another player to the named player, and does nothing for one already engaged with that player", () => {
    const made = table({ seats: 2, engaged: [{ code: "305161", seat: 0 }], threat: [20, 40] });
    const moved = inFrame(made, [{ verb: "EngageSeatBy", measure: "highestThreat" }], idOf(made.state, "305161")).state;
    expect(moved.cards[idOf(moved, "305161")]).toMatchObject({ zone: "engaged", controller: 1 });
    expect(moved.seats[0]?.engaged).not.toContain(idOf(moved, "305161"));
    const stays = table({ seats: 2, engaged: [{ code: "305161", seat: 1 }], threat: [20, 40] });
    const same = inFrame(stays, [{ verb: "EngageSeatBy", measure: "highestThreat" }], idOf(stays.state, "305161"));
    expect(same.steps.some((step) => step.kind === "engage")).toBe(false);
    expect(same.state.cards[idOf(same.state, "305161")]?.controller).toBe(1);
  });
});

describe("ShuffleHalfAllies", () => {
  const SHUFFLE: Instruction[] = [{ verb: "ShuffleHalfAllies" }];
  const alliesIn = (state: ScenarioState, zoneOf: "play" | "deck") => state.seats[0]?.[zoneOf].filter((id) => state.cards[id]?.code === "ally") ?? [];

  it("shuffles half of the allies a player controls, rounded up, into their owner's deck, one choice at a time", () => {
    const made = table({ play: ["ally", "ally", "ally"] });
    const first = frame(made, SHUFFLE, null);
    expect(first.state.window?.kind).toBe("choose");
    const done = inFrame(made, SHUFFLE, null).state;
    // Three allies: two are chosen.
    expect(alliesIn(done, "play")).toHaveLength(1);
    expect(alliesIn(done, "deck")).toHaveLength(2);
  });

  it("takes the only ally without asking, and nothing with no ally", () => {
    const one = table({ play: ["ally"] });
    const done = inFrame(one, SHUFFLE, null).state;
    expect(alliesIn(done, "play")).toHaveLength(0);
    expect(alliesIn(done, "deck")).toHaveLength(1);
    const none = table({});
    expect(inFrame(none, SHUFFLE, null).state.seats[0]?.deck).toEqual(none.state.seats[0]?.deck);
  });
});

describe("AlliesAttackControllers", () => {
  const BETRAY: Instruction[] = [{ verb: "AlliesAttackControllers" }];
  // Longbeard Orc Slayer 01018 (cost 4, Attack 2, Defense 1) and Rivendell Minstrel 02008 (cost 3, Attack 0) are plain allies; the stand-in ally costs 1.
  const LONGBEARD = "01018";
  const MINSTREL = "02008";
  const over = (made: Made, from: ReturnType<typeof frame>, options?: Parameters<typeof fight>[3]) => fight(made, finish(from, made.ctx), (state) => state.pendingAttack == null && state.stack.length === 0 && state.window == null, options);

  it("picks every player's ally first and makes all of them enemies together, before the first attack", () => {
    const made = table({ seats: 2, play: [{ code: LONGBEARD, seat: 0 }, { code: "ally", seat: 1 }] });
    const [first, second] = [idOf(made.state, LONGBEARD), idOf(made.state, "ally")];
    const next = inFrame(made, BETRAY, null);
    expect(next.state.pendingAttack).toMatchObject({ enemyId: first, seat: 0 });
    // The second player's ally is already an enemy in the staging area, so it cannot defend, and is no longer in the play area.
    expect(next.state.cards[second]?.zone).toBe("staging");
    expect(next.state.seats[1]?.play).not.toContain(second);
    expect(next.state.seats[0]?.play).not.toContain(first);
  });

  it("makes the attacks in player order and removes all the allies after the last one", () => {
    const made = table({ seats: 2, firstPlayer: 1, play: [{ code: LONGBEARD, seat: 0 }, { code: "ally", seat: 1 }] });
    const [mine, theirs] = [idOf(made.state, LONGBEARD), idOf(made.state, "ally")];
    const begun = frame(made, BETRAY, null);
    // The first player's ally attacks first; the other one is still there, and nothing is removed yet.
    expect(begun.state.pendingAttack).toMatchObject({ enemyId: theirs, seat: 1 });
    expect(begun.state.cards[mine]?.zone).toBe("staging");
    const second = fight(made, begun, (state) => state.pendingAttack?.enemyId === mine);
    expect(second.state.pendingAttack).toMatchObject({ enemyId: mine, seat: 0 });
    expect(second.state.cards[theirs]?.zone).toBe("staging");
    const done = over(made, second);
    expect(done.state.cards[mine]?.zone).toBe("removed");
    expect(done.state.cards[theirs]?.zone).toBe("removed");
  });

  it("keeps the attachments of an ally until it is removed, then discards them", () => {
    const made = table({ play: [LONGBEARD], attached: [{ code: "attachment", to: LONGBEARD }] });
    const [ally, attachment] = [idOf(made.state, LONGBEARD), idOf(made.state, "attachment")];
    const begun = frame(made, BETRAY, null);
    expect(begun.state.pendingAttack?.enemyId).toBe(ally);
    expect(begun.state.cards[attachment]).toMatchObject({ host: ally, zone: "play" });
    const done = over(made, begun);
    expect(done.state.cards[ally]?.zone).toBe("removed");
    expect(done.state.cards[attachment]?.zone).toBe("discard");
  });

  it("asks the first player to choose among a player's allies that tie for the highest cost", () => {
    const made = table({ seats: 2, firstPlayer: 1, play: [{ code: LONGBEARD, seat: 0 }, { code: LONGBEARD, seat: 0 }] });
    const asked = frame(made, BETRAY, null);
    expect(asked.state.window?.kind === "choose" ? asked.state.window.seat : -1).toBe(1);
    const [one, two] = idsOf(made.state, LONGBEARD);
    const chosen = answer(asked, made.ctx, () => two ?? "");
    expect(chosen.state.pendingAttack?.enemyId).toBe(two);
    expect(chosen.state.cards[one ?? ""]?.zone).toBe("play");
  });

  it("makes a defended attack the defender's, and an ally with 0 Attack deals nothing", () => {
    const strong = table({ play: [LONGBEARD] });
    const defended = over(strong, frame(strong, BETRAY, null), { defender: "dh1" });
    expect(defended.state.cards[idOf(defended.state, "dh1")]?.damage).toBe(0);
    const open = over(strong, frame(strong, BETRAY, null), { heroCode: "dh1" });
    expect(open.state.cards[idOf(open.state, "dh1")]?.damage).toBe(2);
    const weak = table({ play: [MINSTREL] });
    const none = over(weak, frame(weak, BETRAY, null), { heroCode: "dh1" });
    expect(none.state.cards[idOf(none.state, "dh1")]?.damage).toBe(0);
    expect(none.state.cards[idOf(none.state, MINSTREL)]?.zone).toBe("removed");
  });

  it("does nothing for a player who has no ally", () => {
    const made = table({});
    expect(inFrame(made, BETRAY, null).state.pendingAttack).toBeNull();
  });
});
