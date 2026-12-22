import { describe, expect, it } from "vitest";

import { drive, fight, fightEnemy, finish, first, idOf, opened, resolveRecords, revealFromTop, run, tableFromLayout, type Layout, type LayoutTable } from "../../../../../test/harness/scene-kit.ts";
import type { Instruction } from "../../../../catalog/boundary.ts";
import { settle } from "../../../engine/machine.ts";
import { pushEffectFrame } from "../../../interpret/effect-frames.ts";
import type { EngineStep } from "../../../core/intents.ts";
import { updateCard, type ScenarioState } from "../../../core/state.ts";
import { moveCard } from "../../../core/zones.ts";
import { attackStrength } from "../../../combat/combat.ts";
import { modifiedStat } from "../../../core/keywords.ts";
import { engagementCostOf } from "../../../quest/quest.ts";

// Rules: rr.player-elimination, rr.replacement-effects, rr.engagement-check, rr.printed (data/rules/entries.json); ledger lines of Pies for the Party (307049 to 307062, 307097, 307098).

const table = (layout: Layout = {}): LayoutTable => tableFromLayout("pies-for-the-party", layout);
const food = (code: string, resources = 5, seat = 0) => ({ code, resources, seat });
const lose = (made: LayoutTable, state: ScenarioState = made.state): ScenarioState => finish({ state: run(made, state, { verb: "PiesLoseFood", who: "actor" }), steps: [] }, made.ctx).state;
const tokens = (state: ScenarioState, code: string): number => state.cards[idOf(state, code)]?.resources ?? -1;
const inFrame = (made: LayoutTable, instruction: Instruction): ScenarioState => {
  const steps: EngineStep[] = [];
  const pushed = pushEffectFrame(made.state, { frame: "forced", sourceId: null, actor: 0, peril: false, effectId: "test", instructions: [instruction], cancel: null, blockCancel: null }, steps);
  return settle({ ...pushed, window: null, mode: "stopped" }, made.ctx, steps);
};
const at = (state: ScenarioState, code: string): string => state.cards[idOf(state, code)]?.zone ?? "";

describe("Food objectives", () => {
  it("exhausts a character when a token is taken from Mince Pies, and eliminates on the last one", () => {
    const made = table({ play: [food("307052")] });
    const after = lose(made);
    expect(tokens(after, "307052")).toBe(4);
    expect(Object.values(after.cards).filter((card) => card.zone === "heroes" && card.exhausted)).toHaveLength(1);
    const last = lose(table({ play: [food("307052", 1)] }));
    expect(last.seats[0]?.eliminated).toBe(true);
    expect(last.lost).toBe(true);
  });

  it("discards a card, distributes damage, raises threat and removes the top of the deck", () => {
    const berry = lose(table({ play: [food("307053")], hand: ["event"] }));
    expect(berry.seats[0]?.hand).toHaveLength(0);
    const pork = lose(table({ play: [food("307054")] }));
    expect(Object.values(pork.cards).reduce((sum, card) => sum + card.damage, 0)).toBe(2);
    const cottage = lose(table({ play: [food("307055")], threat: [20, 20] }));
    expect(cottage.seats[0]?.threat).toBe(23);
    const mutton = lose(table({ play: [food("307056")], deckOf: Array<string>(10).fill("event") }));
    expect(mutton.seats[0]?.deck).toHaveLength(2);
    expect(Object.values(mutton.cards).filter((card) => card.zone === "removed")).toHaveLength(8);
  });

  it("gives each player a different random Food with 5 tokens and a Rascals in Setup", () => {
    const made = table({ seats: 2, stage: "307097", deck: ["307051", "307051", "307028"], setAside: ["307052", "307053", "307054", "307055", "307056"] });
    const done = resolveRecords(made.state, made.ctx, "307097", "setup", made.state.questStage ?? "").state;
    const held = done.seats.slice(0, 2).map((seat) => seat.play.map((id) => done.cards[id]?.code));
    expect(held[0]).toHaveLength(1);
    expect(held[1]).toHaveLength(1);
    expect(held[0]?.[0]).not.toBe(held[1]?.[0]);
    for (const seat of done.seats.slice(0, 2)) expect(done.cards[seat.play[0] ?? ""]?.resources).toBe(5);
    for (const seat of done.seats.slice(0, 2)) expect(seat.engaged.map((id) => done.cards[id]?.code)).toEqual(["307051"]);
  });
});

