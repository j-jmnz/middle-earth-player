import { describe, expect, it } from "vitest";

import type { Instruction } from "../../../../catalog/boundary.ts";
import { drive, fight, idOf, idsOf, opened, questOnto, run, tableFromLayout, where, type Layout } from "../../../../../test/harness/scene-kit.ts";
import { sideBCode } from "../side-b.ts";
import { flagged } from "../../../core/state.ts";
import { combatDamage } from "../../defense/excess.ts";
import { placeBeforeActive } from "../../attachments/before-active.ts";
import { raftBars } from "./raft.ts";

// Rules: alep.river-deck, rr.restricted, rr.active-location, rr.running-out-of-cards (data/rules/entries.json); ledger lines of The Brandywine Pursuit (data/printed/alep-the-fellowship.json).

const table = (layout: Layout = {}) => tableFromLayout("the-brandywine-pursuit", { stage: "310108", phase: "Quest", play: [{ code: "310085", resources: 3 }], ...layout });
const tokens = (made: ReturnType<typeof table>, state = made.state) => state.cards[idOf(state, "310085")]?.resources;
const act = (made: ReturnType<typeof table>, instruction: Instruction, source: string | null = null) => run(made, opened(made).state, instruction, { seat: 0, sourceId: source });

describe("Makeshift Raft (310085)", () => {
  it("310085:A:1 loses tokens from the player's Raft, down to 0", () => {
    const made = table();
    expect(tokens(made, act(made, { verb: "BrandywineRemoveRaftTokens", amount: 2 }))).toBe(1);
    expect(tokens(made, act(made, { verb: "BrandywineRemoveRaftTokens", amount: 9 }))).toBe(0);
  });

  it("310085:A:1 bars a character past the number of tokens", () => {
    const full = table({ play: [{ code: "310085", resources: 2 }] });
    const room = table({ play: [{ code: "310085", resources: 9 }] });
    const hero = idOf(full.state, "dh1");
    expect(raftBars(opened(full).state, hero, full.ctx)).toBe(true);
    expect(raftBars(opened(room).state, hero, room.ctx)).toBe(false);
  });

  it("310087:A:2 turns a removal into damage while Sarn Ford is in play", () => {
    const made = table({ active: "310087" });
    const after = act(made, { verb: "BrandywineRemoveRaftTokens", amount: 2 });
    expect(tokens(made, after)).toBe(3);
    expect(after.window?.kind).toBe("choose");
  });
});

describe("River cards", () => {
  it("310103:A:1 progress headed for the active location goes on a Sandbank first", () => {
    const made = table({ active: "310096", staging: ["310103"] });
    const state = opened(made).state;
    const out = placeBeforeActive(state, 3, made.ctx.cards, []);
    expect(out.state.cards[idOf(state, "310103")]?.progress).toBe(3);
    expect(out.remaining).toBe(0);
  });

  it("310105:A:1 sinks the active location to the bottom of the River deck, not an immune one", () => {
    const made = table({ active: "310096" });
    expect(where(act(made, { verb: "BrandywineRiverSink" }), "310096")).toBe("riverDeck");
    const shores = table({ active: "310088" });
    expect(act(shores, { verb: "BrandywineRiverSink" }).activeLocation).toBe(idOf(shores.state, "310088"));
  });
});

describe("Drogo Baggins (310086)", () => {
  it("310086:A:1 flips into the staging area as his side B card and back", () => {
    const made = table({ play: [{ code: "310086" }, { code: "310085", resources: 3 }] });
    const id = idOf(made.state, "310086");
    const drowning = act(made, { verb: "BrandywineFlip", to: "B" }, id);
    expect(drowning.cards[id]).toMatchObject({ code: sideBCode("310086"), face: "B", zone: "staging", controller: null });
    expect(run(made, drowning, { verb: "BrandywineFlip", to: "A" }, { sourceId: id }).cards[id]).toMatchObject({ code: "310086", face: "A" });
  });
});

describe("Overbourn Adder (310100)", () => {
  it("310100:A:2 has nothing to do after an undefended attack", () => {
    const made = table({ engaged: ["310100"] });
    const after = act(made, { verb: "BrandywineAdderDiscard" }, idOf(made.state, "310100"));
    expect(after.cards).toEqual(opened(made).state.cards);
  });
});

