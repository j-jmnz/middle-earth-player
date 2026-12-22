import { describe, expect, it } from "vitest";

import type { Effect } from "../../../catalog/boundary.ts";
import { destroyAndAnnounce } from "../../../rules/core/destroy.ts";
import type { EngineStep } from "../../../rules/core/intents.ts";
import { printedOf } from "../../../rules/core/printed.ts";
import { updateCard } from "../../../rules/core/state.ts";
import { spawn } from "../../../rules/core/zones.ts";
import { settle } from "../../../rules/engine/machine.ts";
import { legalTargets, type ScenarioState } from "../../../rules/engine/reduce.ts";
import { syncConstants } from "../../../rules/interpret/constants.ts";
import { optionalEnemies } from "../../../rules/quest/quest.ts";
import { EFFECTS } from "../../../effects/index.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { codesIn, fightEnemy, finish, idOf, opened, resolveRecords, send, statOf, tableFromLayout, type Layout } from "../../../../test/harness/scene-kit.ts";

// Rules: alep.the-mirror-of-galadriel-modular, alep.the-mirror-of-galadriel-retreat, alep.last-gasp, alep.errata.505042, rr.forced (data/rules/entries.json); docs/scenarios/alep-standalone-scenarios/the-mirror-of-galadriel.md (Wave sets of The Shire's Reckoning).
// The three Wave objectives of The Mirror of Galadriel that take a set of The Shire's Reckoning: Wolf-cult (505031), Wolves (505041) and Ruffians (505042).
const ID = "the-mirror-of-galadriel";
const ACTIVE = "505049";
const ACTIVE2 = "505052";
const FACE_B = new Set(["505031", "505041", "505042"]);
const SHIRE = ["307035", "307036", "307037", "307038", "307039", "307040", "307041", "307042", "307043", "307044", "307045", "307046", "307047", "307048"];

// A table with an active location for the first seat (unless the layout says null) and every Wave objective lying on side B.
function build(layout: Layout, effects: readonly Effect[]) {
  const made = tableFromLayout(ID, { active: ACTIVE, mirror: {}, ...layout }, { effects, extra: [...SHIRE, "505031", "505041", "505042"] });
  let state = made.state;
  for (const card of Object.values(state.cards)) if (FACE_B.has(card.code)) state = updateCard(state, card.id, { face: "B" });
  return { ...made, state: syncConstants(state, made.ctx) };
}
type Made = ReturnType<typeof build>;

const progressOn = (state: ScenarioState, code: string): number => state.cards[idOf(state, code)]?.progress ?? 0;

// The enemy is destroyed, and the choices that follow are answered: the first option, or what `pick` says.
function destroy(made: Made, code: string, pick?: (state: ScenarioState) => string) {
  const id = idOf(made.state, code);
  const card = made.state.cards[id]!;
  const steps: EngineStep[] = [];
  const gone = settle({ ...destroyAndAnnounce(made.state, card, printedOf(made.ctx.cards, card.code), made.ctx.cards, steps), window: null, mode: "stopped" as const }, made.ctx, steps);
  return finish({ state: gone, steps }, made.ctx, pick);
}

describe("the Setup of the three Wave objectives", () => {
  const built = (code: string) => {
    const made = build({ phase: "Planning" }, EFFECTS);
    const spawned = spawn(made.state, code, { zone: "setAside" });
    const after = resolveRecords(spawned.state, made.ctx, code, "setup", spawned.id).state;
    const codes = (zone: "wave1Deck" | "wave2Deck") => (after.piles?.[zone] ?? []).map((id) => after.cards[id]?.code ?? "").sort();
    return { after, codes, card: after.cards[spawned.id]! };
  };
  const copies = (...pairs: readonly (readonly [string, number])[]) => pairs.flatMap(([code, count]) => Array<string>(count).fill(code));

  it("505031:A:1 makes the Wave 1 deck of the Wolf-cult set and sets the card aside on side B", () => {
    const { codes, card } = built("505031");
    expect(codes("wave1Deck")).toEqual(copies(["307040", 2], ["307041", 2], ["307042", 2], ["307043", 2]));
    expect([card.zone, card.face]).toEqual(["setAside", "B"]);
  });

  it("505041:A:1 makes the Wave 2 deck of the Wolves set with Great Wolf set aside", () => {
    const { after, codes } = built("505041");
    expect(codes("wave2Deck")).toEqual(copies(["307035", 3], ["307036", 2], ["307037", 2], ["307038", 2]));
    expect(codesIn(after, "setAside")).toContain("307039");
  });

  it("505042:A:1 makes the Wave 2 deck of the Ruffians set without Ruffians on the Rise", () => {
    const { after, codes } = built("505042");
    expect(codes("wave2Deck")).toEqual(copies(["307044", 2], ["307045", 2], ["307046", 2], ["307047", 2]));
    expect(Object.values(after.cards).some((card) => card.code === "307048")).toBe(false);
  });
});

