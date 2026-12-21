// Rules: alep.the-mirror-of-galadriel-2-villain-gandalf, alep.the-mirror-of-galadriel-turncoat, alep.turncoat-characters, rr.cost, rr.immune (data/rules/entries.json); ledger lines 506072:A:1, 506072:B:1, 506087:A:1, 506087:A:2, 506087:B:1, 506087:B:3, 506087:B:4, 506088:A:1, 506088:A:2, 506089:A:1, 506089:A:2.
// An audit of The Mirror of Galadriel (card-audit), Take It Gandalf!, Gandalf and his treacheries: each test is built from the printed words, the rule spans and the scenario's readings (docs/scenarios/alep-standalone-scenarios/the-mirror-of-galadriel.md), on the smallest table of the scene kit. A line's test runs again without the line's records and must fail there (`lineSpec`).
import { describe, expect, it } from "vitest";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { finish, idOf, opened, opening, resolveRecords, revealFromTop, run, send, statOf } from "../../../../test/harness/scene-kit.ts";
import { pick } from "../../../../test/harness/pick.ts";
import { modifiedStat } from "../../../rules/core/keywords.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";
import { EFFECTS } from "../../../effects/index.ts";
import { RING, playOut, tableOf, triggerAction, offers } from "./audit-boons-kit.ts";

const GANDALF_SET = ["506072", "506087", "506088", "506089"];
// Take It Gandalf!'s Setup after the Scenario's: The One Ring lies on the starting hero (Beravor, 01012); Gandalf and the rest of his set are set aside.
const takeItGandalf = (effects: Parameters<typeof tableOf>[0], layout: Parameters<ReturnType<typeof tableOf>>[0] = {}) => {
  const made = tableOf(effects)({ seats: 1, phase: "Planning", setAside: ["505020", "505045", ...GANDALF_SET], staging: [RING], heroes: ["01012"], mirror: { log: [[]] }, ...layout });
  const scenario = resolveRecords(made.state, made.ctx, "505020", "setup", idOf(made.state, "505020"), pick("01012"), false);
  const taken = resolveRecords(scenario.state, made.ctx, "506072", "setup", idOf(scenario.state, "506072"), undefined, false);
  return { made, state: taken.state, id: taken.id };
};
const host = (state: ScenarioState): string | undefined => {
  const ring = Object.values(state.cards).find((card) => card.code === RING);
  return ring?.host ? state.cards[ring.host]?.code : undefined;
};

describe("506072:A:1 Take It Gandalf!, Setup", () => {
  lineSpec("506072:A:1", "The One Ring moves to Gandalf, Tempting side up, who is put into play under the first player; the rest of his set is the Villain deck; the card flips into the staging area", (effects) => {
    const done = takeItGandalf(effects);
    expect(done.state.cards[idOf(done.state, RING)]?.face).toBe("up");
    const gandalf = done.state.cards[idOf(done.state, "506087")]!;
    expect([gandalf.zone === "play" || gandalf.zone === "heroes", gandalf.controller, gandalf.face]).toEqual([true, 0, "up"]);
    expect(Object.values(done.state.cards).filter((card) => card.zone === "villainDeck").map((card) => card.code).sort()).toEqual(["506088", "506089"]);
    expect([done.state.cards[done.id]?.zone, done.state.cards[done.id]?.face]).toEqual(["staging", "B"]);
  });
});
// FAULT: the card prints "Unattach The One Ring and attach it ... to Gandalf" and puts him into play as a hero; the engine puts him in the play area, not among the heroes, so no Pick finds a hero named Gandalf and The One Ring stays on the starting hero.
it.fails("506072:A:1 The One Ring moves from the starting hero to Gandalf", () => {
  const done = takeItGandalf(EFFECTS);
  expect(host(done.state)).toBe("506087");
});

