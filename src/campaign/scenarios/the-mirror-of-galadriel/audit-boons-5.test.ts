// Rules: alep.the-mirror-of-galadriel-modular, alep.faq-the-mirror-of-galadriel-decks, alep.the-mirror-of-galadriel-retreat (data/rules/entries.json); ledger lines 505021:B:1, 505029:B:1, 505035:B:1, 505038:B:1, 505039:B:1, 505043:A:1.
// An audit of The Mirror of Galadriel (card-audit), the Wave objectives that flip to a Title treachery, and The Dark Lord Beckons' Setup: each test is built from the printed words, the rule spans and the scenario's readings (docs/scenarios/alep-standalone-scenarios/the-mirror-of-galadriel.md), on the smallest table of the scene kit. A line's test runs again without the line's records and must fail there (`lineSpec`).
import { describe, expect, it } from "vitest";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { finish, idOf, opened, opening, resolveRecords, run, send } from "../../../../test/harness/scene-kit.ts";
import { pick } from "../../../../test/harness/pick.ts";
import { begin } from "../../../../test/harness/scene.ts";
import { sendUnledgered } from "../../../../test/harness/player-table.ts";
import { ruleCause } from "../../../rules/core/cause.ts";
import { spawn } from "../../../rules/core/zones.ts";
import { updateCard } from "../../../rules/core/state.ts";
import { syncConstants } from "../../../rules/interpret/constants.ts";
import { EFFECTS } from "../../../effects/index.ts";
import { hasTrait } from "../../../rules/interpret/conditions.ts";
import { modifiedStat, placeDamage } from "../../../rules/core/keywords.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";
import { RING, tableOf } from "./audit-boons-kit.ts";

type Layout = Parameters<ReturnType<typeof tableOf>>[0];
type Titled = ReturnType<typeof titled>;
// The title objective (side B) is revealed from the wave deck: its When Revealed record resolves with the Commander set aside. `shown` turns the title to side B after it is attached, as the printed text is on side B; without it the table is as the engine leaves it.
const titled = (effects: Parameters<typeof tableOf>[0], title: string, commander: string, layout: Layout = {}, shown = false) => {
  const made = tableOf(effects)({ seats: 1, phase: "Quest", setAside: [commander], staging: [RING], mirror: { log: [[]] }, ...layout });
  const spawned = spawn(made.state, title, { zone: "staging" });
  const faced = updateCard(spawned.state, spawned.id, { face: "B" });
  const done = resolveRecords(faced, made.ctx, title, "whenRevealed", spawned.id, pick("seat:0"), false);
  const state = shown ? updateCard(done.state, spawned.id, { face: "B" }) : done.state;
  return { made, state, id: spawned.id };
};
const find = (state: ScenarioState, code: string) => Object.values(state.cards).find((card) => card.code === code)!;
const hostOf = (state: ScenarioState, code: string): string | undefined => state.cards[find(state, code).host ?? ""]?.code;
const hp = (done: Titled, commander: string): number => modifiedStat(syncConstants(done.state, done.made.ctx), find(done.state, commander), "hitPoints", done.made.cards);
const traitsOk = (done: Titled, commander: string, wave: string): boolean => {
  const state = syncConstants(done.state, done.made.ctx);
  const id = find(state, commander).id;
  return hasTrait(state, id, wave, done.made.ctx) && hasTrait(state, id, "Commander", done.made.ctx);
};
// The Commander is destroyed: it takes more damage than it has hit points.
// An enemy in the staging area is destroyed with no "destroyed" event (core/destroy.ts), so a Commander the title hears is engaged first (`engage`), as the players kill it in combat.
const destroy = (done: Titled, commander: string, engage = false): ScenarioState => {
  const state = engage ? updateCard(syncConstants(done.state, done.made.ctx), find(done.state, commander).id, { zone: "engaged", controller: 0 }) : syncConstants(done.state, done.made.ctx);
  return sendUnledgered(begin(placeDamage(state, find(state, commander).id, 50, done.made.cards, [], "framework", ruleCause("rr.damage"))), { type: "Pass" }, done.made.ctx).state;
};
const two = { seats: 2 as const, mirror: { log: [[], []] as string[][] } };

