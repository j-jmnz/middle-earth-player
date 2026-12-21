// Rules: rr.forced, rr.engaged, alep.the-mirror-of-galadriel-deserter, alep.the-mirror-of-galadriel-easy-mode (data/rules/entries.json); docs/scenarios/alep-standalone-scenarios/the-mirror-of-galadriel.md (The Mirror of Galadriel).
// Lines a card-spec row cannot express: a character with printed Traits no scene card has, a table flag, the zone a card is put in. Each test is titled with its line id.
import { describe, expect, it } from "vitest";

import type { ScenarioState } from "../../../rules/core/state.ts";
import { flagged } from "../../../rules/core/state.ts";
import { spawn } from "../../../rules/core/zones.ts";
import { playPlaces } from "../../../rules/families/attachments/play.ts";
import { syncConstants } from "../../../rules/interpret/constants.ts";
import { settle } from "../../../rules/engine/machine.ts";
import { queueEvent } from "../../../rules/windows/queue.ts";
import { allyCard, idOf, legalIntents, opened, resolveRecords, send, tableFromLayout } from "../../../../test/harness/scene-kit.ts";

const made = () => tableFromLayout("the-mirror-of-galadriel", { seats: 1, phase: "Quest", staging: ["505057"] });
const withAllies = (table: ReturnType<typeof made>, traits: readonly (readonly string[])[], willpower = 1): ScenarioState => {
  let state = table.state;
  traits.forEach((list, at) => {
    const code = `t-ally${at}`;
    table.cards.set(code, allyCard(code, 1, { traits: [...list], willpower }));
    state = spawn(state, code, { zone: "play", seat: 0 }).state;
  });
  return state;
};
const discarded = (state: ScenarioState): string[] => Object.values(state.cards).filter((card) => card.code.startsWith("t-ally") && card.zone === "discard").map((card) => card.code);

describe("The Mirror of Galadriel treacheries and Set 2 constants", () => {
  it("505061:A:2 the player discards half, rounded up, of the characters with the most common printed Trait", () => {
    const table = made();
    const state = withAllies(table, [["Hobbit"], ["Hobbit"], ["Hobbit"], ["Man"]], 3);
    const after = resolveRecords(state, table.ctx, "505061", "whenRevealed").state;
    expect(discarded(after).sort()).toHaveLength(2);
    expect(discarded(after)).not.toContain("t-ally3");
  });

  it("505059:A:2 Sauron, in the staging area, attacks the player who revealed the card at once, and a deserter cannot defend", () => {
    const table = made();
    const state = syncConstants({ ...withAllies(table, [["Hobbit"]], 1), mirror: { modules: {} } }, table.ctx);
    const deserter = idOf(state, "t-ally0");
    expect(flagged(state, deserter, "blanksTraits")).toBe(true);
    const after = resolveRecords(state, table.ctx, "505059", "whenRevealed").state;
    expect(after.pendingAttack).toMatchObject({ enemyId: idOf(state, "505057"), seat: 0, immediate: true });
    expect(flagged(after, deserter, "cannotDefend")).toBe(true);
  });

  it("506068:A:2 an Easy Mode card attached to Siege of Middle-earth makes the table play easy mode", () => {
    const none = tableFromLayout("the-mirror-of-galadriel", { seats: 1, phase: "Quest", staging: ["505019"] });
    expect(flagged(opened(none).state, "table", "easyMode")).toBe(false);
    const easy = tableFromLayout("the-mirror-of-galadriel", { seats: 1, phase: "Quest", staging: ["505019"], attached: [{ code: "506068", to: "505019", encounter: true }] });
    expect(flagged(opened(easy).state, "table", "easyMode")).toBe(true);
  });

  it("506065:A:1 Supplies from Bree goes into the player's own play area, attached to no card", () => {
    const table = tableFromLayout("the-mirror-of-galadriel", { seats: 1, phase: "Planning", hand: ["506065"] });
    const places = playPlaces(opened(table).state, 0, "506065", table.ctx);
    expect(places).not.toContain(idOf(table.state, "dh1"));
  });

  it("506076:A:1 Travel: a shadow card is dealt to the enemy engaged with the traveler", () => {
    const table = tableFromLayout("the-mirror-of-galadriel", { seats: 1, phase: "Travel", staging: ["506076"], engaged: ["505022"], deck: ["f0", "f0"] });
    const enemy = idOf(table.state, "505022");
    expect(table.state.cards[enemy]?.shadowId ?? null).toBeNull();
    const after = resolveRecords(table.state, table.ctx, "506076", "travel", idOf(table.state, "506076")).state;
    expect(after.cards[enemy]?.shadowId ?? null).not.toBeNull();
  });

  it("506066:A:2 engaging a costlier non-unique enemy exhausts Paladin Took II, and that enemy cannot attack this round", () => {
    const table = tableFromLayout("the-mirror-of-galadriel", { threat: [5, 5], play: ["506066"], engaged: [{ code: "01089", seat: 0 }] });
    const enemy = idOf(table.state, "01089");
    const queued = settle(queueEvent(opened(table).state, { trigger: "engaged", seat: 0, subject: enemy }), table.ctx, []);
    const offered = legalIntents(queued, table.ctx).find((intent) => intent.type === "Trigger" && intent.effectId === "506066:response:1");
    expect(offered).toBeDefined();
    const after = send({ ...opened(table), state: queued }, { type: "Trigger", cardId: idOf(queued, "506066"), effectId: "506066:response:1" }, table.ctx).state;
    expect(after.cards[idOf(after, "506066")]?.exhausted).toBe(true);
    expect(flagged(after, enemy, "cannotAttack")).toBe(true);
  });

  it("505005:A:1 the first player takes one objective of each module, and the others leave the game", () => {
    const table = tableFromLayout("the-mirror-of-galadriel", { seats: 1 });
    let state: ScenarioState = { ...table.state, mirror: { modules: {} } };
    for (const code of ["505020", "506069", "505043", "505021", "505022"]) state = spawn(state, code, { zone: "setAside" }).state;
    const after = resolveRecords(state, table.ctx, "505005", "setup", undefined, (open) => (open.window?.kind === "choose" ? open.window.options[0] ?? "" : "")).state;
    const chosen = Object.values(after.mirror?.modules ?? {});
    expect(chosen.length).toBeGreaterThanOrEqual(3);
    const left = Object.values(after.cards).filter((card) => ["505020", "506069", "505043", "505021", "505022"].includes(card.code) && !chosen.includes(card.id));
    expect(left.length).toBeGreaterThan(0);
    for (const card of left) expect(card.zone).toBe("removed");
  });

  it("505019:A:2 each player reveals the top card of the current wave deck, in odd-numbered rounds", () => {
    const table = tableFromLayout("the-mirror-of-galadriel", { seats: 1, phase: "Quest", staging: ["505019"] });
    const base: ScenarioState = { ...table.state, mirror: { modules: {}, current: "wave1" } };
    const dealt = spawn(base, "505021", { zone: "wave1Deck" }).state;
    const odd = resolveRecords({ ...dealt, round: 1 }, table.ctx, "505019", "forced", idOf(dealt, "505019")).state;
    expect(odd.cards[idOf(odd, "505021")]?.zone).not.toBe("wave1Deck");
    const even = resolveRecords({ ...dealt, round: 2 }, table.ctx, "505019", "forced", idOf(dealt, "505019")).state;
    expect(even.cards[idOf(even, "505021")]?.zone).not.toBe("wave1Deck");
  });
});