// The Villain objective flips: Gandalf (506087, a hero with the Ring on him) shows his Villain side. `play` are the allies of the first seat, `deck` the encounter deck; the answers pick the characters turned.
const flipped = (effects: Parameters<typeof tableOf>[0], layout: Parameters<ReturnType<typeof tableOf>>[0], answer: (state: ScenarioState) => string = pick()) => {
  const made = tableOf(effects)({ seats: 1, phase: "Planning", heroes: [{ code: "506087", damage: 2, resources: 1 }], staging: [{ code: "506072", upgraded: true }], attached: [{ code: RING, to: "506087" }], mirror: { log: [[]] }, ...layout });
  const start = opened(made).state;
  const done = finish({ state: run(made, start, { verb: "TriggerGandalfFlip" } as never), steps: [] }, made.ctx, answer);
  return { made, state: done.state };
};
const villain = (state: ScenarioState): ScenarioState["cards"][string] => state.cards[idOf(state, "506087~villain")]!;
const turnedCodes = (state: ScenarioState): string[] => Object.values(state.cards).filter((card) => card.code.includes("~turned")).map((card) => card.code.split("~")[0] ?? "").sort();
describe("506072:B:1 Take It Gandalf!, the flip", () => {
  lineSpec("506072:B:1", "The One Ring turns over and stays on Gandalf, he loses all his tokens, turns over and lies in the staging area", (effects) => {
    const { state } = flipped(effects, { play: ["01016"] }, pick("01016"));
    const ring = state.cards[idOf(state, RING)]!;
    expect([ring.face, state.cards[ring.host ?? ""]?.code]).toEqual(["B", "506087~villain"]);
    expect([villain(state).zone, villain(state).face, villain(state).damage, villain(state).resources]).toEqual(["staging", "B", 0, 0]);
  });
  lineSpec("506072:B:1", "each player chooses 1 character for every 5 characters they control (rounded up) and those characters gain turncoat", (effects) => {
    // dh1 and dh2 and 3 allies: 5 characters, 1 turned; with 4 allies: 6 characters, 2 turned.
    expect(turnedCodes(flipped(effects, { play: ["01016", "01015", "01043"] }, pick("01016")).state)).toEqual(["01016"]);
    const six = flipped(effects, { play: ["01016", "01015", "01043", "01013"] }, pick("01016", "01015"));
    expect(turnedCodes(six.state)).toEqual(["01015", "01016"]);
  });
  lineSpec("506072:B:1", "each player does this for their own characters: with two players, one character of each is turned", (effects) => {
    const two = flipped(effects, { seats: 2, play: ["01016", { code: "01015", seat: 1 }], mirror: { log: [[], []] } }, (state) => (state.window?.kind === "choose" ? (state.window.seat === 0 ? pick("01016")(state) : pick("01015")(state)) : ""));
    expect(turnedCodes(two.state)).toEqual(["01015", "01016"]);
  });
});
describe("506087 Gandalf", () => {
  lineSpec("506087:B:1", "X is 8 plus 4 Per Player: his hit points are 12 with one player and 16 with two", (effects) => {
    const one = flipped(effects, { play: ["01016"] }, pick("01016"));
    expect(statOf(one.state, one.made.cards, "506087~villain", "hitPoints")).toBe(12);
    const two = flipped(effects, { seats: 2, play: ["01016", { code: "01015", seat: 1 }], mirror: { log: [[], []] } }, (state) => (state.window?.kind === "choose" ? (state.window.seat === 0 ? pick("01016")(state) : pick("01015")(state)) : ""));
    expect(statOf(two.state, two.made.cards, "506087~villain", "hitPoints")).toBe(16);
  });
});
describe("506087:A:1 Gandalf, the icons", () => {
  // Gandalf (a hero of the first seat, 4 resources, no printed icon of his own) pays for an ally of each sphere.
  const pays = (effects: Parameters<typeof tableOf>[0], ally: string, cost: number): boolean => {
    const made = tableOf(effects)({ seats: 1, phase: "Planning", heroes: [{ code: "506087", resources: 4 }], hand: [ally], mirror: { log: [[]] } });
    send(opened(made), { type: "PlayCard", cardId: idOf(made.state, ally), payments: [{ heroId: idOf(made.state, "506087"), amount: cost }] }, made.ctx);
    return true;
  };
  lineSpec("506087:A:1", "Gandalf is considered to have the printed Leadership, Lore, Spirit and Tactics icons: he pays for an ally of each of the four spheres", (effects) => {
    expect(pays(effects, "01016", 1)).toBe(true);
    expect(pays(effects, "12144", 1)).toBe(true);
    expect(pays(effects, "01043", 2)).toBe(true);
    expect(pays(effects, "01028", 2)).toBe(true);
  });
});
describe("506087:A:2 Gandalf, Action", () => {
  const layout = { seats: 1 as const, phase: "Planning" as const, heroes: ["506087"], attached: [{ code: RING, to: "506087" }], staging: ["f0"], deckOf: ["01016", "01016"], threat: [30, 30] as [number, number], mirror: { log: [[]] } };
  // FAULT: the Action prints "Exhaust The One Ring to ..." (a cost, rr.cost: "to" marks a cost) and The One Ring is only immune to non-Master player card effects (a cost is no effect); the engine reads the cost as a Pick of the Ring by Gandalf's own effect, the Ring is immune to it, and the Action is never offered.
  it.fails("506087:A:2 Gandalf's Action exhausts The One Ring and is offered with the Ring ready", () => {
    const made = tableOf(EFFECTS)(layout);
    expect(offers(made, made.state, "506087:action:1")).toBe(true);
    const done = triggerAction(made, made.state, "506087", "506087:action:1", pick("draw"));
    expect(Object.values(done.cards).filter((card) => card.zone === "hand").length).toBe(1);
    expect(done.cards[idOf(done, RING)]?.exhausted).toBe(true);
  });
});
describe("506087:B:3 and 506087:B:4 Gandalf, Villain side", () => {
  const indestructible = (effects: Parameters<typeof tableOf>[0], turn: string, play: string[]): number => {
    const { made, state } = flipped(effects, { play }, pick(turn));
    return statOf(state, made.cards, "506087~villain", "indestructible");
  };
  lineSpec("506087:B:3", "while a printed ally with turncoat is in play Gandalf gains indestructible; a turned hero is no printed ally", (effects) => {
    expect(indestructible(effects, "01016", ["01016"])).toBeGreaterThan(0);
    expect(indestructible(effects, "dh1", [])).toBe(0);
  });
  lineSpec("506087:B:4", "when Gandalf is destroyed the players win the game", (effects) => {
    // A turned hero (no printed ally) leaves him destructible; dh2 with +20 Attack (four +5 effects, which the Ring on him allows) attacks him (Defense 8, 12 hit points) in the player attack step (the Ring on him lets any character attack him).
    const { made, state } = flipped(effects, { play: [] }, pick("dh1"));
    const strong = { ...state, ...opening("PlayerAttacks"), modifiers: [...state.modifiers, ...[1, 2, 3, 4].map((n) => ({ instanceId: made.hero2, sourceId: `boost${n}`, stat: "attack" as const, amount: 5, until: "endOfPhase" as const }))] };
    expect(strong.stageCleared).not.toBe(true);
    const done = send(opened(made, strong), { type: "DeclareAttackers", enemyId: idOf(strong, "506087~villain"), attackerIds: [made.hero2] }, made.ctx);
    const played = playOut(made, done, { stop: (st) => st.stageCleared === true });
    expect(played.state.stageCleared).toBe(true);
  });
});
describe("506088 Flame of Anor", () => {
  // Gandalf has shown his Villain side; the first seat reveals the treachery with the cards `deckOf` on its deck, and the table stops at the defense window of Gandalf's immediate attack.
  const revealed = (effects: Parameters<typeof tableOf>[0], top: string, options: { cancel?: boolean; seats?: 1 | 2; seat?: number } = {}) => {
    const seats = options.seats ?? 1;
    const layout = { seats, heroes: [{ code: "506087", damage: 2, resources: 1 }, { code: "01007", resources: 2 }], hand: [{ code: "01050", seat: 0 }], deckOf: [top, top, top], deck: ["f0"], ...(seats === 2 ? { play: [{ code: "01016", seat: 1 }] } : {}), mirror: { log: Array.from({ length: seats }, () => [] as string[]) } };
    const { made, state } = flipped(effects, layout, (st) => (st.window?.kind === "choose" && st.window.seat === 1 ? pick("01016")(st) : pick("dh1")(st)));
    const steps: Parameters<typeof revealFromTop>[3] = [];
    const reveal = revealFromTop({ ...state, ...opening("Quest"), mode: "stopped", window: null }, made.ctx, "506088", steps, options.seat);
    const done = playOut(made, { state: reveal.state, steps }, { use: options.cancel ? ["01050:response:1"] : [], payments: [{ heroId: idOf(reveal.state, "01007"), amount: 1 }], undefended: made.hero2, stop: (st) => st.window?.kind === "defense" });
    return { made, ...done };
  };
  const gandalfAttack = (r: ReturnType<typeof revealed>): number => statOf(r.state, r.made.cards, "506087~villain", "attack");
  lineSpec("506088:A:2", "the revealer discards the top card of their deck; Gandalf attacks them and gets +X Attack, X the printed cost of the discarded card", (effects) => {
    const one = revealed(effects, "c1");
    expect(one.state.window?.kind).toBe("defense");
    expect(one.state.cards[one.state.pendingAttack?.enemyId ?? ""]?.code).toBe("506087~villain");
    expect(Object.values(one.state.cards).filter((card) => card.code === "c1" && card.zone === "discard").length).toBe(1);
    expect(gandalfAttack(one)).toBe(9);
    expect(gandalfAttack(revealed(effects, "c3"))).toBe(11);
    expect(gandalfAttack(revealed(effects, "c0"))).toBe(8);
  });
  lineSpec("506088:A:2", "the attack is against the player who revealed the card: the second player", (effects) => {
    const two = revealed(effects, "c1", { seats: 2, seat: 1 });
    expect(two.state.window?.kind === "defense" ? two.state.window.seat : -1).toBe(1);
  });
  lineSpec("506088:A:1", "cannot be canceled: A Test of Will does not stop the discard or the attack", (effects) => {
    const done = revealed(effects, "c1", { cancel: true });
    expect(done.state.window?.kind).toBe("defense");
    expect(gandalfAttack(done)).toBe(9);
  });
});
describe("506089 Narya, Under the One", () => {
  const narya = (effects: Parameters<typeof tableOf>[0], layout: Parameters<ReturnType<typeof tableOf>>[0], options: { cancel?: boolean; pick?: (state: ScenarioState) => string; stopAtDefense?: boolean } = {}) => {
    const made = tableOf(effects)({ seats: 1, phase: "Quest", heroes: [{ code: "01007", resources: 2 }], hand: [{ code: "01050", seat: 0 }], deck: ["f0"], mirror: { log: [[]] }, ...layout });
    const steps: Parameters<typeof revealFromTop>[3] = [];
    const reveal = revealFromTop(made.state, made.ctx, "506089", steps);
    const done = playOut(made, { state: reveal.state, steps }, {
      use: options.cancel ? ["01050:response:1"] : [],
      payments: [{ heroId: idOf(reveal.state, "01007"), amount: 1 }],
      undefended: made.hero,
      pick: options.pick,
      stop: (state) => (options.stopAtDefense === true && state.window?.kind === "defense") || (state.window?.kind === "pass" && state.phase === "Quest"),
    });
    const attacks = (done.steps as { kind: string; side?: string; enemyId?: string }[]).filter((step) => step.kind === "attack" && step.side !== "player");
    return { made, ...done, attacks: attacks.map((step) => done.state.cards[step.enemyId ?? ""]?.code ?? "") };
  };
  lineSpec("506089:A:2", "2 enemies engaged with the revealer get +3 Attack until the end of the phase and each makes an immediate attack", (effects) => {
    const done = narya(effects, { engaged: ["f0", "f3"] });
    expect(done.attacks.sort()).toEqual(["f0", "f3"]);
    // At the first defense window the attacking enemy has its printed 1 Attack and +3.
    const first = narya(effects, { engaged: ["f0", "f3"] }, { stopAtDefense: true });
    const attacker = first.state.cards[first.state.pendingAttack?.enemyId ?? ""]!;
    expect(modifiedStat(first.state, attacker, "attack", first.made.cards)).toBe(4);
    // With 3 enemies engaged only 2 are chosen: one keeps its Attack.
    const three = narya(effects, { engaged: ["f0", "f3", "f0"] });
    expect(three.attacks.length).toBe(2);
  });
  lineSpec("506089:A:2", "if no attack was made the revealer chooses 2 characters they control, which gain turncoat; if one was, no character turns", (effects) => {
    const none = narya(effects, { play: ["01016", "01015"] }, { pick: pick("01016", "01015") });
    expect(none.attacks).toEqual([]);
    expect(Object.values(none.state.cards).filter((card) => card.code.includes("~turned")).map((card) => card.code.split("~")[0]).sort()).toEqual(["01015", "01016"]);
    const one = narya(effects, { engaged: ["f0"], play: ["01016", "01015"] }, { pick: pick("01016", "01015") });
    expect(one.attacks).toEqual(["f0"]);
    expect(Object.values(one.state.cards).filter((card) => card.code.includes("~turned")).length).toBe(0);
  });
  lineSpec("506089:A:1", "cannot be canceled: A Test of Will does not stop the attacks", (effects) => {
    const done = narya(effects, { engaged: ["f0", "f3"] }, { cancel: true });
    expect(done.attacks.sort()).toEqual(["f0", "f3"]);
  });
});
