// Rules: alep.wolf-deck, alep.errata.307101, rr.effects, rr.attachment-cards, rr.surge, rr.play-and-put-into-play (data/rules/entries.json).
// What a spec row cannot express for Sundown on the Shire (fell-summer part 2): two moments of one game, a third player, a stat held from outside. Each test names its ledger line.
import { describe, expect, it } from "vitest";

import { answer, quest, reveal, type Act } from "../../../../test/harness/card-spec.ts";
import { playedLayout } from "../../../../test/harness/card-spec-play.ts";
import { tableFromLayout, type Layout } from "../../../../test/harness/layout.ts";
import { codesIn, idOf, resolveRecords, statOf, zoneOf } from "../../../../test/harness/scene-kit.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";
import { spawn } from "../../../rules/core/zones.ts";
import { settle } from "../../../rules/engine/machine.ts";
import { pushEffectFrame } from "../../../rules/interpret/effect-frames.ts";
import { syncConstants } from "../../../rules/interpret/constants.ts";
import { applyChoice } from "../../../rules/windows/choices.ts";
import { startReveal } from "../../../rules/windows/frames.ts";
import { fireForced } from "../../../rules/windows/triggers.ts";

const ID = "sundown-on-the-shire";
const run = (layout: Layout, ...acts: Act[]) => playedLayout(ID, layout, acts);
const options = (state: ScenarioState): string[] => (state.window?.kind === "choose" ? state.window.options.map((id) => state.cards[id]?.code ?? id) : []);
const attacksBy = (done: ReturnType<typeof run>, code: string) => done.run.steps.filter((step) => step.kind === "attack" && step.side === "enemy" && done.run.state.cards[step.enemyId]?.code === code);
// The first card of the code, chosen from the open window.
const take = (state: ScenarioState, ctx: Parameters<typeof settle>[1], code: string): ScenarioState => {
  if (state.window?.kind !== "choose") throw new Error("no choice is open");
  const option = state.window.options.find((id) => id === code || state.cards[id]?.code === code);
  if (!option) throw new Error(`no option ${code} among ${options(state).join()}`);
  return settle(applyChoice(state, option), ctx, []);
};

describe("307101:A:1 Ambushed at the Campsite", () => {
  const layout: Layout = { stage: "307100", progress: 9, phase: "Quest", setAside: ["307063"], piles: { wolfDeck: ["307035", "307036"] } };

  it("307101:A:1 ends the quest phase it advances in, and Packleader neither attacks nor takes a Forced effect that phase (alep.errata.307101)", () => {
    const done = run(layout, quest("success"));
    const { state } = done.run;
    expect(state.cards[state.questStage ?? ""]?.code).toBe("307101");
    expect(zoneOf(state, "307063")).toBe("staging");
    expect(zoneOf(state, "307035")).toBe("engaged");
    expect(state.phase).not.toBe("Quest");
    expect(attacksBy(done, "307063")).toEqual([]);
    expect(done.run.steps.filter((step) => "cause" in step && JSON.stringify(step.cause).includes("307063:forced"))).toEqual([]);
  });
});

describe("307063:A:3 Packleader", () => {
  it("307063:A:3 makes no attack when 5 progress per player was placed in the phase", () => {
    const made = tableFromLayout(ID, { stage: "307101", staging: ["307063"] });
    const state = syncConstants(made.state, made.ctx);
    const noted = (amount: number): ScenarioState => ({ ...state, window: null, phase: "Quest", modifiers: [...state.modifiers, { instanceId: "table", sourceId: "table", stat: "questProgressPhase", amount, until: "endOfPhase" }] });
    const hunted = (from: ScenarioState) => settle(fireForced(from, { trigger: "endOfPhase", seat: null }, made.ctx, []), made.ctx, []).pendingAttack != null;
    expect(hunted(noted(4))).toBe(true);
    expect(hunted(noted(5))).toBe(false);
  });
});

describe("307077:A:1 Sly Fox", () => {
  it("307077:A:1 offers no option that can change nothing (rr.effects)", () => {
    // No Chicken held: only the exhaustion, so no choice of option and no discard of the Fox.
    const exhaust = run({ staging: ["307065"], deck: ["f0"] }, reveal("307077"), answer("dh2"));
    expect(exhaust.run.state.cards[idOf(exhaust.run.state, "dh2")]?.exhausted).toBe(true);
    // No ready character: only the damage.
    const damaged = run({ staging: ["307065"], deck: ["f0"], exhaustedCards: ["dh1", "dh2", "307069"], claimed: [{ code: "307069" }] }, reveal("307077"));
    expect(damaged.run.state.cards[idOf(damaged.run.state, "307069")]?.damage).toBe(1);
  });
});

describe("307074:A:1 'Short' Conversation", () => {
  it("307074:A:1 gains surge in Night: one more card is revealed", () => {
    const done = run({ stage: "307100", staging: [{ code: "307066", upgraded: true }], deck: ["f3"] }, reveal("307074"));
    expect(zoneOf(done.run.state, "f3")).toBe("staging");
  });
});