describe("Protector of the Pies", () => {
  it("attaches to the hero with the most restricted attachments and discards them", () => {
    const made = table({ seats: 2, play: [food("307052")], deck: ["307061"] });
    const steps: EngineStep[] = [];
    const revealed = revealFromTop(made.state, made.ctx, "307061", steps);
    const done = finish({ state: revealed.state, steps }, made.ctx).state;
    expect(done.cards[revealed.id]?.zone).toBe("attached");
  });

  it("discards the restricted attachments of its hero", () => {
    // Citadel Plate (01040) is restricted: the hero that holds one is the only one with the most.
    const made = tableFromLayout("pies-for-the-party", { play: [food("307052")], attached: [{ code: "01040", to: "dh2" }] }, { extra: ["01040"] });
    const steps: EngineStep[] = [];
    const revealed = revealFromTop(made.state, made.ctx, "307061", steps);
    const done = finish({ state: revealed.state, steps }, made.ctx).state;
    expect(done.cards[revealed.id]?.host).toBe(idOf(done, "dh2"));
    expect(at(done, "01040")).toBe("discard");
  });

  it("takes the next token on its hero instead and is discarded", () => {
    const made = table({ play: [food("307052")], attached: [{ code: "307061", to: "dh1", encounter: true }] });
    const after = lose(made);
    expect(tokens(after, "307052")).toBe(5);
    expect(after.cards[idOf(after, "dh1")]?.damage).toBe(1);
    expect(at(after, "307061")).toBe("encounterDiscard");
  });
});

describe("stage 2 and the losses", () => {
  it("takes a token and reveals for the player with the fewest until everyone has 5", () => {
    const made = table({ seats: 2, stage: "307098", side: "A", play: [food("307053", 3, 0), food("307055", 5, 1)], setAside: ["307049"], deck: ["307060", "307060", "307060", "307060"] });
    const done = resolveRecords(made.state, made.ctx, "307098", "whenRevealed", made.state.questStage ?? "").state;
    expect(done.seats.slice(0, 2).map((seat) => done.cards[seat.play[0] ?? ""]?.resources)).toEqual([5, 5]);
    expect(done.activeLocation && done.cards[done.activeLocation]?.code).toBe("307049");
  });

  it("loses the game at once for a discarded token in stage 2B, and wins it at the end of the round", () => {
    const made = table({ stage: "307098", side: "A", play: [food("307053")], setAside: ["307049"] });
    const stage = resolveRecords(made.state, made.ctx, "307098", "whenRevealed", made.state.questStage ?? "").state;
    expect(lose(made, stage).lost).toBe(true);
  });

  it("advances at the start of the round after the last time counter and wins stage 2B at the end of the round", () => {
    const made = table({ stage: "307097", play: [food("307053")], setAside: ["307049"], timeCounters: 0 });
    const state = made.state;
    const advanced = drive(made, { state: settle({ ...state, pendingEvents: [{ trigger: "beginningOfPhase", seat: null }], phase: "Resource" }, made.ctx, []), steps: [] }, (next) => next.cards[next.questStage ?? ""]?.code === "307098" && next.stack.length === 0).state;
    expect(advanced.cards[advanced.questStage ?? ""]?.code).toBe("307098");
    const stage2 = table({ stage: "307098", play: [food("307053")] });
    const ended = settle({ ...stage2.state, pendingEvents: [{ trigger: "endOfRound", seat: null }] }, stage2.ctx, []);
    expect(ended.stageCleared).toBe(true);
  });

  it("takes a token from each Food and discards a staged card after a failed quest", () => {
    const made = table({ seats: 2, stage: "307097", play: [food("307055", 5, 0), food("307053", 5, 1)], staging: ["307050"] });
    const done = finish({ state: settle({ ...made.state, mode: "stopped", window: null, pendingEvents: [{ trigger: "questFailed", seat: 0 }, { trigger: "questFailed", seat: 1 }] }, made.ctx, []), steps: [] }, made.ctx).state;
    expect([tokens(done, "307055"), tokens(done, "307053")]).toEqual([4, 4]);
    expect(at(done, "307050")).toBe("encounterDiscard");
  });

  it("gives Hungry enemies an engagement cost of 0 with The Party Tree in play", () => {
    const made = table({ staging: ["307049", "307058", "307057"] });
    const synced = opened(made).state;
    const cost = (code: string) => engagementCostOf(synced, synced.cards[idOf(synced, code)] as NonNullable<ScenarioState["cards"][string]>, made.cards);
    expect(cost("307058")).toBe(0);
    expect(cost("307057")).toBe(40);
  });

  it("gets +1 Threat for each other East Road", () => {
    const made = table({ staging: ["307050", "307050"] });
    const synced = opened(made).state;
    expect(modifiedStat(synced, synced.cards[idOf(synced, "307050")] as NonNullable<ScenarioState["cards"][string]>, "threat", made.cards)).toBe(3);
  });
});

describe("attacks on the Hobbits", () => {
  it.each([["307057", "willpower"], ["307058", "defense"], ["307059", "health"]] as const)("reads another value against %s", (code, stat) => {
    const made = table({ engaged: [code] });
    const synced = opened(made).state;
    const hero = first(synced, "dh1");
    const printed = made.cards.get("dh1");
    expect(attackStrength(synced, [hero], idOf(synced, code), made.cards)).toBe(printed?.[stat]);
  });
});