lineSpec("505031:B:1", "Salone Wolf-claw: 3 plus 2 per player hit points", (effects) => {
  expect(statOf(build({ phase: "Planning", staging: ["505031"] }, effects).state, build({ phase: "Planning" }, effects).ctx.cards, "505031", "hitPoints")).toBe(5);
});

lineSpec("505031:B:1", "Salone: every enemy destroyed retreats 2 for the player engaged with it, himself included", (effects) => {
  const plain = destroy(build({ phase: "Planning", staging: ["505031"], engaged: [{ code: "307035", seat: 0 }] }, effects), "307035");
  expect(progressOn(plain.state, ACTIVE)).toBe(2);
  const own = destroy(build({ phase: "Planning", engaged: [{ code: "505031", seat: 0 }] }, effects), "505031");
  expect(progressOn(own.state, ACTIVE)).toBe(2);
  const other = destroy(build({ seats: 2, phase: "Planning", staging: ["505031"], engaged: [{ code: "307035", seat: 1 }], mirror: { second: ACTIVE2 } }, effects), "307035");
  expect([progressOn(other.state, ACTIVE), progressOn(other.state, ACTIVE2)]).toEqual([0, 2]);
  // An enemy of the staging area is the first player's (alep.last-gasp).
  const staged = destroy(build({ seats: 2, phase: "Planning", staging: ["505031", "307035"], mirror: { second: ACTIVE2 } }, effects), "307035");
  expect([progressOn(staged.state, ACTIVE), progressOn(staged.state, ACTIVE2)]).toEqual([2, 0]);
});

lineSpec("505031:B:1", "Salone: an enemy with a Last Gasp of its own has both, in the order the first player chooses", (effects) => {
  const made = build({ phase: "Planning", staging: ["505031"], engaged: [{ code: "307043", seat: 0 }], deck: ["307035"] }, effects);
  const offered: string[][] = [];
  const done = destroy(made, "307043", (state) => {
    const window = state.window;
    if (window?.kind !== "choose") return "";
    offered.push(window.options.map((id) => state.cards[id]?.code ?? id));
    return window.options.find((id) => state.cards[id]?.code === "505031") ?? window.options[0] ?? "";
  });
  expect(offered[0]?.sort()).toEqual(["307043", "505031"]);
  expect(progressOn(done.state, ACTIVE)).toBe(2);
  // Wolf Priestess's own: an encounter card is revealed.
  expect(done.state.cards[idOf(done.state, "307035")]?.zone).toBe("staging");
});

lineSpec("505041:B:1", "Darkling Dour-wolf: Great Wolf comes into play engaged with the first player with the Title, Wave 2 and Commander, and 4 hit points per player more", (effects) => {
  const made = build({ seats: 2, phase: "Planning", setAside: ["307039", "505041"], mirror: { second: ACTIVE2 } }, effects);
  const run = resolveRecords(made.state, made.ctx, "505041", "whenRevealed", idOf(made.state, "505041"));
  const wolf = run.state.cards[idOf(run.state, "307039")]!;
  expect([wolf.zone, wolf.controller]).toEqual(["engaged", 0]);
  expect(run.state.cards[idOf(run.state, "505041")]?.host).toBe(wolf.id);
  expect(statOf(run.state, made.ctx.cards, "307039", "hitPoints")).toBe(4 + 8);
  const gone = destroy({ ...made, state: run.state }, "307039");
  expect(gone.state.cards[idOf(gone.state, "307039")]?.zone).toBe("victory");
  expect(gone.state.cards[idOf(gone.state, "505041")]?.zone).toBe("removed");
});