describe("Battle at Sarn Ford (310110)", () => {
  it("310110:A:1 clears the encounter cards and the Rafts and keeps Drogo", () => {
    const made = table({ stage: "310110", play: [{ code: "310085", resources: 3 }, { code: "310086" }], staging: ["310101"], active: "310096", deck: ["310105"] });
    const after = act(made, { verb: "BrandywineClearForSarnFord" });
    expect(where(after, "310085")).toBe("removed");
    expect(where(after, "310101")).toBe("encounterDiscard");
    expect(where(after, "310096")).toBe("encounterDiscard");
    expect(where(after, "310086")).toBe("play");
  });

  it("310110:A:1 engages three Brigand enemies with each player, one at a time", () => {
    const brigands = ["310097", "310097", "310098", "310098", "310099", "310099"];
    const made = table({ seats: 2, stage: "310110", deck: ["310105", ...brigands, "310106"], play: [] });
    const after = act(made, { verb: "BrandywineEngageBrigands", trait: "Brigand", count: 3 });
    expect(after.seats.map((seat) => seat.engaged.length)).toEqual([3, 3]);
    expect(idsOf(after, "310105").map((id) => after.cards[id]?.zone)).toEqual(["encounterDiscard"]);
  });
});

describe("the Raft's records in a round", () => {
  it("310085:A:1 has a player over the Raft's tokens discard down to them", () => {
    const made = table({ play: [{ code: "310085", resources: 2 }] });
    const after = run(made, opened(made).state, { verb: "BrandywineRemoveRaftTokens", amount: 1 }, { seat: 0 });
    const over = drive(made, { state: after, steps: [] }, (state) => state.window?.kind !== "choose" && state.stack.length === 0);
    expect(Object.values(over.state.cards).filter((card) => card.zone === "heroes" && card.controller === 0)).toHaveLength(1);
  });

  it("310110:B:1 flags the quest and resource phases as skipped", () => {
    const made = table({ stage: "310110" });
    expect(flagged(opened(made).state, "table", "brandywineSkipQuest")).toBe(true);
  });
});

describe("an explored River location", () => {
  const explored = (victory: readonly string[]) => table({ play: [{ code: "310086" }, { code: "310085", resources: 9 }], staging: ["310096"], deck: ["310101"], victory: [...victory], piles: { riverDeck: ["310092", "310094"] } });
  const explore = (made: ReturnType<typeof table>) => {
    const state = opened(made).state;
    return questOnto({ ...made, seat1Hero: null } as never, state, idOf(state, "310096"), { progress: 4 });
  };

  it("310108:B:1 travels to the next River location, and 310086:A:1 offers to cancel its reveal", () => {
    const made = explored([]);
    const { run: after, offered } = explore(made);
    expect(offered).toContain("310086:response:1");
    expect(where(after.state, "310096")).toBe("victory");
  });

  it("310108:B:3 advances only with 3 locations in the victory display", () => {
    const stageOf = (victory: readonly string[]) => {
      const made = explored(victory);
      const { run: after } = explore(made);
      return after.state.cards[after.state.questStage ?? ""]?.code;
    };
    expect(stageOf([])).toBe("310108");
    expect(stageOf(["310089", "310090"])).toBe("310109");
  });
});

describe("combat", () => {
  it("310102:A:2 takes Zealous Beaver's damage off the Raft instead of the character", () => {
    const made = table({ phase: "Combat", engaged: ["310102"], play: [{ code: "310085", resources: 9 }] });
    const hurt = fight(made, opened(made), (state) => state.pendingAttack == null && state.phase !== "Combat", { heroCode: "dh1" });
    expect(hurt.state.cards[idOf(hurt.state, "dh1")]?.damage).toBe(0);
    // 1 for the attack, 1 at the end of the round (310085:A:3).
    expect(tokens(made, hurt.state)).toBe(7);
  });

  it("310102:A:2 takes no token for damage the character would not be dealt", () => {
    const made = table({ phase: "Combat", engaged: ["310102"], play: [{ code: "310085", resources: 9 }] });
    const state = opened(made).state;
    const [beaver, hero] = [idOf(state, "310102"), idOf(state, "dh1")];
    const holding = (stat: "cannotTakeDamage" | "damageShield") => ({ ...state, modifiers: [...state.modifiers, { instanceId: hero, sourceId: beaver, stat, amount: 1, until: "endOfRound" as const }] });
    const safe = combatDamage(holding("cannotTakeDamage"), beaver, hero, 3, made.ctx, []);
    expect([tokens(made, safe), safe.cards[hero]?.damage]).toEqual([9, 0]);
    const shielded = combatDamage(holding("damageShield"), beaver, hero, 3, made.ctx, []);
    expect([tokens(made, shielded), shielded.cards[hero]?.damage, shielded.modifiers.some((one) => one.stat === "damageShield")]).toEqual([7, 0, false]);
  });

  it("310101:A:2 has Withywindle Rats attack three times in a combat phase", () => {
    const made = table({ phase: "Combat", engaged: ["310101"], play: [{ code: "310085", resources: 9 }] });
    const after = fight(made, opened(made), (state) => state.pendingAttack == null && state.phase !== "Combat", { heroCode: "dh1" });
    expect(after.steps.filter((step) => step.kind === "damage")).toHaveLength(3);
  });
});