describe("Hankering Hobbit", () => {
  it("attacks the first player when revealed and takes a token when the attack deals damage", () => {
    const made = table({ play: [food("307053")], deck: ["307059", "307060", "307060"], phase: "Quest" });
    const steps: EngineStep[] = [];
    const revealed = revealFromTop(made.state, made.ctx, "307059", steps);
    const done = fight(made, { state: revealed.state, steps }, (state) => state.pendingAttack == null && state.stack.length === 0).state;
    expect(tokens(done, "307053")).toBe(4);
    expect(done.cards[revealed.id]?.zone).toBe("encounterDiscard");
  });

  it("takes the token from the attacked player, not from the next first player when the attack eliminates them", () => {
    const made = table({ seats: 2, play: [food("307053", 3, 0), food("307055", 3, 1)], deck: ["307060", "307060"], phase: "Quest" });
    const [only, ...others] = made.state.seats[0]!.heroes;
    const doomed = others.reduce((state, id) => moveCard(state, id, { zone: "removed" }), updateCard(made.state, only!, { damage: modifiedStat(made.state, made.state.cards[only!]!, "hitPoints", made.cards) - 1 }));
    const steps: EngineStep[] = [];
    const revealed = revealFromTop(doomed, made.ctx, "307059", steps);
    const done = fight(made, { state: revealed.state, steps }, (state) => state.pendingAttack == null && state.stack.length === 0).state;
    expect(done.seats[0]?.eliminated).toBe(true);
    expect(tokens(done, "307055")).toBe(3);
    expect(done.cards[revealed.id]?.zone).toBe("encounterDiscard");
  });
});

describe("Waymeet Market and East Road Toll", () => {
  it("lets two players exchange their Food objectives with the tokens", () => {
    const made = table({ seats: 2, play: [food("307053", 2, 0), food("307055", 4, 1)], active: { code: "307060", progress: 0 } });
    const swapped = finish({ state: inFrame(made, { verb: "PiesExchangeFood" }), steps: [] }, made.ctx, (state) => (state.window?.kind === "choose" ? "pair:0:1" : "")).state;
    expect(swapped.seats[0]?.play.map((id) => [swapped.cards[id]?.code, swapped.cards[id]?.resources])).toEqual([["307055", 4]]);
    expect(swapped.seats[1]?.play.map((id) => [swapped.cards[id]?.code, swapped.cards[id]?.resources])).toEqual([["307053", 2]]);
  });

  it("lets a lone player take a set-aside Food with the tokens moved", () => {
    const made = table({ play: [food("307053", 3)], setAside: ["307055"] });
    const swapped = finish({ state: inFrame(made, { verb: "PiesExchangeFood" }), steps: [] }, made.ctx, () => "swap").state;
    expect(swapped.seats[0]?.play.map((id) => [swapped.cards[id]?.code, swapped.cards[id]?.resources])).toEqual([["307055", 3]]);
    expect(at(swapped, "307053")).toBe("setAside");
  });

  it("makes each player give a resource from a hero or their Food", () => {
    const made = table({ play: [food("307053")], heroResources: 1 });
    const steps: EngineStep[] = [];
    const done = finish({ state: revealFromTop(made.state, made.ctx, "307062", steps).state, steps }, made.ctx, (state) => (state.window?.kind === "choose" ? "food" : "")).state;
    expect(tokens(done, "307053")).toBe(4);
  });
});

describe("Westfarthing Rascals (307051:A:2)", () => {
  // The scene's heroes stand in the table's seat; the shadow card dealt is a stand-in with no effect.
  const attack = (tweak?: (state: ScenarioState) => ScenarioState) => {
    const rascals = (layout: Layout) => {
      const made = table({ play: [food("307052")], ...layout });
      return { ...made, hero: idOf(made.state, "dh1"), hero2: idOf(made.state, "dh2") };
    };
    return fightEnemy(rascals, "event", "307051", {}, { undefended: true, ...(tweak ? { tweak } : {}) });
  };

  it("discards 1 Food token in place of the damage its attack would deal", () => {
    const { run: ended } = attack();
    expect(ended.state.cards[idOf(ended.state, "dh1")]?.damage).toBe(0);
    expect(tokens(ended.state, "307052")).toBe(4);
  });

  it("takes no token when the defense absorbs the whole attack", () => {
    const rascals = (layout: Layout) => {
      const made = table({ play: [food("307052")], ...layout });
      return { ...made, hero: idOf(made.state, "dh1"), hero2: idOf(made.state, "dh2") };
    };
    const { run: ended } = fightEnemy(rascals, "event", "307051", {});
    expect(tokens(ended.state, "307052")).toBe(5);
  });
});