// FAULT: a title prints its text on side B, and its Commander gains traits, hit points and a Forced effect from it; the engine attaches the title faceup (attachBurden sets face "up"), so the side-B records do not work once it is attached (the Commander keeps its printed hit points, has no Commander trait and the title never leaves the game). The (shown) tests turn the title to side B and pass.
describe("505021:B:1 Mirkwood Foes, Commander of the Forest", () => {
  lineSpec("505021:B:1", "Chieftan Ufthak joins the staging area with the title attached (side B shown): Wave 1 and Commander traits, +2 hit points Per Player", (effects) => {
    const one = titled(effects, "505021", "01090", {}, true);
    expect(find(one.state, "01090").zone).toBe("staging");
    expect(hostOf(one.state, "505021")).toBe("01090");
    expect(traitsOk(one, "01090", "Wave 1")).toBe(true);
    expect(hp(one, "01090")).toBe(8);
    expect(hp(titled(effects, "505021", "01090", two, true), "01090")).toBe(10);
  });
  lineSpec("505021:B:1", "when Ufthak is destroyed the title leaves the game (side B shown)", (effects) => {
    const done = titled(effects, "505021", "01090", {}, true);
    expect(find(done.state, "505021").zone).toBe("attached");
    expect(find(destroy(done, "01090"), "505021").zone).toBe("removed");
  });
  const engaged = (effects: Parameters<typeof tableOf>[0], answer: string, shown: boolean) => {
    const done = titled(effects, "505021", "01090", { phase: "Encounter", staging: [RING, "f0"], threat: [50, 30] }, shown);
    const target = idOf(done.state, "f0");
    const start = opened(done.made, { ...done.state, ...opening("Encounter") });
    const played = send(start, { type: "Engage", enemyId: target }, done.made.ctx);
    return { state: finish(played, done.made.ctx, pick(answer)).state, made: done.made };
  };
  lineSpec("505021:B:1", "after an enemy engages a player, that player places 1 resource on Chieftan Ufthak or retreats 2 (side B shown)", (effects) => {
    const resource = engaged(effects, "resource", true);
    // The player's threat reaches Ufthak's engagement cost too: each of the two enemies that engage gives the Forced effect one answer.
    const engagedCount = Object.values(resource.state.cards).filter((card) => card.zone === "engaged").length;
    expect(engagedCount).toBe(2);
    expect(find(resource.state, "01090").resources).toBe(engagedCount);
    const retreat = engaged(effects, "retreat", true);
    expect(find(retreat.state, "01090").resources).toBe(0);
    expect(Object.values(retreat.state.cards).reduce((sum, card) => sum + card.progress, 0)).toBe(4);
  });
  it.fails("505021:B:1 the title's Forced effect works as the engine attaches it", () => {
    expect(hp(titled(EFFECTS, "505021", "01090"), "01090")).toBe(8);
  });
});
describe("505029:B:1 Dunlending Warriors", () => {
  lineSpec("505029:B:1", "Dunland Chieftain joins the staging area with the title attached (side B shown): Wave 1 and Commander traits, +1 hit point Per Player, the title leaves with him", (effects) => {
    const one = titled(effects, "505029", "300033", {}, true);
    expect(find(one.state, "300033").zone).toBe("staging");
    expect(hostOf(one.state, "505029")).toBe("300033");
    expect(traitsOk(one, "300033", "Wave 1")).toBe(true);
    expect(hp(one, "300033")).toBe(7);
    expect(hp(titled(effects, "505029", "300033", two, true), "300033")).toBe(8);
    expect(find(destroy(one, "300033"), "505029").zone).toBe("removed");
  });
  it.fails("505029:B:1 the title gives Dunland Chieftain its hit points as the engine attaches it", () => {
    expect(hp(titled(EFFECTS, "505029", "300033"), "300033")).toBe(7);
  });
});
describe("505035:B:1 Corsair Raiders", () => {
  lineSpec("505035:B:1", "Captain Sahír enters play (he engages the first player) with Raider Commander attached (side B shown): Wave 2 and Commander traits, +4 hit points Per Player, the title leaves with him", (effects) => {
    const one = titled(effects, "505035", "11076", {}, true);
    expect(find(one.state, "11076").zone).toBe("engaged");
    expect(hostOf(one.state, "505035")).toBe("11076");
    expect(traitsOk(one, "11076", "Wave 2")).toBe(true);
    expect(hp(one, "11076")).toBe(9);
    expect(hp(titled(effects, "505035", "11076", two, true), "11076")).toBe(13);
    expect(find(destroy(one, "11076"), "505035").zone).toBe("removed");
  });
  it.fails("505035:B:1 the title gives Captain Sahír its hit points as the engine attaches it", () => {
    expect(hp(titled(EFFECTS, "505035", "11076"), "11076")).toBe(9);
  });
});
describe("505038:B:1 The Nazgûl, Steel Crown", () => {
  const crowned = (effects: Parameters<typeof tableOf>[0], shown: boolean) => titled(effects, "505038", "141068", { attached: [{ code: RING, to: "dh1" }], staging: [] }, shown);
  lineSpec("505038:B:1", "The One Ring is exhausted, The Witch-king joins the staging area with the Crown (side B shown): Wave 2 and Commander traits, +3 hit points Per Player", (effects) => {
    const one = crowned(effects, true);
    expect(find(one.state, RING).exhausted).toBe(true);
    expect(find(one.state, "141068").zone).toBe("staging");
    expect(hostOf(one.state, "505038")).toBe("141068");
    expect(traitsOk(one, "141068", "Wave 2")).toBe(true);
    expect(hp(one, "141068")).toBe(12);
  });
  lineSpec("505038:B:1", "The One Ring cannot ready (side B shown)", (effects) => {
    const one = crowned(effects, true);
    const readied = run(one.made, syncConstants(one.state, one.made.ctx), { verb: "Ready", target: { kind: "card", id: find(one.state, RING).id } } as never);
    expect(find(readied, RING).exhausted).toBe(true);
  });
  // FAULT: the Forced effect prints "When The Witch-king is destroyed, add it to the victory display and remove Steel Crown from the game"; the engine does neither: The Witch-king goes to the encounter discard pile and Steel Crown goes back to the encounter deck, while the same Forced removal works for the other titles.
  it.fails("505038:B:1 when The Witch-king is destroyed he goes to the victory display and the Crown leaves the game", () => {
    const after = destroy(crowned(EFFECTS, true), "141068", true);
    expect(find(after, "141068").zone).toBe("victory");
    expect(find(after, "505038").zone).toBe("removed");
  });
  it.fails("505038:B:1 the title gives The Witch-king its hit points as the engine attaches it", () => {
    expect(hp(crowned(EFFECTS, false), "141068")).toBe(12);
  });
});
describe("505039:B:1 Uruk-hai Foes, Uruk-hai Commander", () => {
  lineSpec("505039:B:1", "Uglúk is put into play engaged with the first player with the title attached (side B shown): Wave 2 and Commander traits, +3 hit points Per Player, the title leaves with him", (effects) => {
    const one = titled(effects, "505039", "143023", {}, true);
    expect(find(one.state, "143023").zone).toBe("engaged");
    expect(hostOf(one.state, "505039")).toBe("143023");
    expect(traitsOk(one, "143023", "Wave 2")).toBe(true);
    expect(hp(one, "143023")).toBe(9);
    expect(find(destroy(one, "143023"), "505039").zone).toBe("removed");
  });
  lineSpec("505039:B:1", "Action: retreat X to give an enemy engaged with you -X toughness until the end of the phase (side B shown)", (effects) => {
    const one = titled(effects, "505039", "143023", { stage: "505006", progress: 0 }, true);
    const ugluk = find(one.state, "143023").id;
    const before = modifiedStat(syncConstants(one.state, one.made.ctx), one.state.cards[ugluk]!, "toughness", one.made.cards);
    const used = send(opened(one.made, { ...syncConstants(one.state, one.made.ctx), ...opening("Combat") }), { type: "Trigger", cardId: find(one.state, "505039").id, effectId: "505039:action:1" }, one.made.ctx);
    const done = finish(used, one.made.ctx, pick("2", "x2"));
    expect(modifiedStat(done.state, done.state.cards[ugluk]!, "toughness", one.made.cards)).toBeLessThan(before);
    expect(done.state.cards[done.state.questStage ?? ""]?.progress).toBeGreaterThan(0);
  });
  it.fails("505039:B:1 the title gives Uglúk its hit points as the engine attaches it", () => {
    expect(hp(titled(EFFECTS, "505039", "143023"), "143023")).toBe(9);
  });
});
describe("505043:A:1 The Dark Lord Beckons, Setup", () => {
  lineSpec("505043:A:1", "Sauron stays set aside, the rest of the Sauron set is the Villain deck, and the objective flips into the staging area", (effects) => {
    const made = tableOf(effects)({ seats: 1, phase: "Planning", setAside: ["505043", "505057", "505058", "505059"], mirror: { log: [[]] } });
    const id = idOf(made.state, "505043");
    const done = resolveRecords(made.state, made.ctx, "505043", "setup", id, undefined, false);
    expect(find(done.state, "505057").zone).toBe("setAside");
    expect(Object.values(done.state.cards).filter((card) => card.zone === "villainDeck").length).toBeGreaterThan(0);
    expect([done.state.cards[id]?.zone, done.state.cards[id]?.face]).toEqual(["staging", "B"]);
  });
});