describe("307079:A:1 Fowl Attention", () => {
  it("307079:A:1 reveals a Wolf when the chosen Wolf makes no attack", () => {
    const made = tableFromLayout(ID, { engaged: ["307036"], piles: { wolfDeck: ["307035"] } });
    const wolf = idOf(made.state, "307036");
    const barred: ScenarioState = { ...made.state, modifiers: [...made.state.modifiers, { instanceId: wolf, sourceId: wolf, stat: "cannotAttack", amount: 1, until: "whileSourceInPlay" }] };
    const done = resolveRecords(barred, made.ctx, "307079", "whenRevealed");
    expect(zoneOf(done.state, "307036")).toBe("staging");
    expect(zoneOf(done.state, "307035")).toBe("staging");
    // The +2 Attack is "for this attack": with none made it is not left on the Wolf for a later one.
    expect(statOf(done.state, made.cards, "307036", "attack")).toBe(statOf(made.state, made.cards, "307036", "attack"));
  });

  it("307079:A:1 gives the Wolf +2 Attack for the attack it does make", () => {
    const made = tableFromLayout(ID, { engaged: ["307036"], piles: { wolfDeck: ["307035"] }, deck: ["f0"] });
    const done = resolveRecords(made.state, made.ctx, "307079", "whenRevealed");
    expect(done.state.pendingAttack?.enemyId).toBe(idOf(done.state, "307036"));
    expect(statOf(done.state, made.cards, "307036", "attack")).toBe(statOf(made.state, made.cards, "307036", "attack") + 2);
  });
});

// The Setup up to the departure the first player picks. The Chickens lie set aside: Pig, then Duchess.
describe("307099:A:1 Journey to Woodhall, After Luncheon", () => {
  it("307099:A:1 offers the trade, then a card from the hand, and leaves Midday with 1 token", () => {
    const made = tableFromLayout(ID, { stage: "307099", staging: ["307065"], setAside: ["307071", "307067"], hand: ["ally"] });
    const asked: string[][] = [];
    const done = resolveRecords(made.state, made.ctx, "307099", "setup", undefined, (at) => {
      if (at.window?.kind !== "choose") return "";
      asked.push(options(at));
      if (at.window.options.includes("luncheon")) return "luncheon";
      const wanted = at.window.options.find((id) => at.cards[id]?.code === "ally" || at.cards[id]?.code === "dh2");
      return wanted ?? at.window.options[0] ?? "";
    }, false);
    const { state } = done;
    expect(zoneOf(state, "ally")).toBe("play");
    expect(state.cards[idOf(state, "307065")]).toMatchObject({ face: "B", resources: 1 });
    // The draw gave Duchess to a hero of the player's choice; the trade takes the only other Chicken in her place, and neither move is a loss.
    expect(state.cards[idOf(state, "307067")]).toMatchObject({ zone: "play", controller: 0 });
    expect(zoneOf(state, "307071")).toBe("setAside");
    expect(state.lost).toBeFalsy();
    expect(asked.length).toBeGreaterThan(2);
  });

  it("307071:A:1 attaches Duchess to a hero when she enters play by the trade", () => {
    const made = tableFromLayout(ID, { staging: ["307065"], setAside: ["307071"], claimed: [{ code: "307067" }] });
    const traded = settle(pushEffectFrame({ ...syncConstants(made.state, made.ctx), window: null }, { frame: "forced", sourceId: null, actor: 0, peril: false, effectId: "test", instructions: [{ verb: "SundownTradeChicken" }], cancel: null, blockCancel: null }, []), made.ctx, []);
    const after = take(take(traded, made.ctx, "307071"), made.ctx, "dh2");
    expect(after.cards[idOf(after, "307071")]).toMatchObject({ zone: "attached", host: idOf(after, "dh2"), controller: 0, claimed: true });
    expect(zoneOf(after, "307067")).toBe("setAside");
  });
});

// A third player: the Layout stops at two seats.
const thirdSeat = (state: ScenarioState): ScenarioState => {
  const seated: ScenarioState = { ...state, seatCount: 3, seats: [...state.seats, { ...state.seats[1]!, heroes: [], hand: [], deck: [], discard: [], play: [], engaged: [] }] };
  return spawn(seated, "dh3", { zone: "heroes", seat: 2 }).state;
};

describe("307100:A:1 Searching Woody End with 3 players", () => {
  it("307100:A:1 reveals Watchful Wood, then a Wolf for each player, the last one with nothing left to reveal", () => {
    const made = tableFromLayout(ID, { seats: 2, stage: "307100", staging: ["307066"], setAside: ["307064"], deck: ["307034", "f0"], piles: { wolfDeck: ["307035", "307036"] } });
    const asked: number[] = [];
    const done = resolveRecords(thirdSeat(made.state), made.ctx, "307100", "whenRevealed", undefined, (at) => {
      if (at.window?.kind !== "choose") return "";
      asked.push(at.window.seat ?? at.firstPlayer);
      return at.window.options.find((id) => at.cards[id]?.code === "dh3") ?? at.window.options[0] ?? "";
    });
    const { state } = done;
    expect(zoneOf(state, "307064")).toBe("staging");
    expect(zoneOf(state, "307034")).toBe("staging");
    expect(zoneOf(state, "307035")).toBe("staging");
    expect(zoneOf(state, "307036")).toBe("staging");
    // The third reveal finds both Wolf piles empty: a character is discarded instead (alep.wolf-deck).
    expect(asked).not.toEqual([]);
    expect(zoneOf(state, "dh3")).not.toBe("heroes");
  });
});

describe("307102:B:1 the Wolf deck stands in for the encounter deck", () => {
  it("307102:B:1 discards a character when a reveal finds both Wolf piles empty", () => {
    const made = tableFromLayout(ID, { stage: "307102" });
    const spawned = spawn(syncConstants({ ...made.state, window: null }, made.ctx), "f0", { zone: "encounterDeck" }, "down");
    const steps: Parameters<typeof settle>[2] = [];
    const revealed = settle(startReveal(spawned.state, 0, made.ctx, steps), made.ctx, steps);
    const after = take(revealed, made.ctx, "dh2");
    expect(zoneOf(after, "dh2")).not.toBe("heroes");
    expect(codesIn(after, "encounterDeck")).toContain("f0");
    expect(after.window?.kind).not.toBe("choose");
  });
});