lineSpec("505042:B:1", "Perp Lewis: 6 plus 4 per player hit points, and a Brigand is optionally engaged only by a player with an active location", (effects) => {
  const table = (active: string | undefined) => build({ phase: "Encounter", active, staging: ["505042", "307046"] }, effects);
  const open = table(ACTIVE);
  expect(statOf(open.state, open.ctx.cards, "505042", "hitPoints")).toBe(10);
  expect(optionalEnemies(open.state, open.ctx.cards, 0)).toHaveLength(2);
  const barred = table(undefined);
  expect(optionalEnemies(barred.state, barred.ctx.cards, 0)).toEqual([]);
  expect(legalTargets(send(opened(barred), { type: "DeclineEngage" }, barred.ctx).state, { type: "Engage" }, barred.ctx)).toEqual([]);
  // A revealed wave card is engaged by choice, so it is not offered to that player either.
  const offered = (made: Made) => {
    const id = idOf(made.state, "307046");
    const effect: Effect = { id: "307046:forced:9", cardCode: "307046", lines: ["307046:A:1"], timing: "forced", instructions: [{ verb: "OfferWaveEngage", id }] };
    const after = resolveRecords(made.state, { ...made.ctx, effects: [...made.ctx.effects.filter((one) => one.cardCode !== "307046"), effect] }, "307046", "forced", id).state;
    return after.cards[id]?.zone;
  };
  expect([offered(open), offered(barred)]).toEqual(["engaged", "staging"]);
  // Each player's own active location.
  const two = build({ seats: 2, phase: "Encounter", active: undefined, staging: ["505042", "307046"], mirror: { second: ACTIVE2 } }, effects);
  expect(optionalEnemies(two.state, two.ctx.cards, 0)).toEqual([]);
  expect(optionalEnemies(two.state, two.ctx.cards, 1)).toHaveLength(2);
});

lineSpec("505042:B:2", "Perp Lewis: after a player engages a Brigand enemy they retreat 2 or give their active location +2 Threat for the round", (effects) => {
  const taken = (option: string, seats: 1 | 2 = 1) => {
    const made = build({ seats, phase: "Encounter", staging: ["505042", "307046"], ...(seats > 1 ? { mirror: { second: ACTIVE2 } } : {}) }, effects);
    const offered: string[][] = [];
    let play = opened(made);
    if (seats > 1) play = send(play, { type: "DeclineEngage" }, made.ctx);
    play = send(play, { type: "Engage", enemyId: idOf(play.state, "307046") }, made.ctx);
    play = finish(play, made.ctx, (state) => (state.window?.kind === "choose" ? (offered.push([...state.window.options]), option) : ""));
    return { made, run: play, offered };
  };
  const back = taken("retreat");
  expect(back.offered[0]).toEqual(["retreat", "threat"]);
  expect(progressOn(back.run.state, ACTIVE)).toBe(2);
  const threat = taken("threat");
  const base = printedOf(threat.made.ctx.cards, ACTIVE).threat ?? 0;
  expect(statOf(threat.run.state, threat.made.ctx.cards, ACTIVE, "threat")).toBe(base + 2);
  expect(progressOn(threat.run.state, ACTIVE)).toBe(0);
  const second = taken("retreat", 2);
  expect([progressOn(second.run.state, ACTIVE), progressOn(second.run.state, ACTIVE2)]).toEqual([0, 2]);
});

describe("the sets of The Shire's Reckoning beside the Mirror's active locations", () => {
  it("307046:A:1 a Ruffian's X is the Threat of the active location of the player engaged with it, 1 with none", () => {
    const made = build({ seats: 2, phase: "Planning", engaged: [{ code: "307046", seat: 1 }], mirror: { second: ACTIVE2 } }, EFFECTS);
    const printed = printedOf(made.ctx.cards, "307046").attack ?? 0;
    expect(statOf(made.state, made.ctx.cards, "307046", "attack")).toBe(printed + (printedOf(made.ctx.cards, ACTIVE2).threat ?? 0));
    const none = build({ seats: 2, phase: "Planning", engaged: [{ code: "307046", seat: 1 }] }, EFFECTS);
    expect(statOf(none.state, none.ctx.cards, "307046", "attack")).toBe(printed + 1);
  });

  it("307036:A:1 Scout Wolf reveals a location dealt to it as a shadow card", () => {
    const fight = fightEnemy((layout: Layout) => build(layout, EFFECTS), "505047", "307036", {});
    expect(fight.run.state.cards[idOf(fight.run.state, "505047")]?.zone).toBe("staging");
  });

  it("307035:A:1 Savage Pup attacks again after a shadow card with no shadow effect", () => {
    const fight = fightEnemy((layout: Layout) => build(layout, EFFECTS), "505045", "307035", {});
    expect(fight.run.state.encounterDeck.length).toBe(2);
  });
});
