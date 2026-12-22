import { describe, expect, it } from "vitest";

import type { Effect } from "../../../catalog/boundary.ts";
import { EFFECTS } from "../../../effects/index.ts";
import { updateCard } from "../../../rules/core/state.ts";
import { moveCard } from "../../../rules/core/zones.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { answering, drive, fight, fightEnemy, finish, idOf, opened, revealFromTop, send, statOf, tableFromLayout, zoneOf, type Layout, type LayoutTable, type Run } from "../../../../test/harness/scene-kit.ts";

// Audit of the shared sets Pies for the Party deals: Distractions (307028 to 307031) and Ruffians (307044 to 307048), from data/printed/fell-summer.json and docs/scenarios/fell-summer.md, Shared encounter sets.

const [HILLSIDE, TAVERN, SMOKE, TIME] = ["307028", "307029", "307030", "307031"];
const [SNOOPER, THROWER, GANGSTER, BOUNCER, RISE, ROAD, HANKERING] = ["307044", "307045", "307046", "307047", "307048", "307050", "307059"];

const make = (layout: Layout, effects: readonly Effect[] = EFFECTS): LayoutTable => tableFromLayout("pies-for-the-party", { timeCounters: 5, ...layout }, { effects });
const card = (state: LayoutTable["state"], code: string) => state.cards[idOf(state, code)]!;
const stat = (made: LayoutTable, code: string, which: Parameters<typeof statOf>[3], state = made.state): number => statOf(state, made.ctx.cards, code, which);
const count = (state: LayoutTable["state"], code: string, zone: string): number => Object.values(state.cards).filter((one) => one.code === code && one.zone === zone).length;
const revealed = (made: LayoutTable, code: string, pick?: Parameters<typeof finish>[2]) => finish({ state: revealFromTop(made.state, made.ctx, code, []).state, steps: [] }, made.ctx, pick).state;
const attack = (effects: readonly Effect[], shadow: string, enemy: string, layout: Layout, options: Parameters<typeof fightEnemy>[4] = {}) => fightEnemy((asked: Layout) => make(asked, effects), shadow, enemy, layout, options);

/** The players travel to the location and use its Response when it is offered; `offered` says whether it was. */
function arrive(effects: readonly Effect[], code: string, layout: Layout, pick?: Parameters<typeof finish>[2], extra: (made: LayoutTable) => LayoutTable["state"] = (made) => made.state) {
  const made = make({ phase: "Travel", staging: [code, "f0"], ...layout }, effects);
  const state = extra(made);
  const travelled = send(opened(made, state), { type: "Travel", locationId: idOf(state, code) }, made.ctx);
  const offered = travelled.state.window?.kind === "response" || travelled.state.window?.kind === "frameAction";
  if (!offered) return { made, state: travelled.state, offered };
  const used: Run = send(travelled, { type: "Trigger", cardId: idOf(state, code), effectId: `${code}:response:1` }, made.ctx);
  return { made, state: finish(used, made.ctx, pick).state, offered };
}
const hurt = (made: LayoutTable, ...codes: string[]) => ({ ...made.state, cards: { ...made.state.cards, ...Object.fromEntries(codes.map((code) => [idOf(made.state, code), { ...card(made.state, code), damage: 2 }])) } });
const tired = (seats: 1 | 2): Layout => ({ seats, exhaustedCards: ["dh1", "dh2", ...(seats === 2 ? ["dh3"] : [])] });

describe("Distractions: the three Distracting locations", () => {
  for (const [line, code, base] of [["307028:A:1", HILLSIDE, "Sleepy Hillside"], ["307029:A:1", TAVERN, "Tookland Tavern"], ["307030:A:1", SMOKE, "Perfect Smoke Spot"]] as const) {
    lineSpec(line, `${base} gets +2 quest points for each token`, (effects) => {
      const printed = stat(make({ staging: [code] }, effects), code, "questPoints");
      const two = make({ staging: [{ code, resources: 2 }] }, effects);
      expect(stat(two, code, "questPoints")).toBe(printed + 4);
    });
  }

  lineSpec("307028:A:2", "each player decides: the one who pays puts 1 token and heals each of their heroes only", (effects) => {
    const layout: Layout = { seats: 2 };
    const { state, offered } = arrive(effects, HILLSIDE, layout, answering("pass", "pay").pick, (made) => hurt(made, "dh1", "dh3"));
    expect(offered).toBe(true);
    expect([card(state, HILLSIDE).resources, card(state, "dh1").damage, card(state, "dh3").damage]).toEqual([1, 2, 1]);
  });

  it("307028:A:2 with no damaged hero nothing is offered", () => {
    const { state, offered } = arrive(EFFECTS, HILLSIDE, {});
    expect([offered, card(state, HILLSIDE).resources]).toEqual([false, 0]);
  });

  lineSpec("307029:A:2", "each player may place 1 token to ready 1 character: two players, two tokens", (effects) => {
    const { state } = arrive(effects, TAVERN, tired(2), answering("pay", "dh2", "pay", "dh3").pick);
    expect([card(state, TAVERN).resources, card(state, "dh1").exhausted, card(state, "dh2").exhausted, card(state, "dh3").exhausted]).toEqual([2, true, false, false]);
  });

  it("307029:A:2 with no exhausted character nothing is offered", () => {
    expect(arrive(EFFECTS, TAVERN, {}).offered).toBe(false);
  });

  lineSpec("307030:A:2", "each player may place 1 token to reduce their own threat by 2", (effects) => {
    const { state } = arrive(effects, SMOKE, { seats: 2 }, answering("pass", "pay").pick);
    expect([card(state, SMOKE).resources, state.seats[0]!.threat, state.seats[1]!.threat]).toEqual([1, 28, 26]);
  });

  lineSpec("307028:A:3", "Shadow: the defending player exhausts a character they control", (effects) => {
    const done = attack(effects, HILLSIDE, "f0", {}, { pick: answering("dh2").pick });
    expect(card(done.during, "dh2").exhausted).toBe(true);
  });

  it("307028:A:3 with the only other hero exhausted already there is nothing left to exhaust", () => {
    const done = attack(EFFECTS, HILLSIDE, "f0", { exhaustedCards: ["dh2"] });
    expect([card(done.run.state, "dh1").damage, done.run.state.pendingAttack]).toEqual([0, null]);
  });
});

describe("307031 We've Got Time!", () => {
  lineSpec("307031:A:1", "1 token on each Distracting location and 1 more on the active one, and no surge", (effects) => {
    const made = make({ staging: [HILLSIDE, SMOKE, ROAD], active: TAVERN, deck: ["f0"] }, effects);
    const state = revealed(made, TIME);
    expect([card(state, HILLSIDE).resources, card(state, SMOKE).resources, card(state, TAVERN).resources, card(state, ROAD).resources]).toEqual([1, 1, 2, 0]);
    expect(count(state, "f0", "encounterDeck")).toBe(1);
  });

  lineSpec("307031:A:1", "with no Distracting location it gains surge", (effects) => {
    const state = revealed(make({ staging: [ROAD], deck: ["f0"] }, effects), TIME);
    expect(count(state, "f0", "staging")).toBe(1);
  });

  lineSpec("307031:A:2", "Shadow: 2 tokens on a Distracting location", (effects) => {
    const done = attack(effects, TIME, HANKERING, { staging: [HILLSIDE] }, { pick: answering("tokens", HILLSIDE).pick });
    expect([card(done.run.state, HILLSIDE).resources, card(done.run.state, "dh1").damage]).toEqual([2, 1]);
  });

  lineSpec("307031:A:2", "Shadow: or the attacking enemy gets +2 Attack", (effects) => {
    const done = attack(effects, TIME, HANKERING, { staging: [HILLSIDE] }, { pick: answering("attack").pick });
    expect([card(done.run.state, HILLSIDE).resources, card(done.run.state, "dh1").damage]).toEqual([0, 3]);
  });

  it("307031:A:2 with no Distracting location the attack bonus is taken", () => {
    const done = attack(EFFECTS, TIME, HANKERING, {}, { pick: answering("tokens").pick });
    expect(card(done.run.state, "dh1").damage).toBe(3);
  });
});

describe("Ruffians: X is the Threat of the active location", () => {
  // Two East Roads: the active one has Threat 3; Ruffians on the Rise makes it 5.
  const x = (effects: readonly Effect[], code: string, which: Parameters<typeof statOf>[3], layout: Layout) => {
    const made = make({ ...layout, staging: [code, ...(layout.staging ?? [])] }, effects);
    return stat(made, code, which);
  };
  const cases = [["307044:A:1", SNOOPER, "threat", 0], ["307045:A:1", THROWER, "archery", 0], ["307046:A:1", GANGSTER, "attack", 2], ["307047:A:1", BOUNCER, "defense", 1]] as const;
  for (const [line, code, which, printed] of cases) {
    lineSpec(line, `${which}: 1 with no active location, else its current Threat`, (effects) => {
      expect(x(effects, code, which, {})).toBe(printed + 1);
      expect(x(effects, code, which, { active: ROAD, staging: [ROAD] })).toBe(printed + 3);
      expect(x(effects, code, which, { active: ROAD, staging: [ROAD, RISE] })).toBe(printed + 5);
    });
  }

  lineSpec("307044:A:2", "Shadow: threat +2 with an active location", (effects) => {
    const done = attack(effects, SNOOPER, "f0", { active: ROAD });
    expect(done.run.state.seats[0]!.threat).toBe(30);
  });

  lineSpec("307044:A:2", "Shadow: threat +4 with none", (effects) => {
    const done = attack(effects, SNOOPER, "f0", {});
    expect(done.run.state.seats[0]!.threat).toBe(32);
  });

  lineSpec("307045:A:2", "Shadow: +1 Attack with an active location", (effects) => {
    const done = attack(effects, THROWER, HANKERING, { active: ROAD });
    expect(card(done.run.state, "dh1").damage).toBe(2);
  });

  lineSpec("307045:A:2", "Shadow: +2 Attack with none", (effects) => {
    const done = attack(effects, THROWER, HANKERING, {});
    expect(card(done.run.state, "dh1").damage).toBe(3);
  });
});

describe("307047 Burly Bouncer's guarded location", () => {
  lineSpec("307047:A:2", "discards to the first location, holds it facedown out of play, reveals it when it leaves play", (effects) => {
    const made = make({ staging: [ROAD], deck: ["f3", ROAD, "f0"] }, effects);
    const after = revealed(made, BOUNCER);
    expect([count(after, "f3", "encounterDiscard"), count(after, "f0", "encounterDeck"), count(after, ROAD, "staging")]).toEqual([1, 1, 1]);
    // The facedown copy is out of play: the staged East Road counts no other copy.
    const staged = Object.values(after.cards).find((one) => one.code === ROAD && one.zone === "staging")!;
    expect(statOf({ ...after, cards: { [staged.id]: staged, ...after.cards } }, made.ctx.cards, ROAD, "threat")).toBe(2);
    const start = opened(made, { ...after, phase: "Quest", boundaryPhase: "Quest", mode: "questCommit", window: { kind: "pass" } });
    const failed = drive(made, send(start, { type: "Pass" }, made.ctx), (state) => state.phase !== "Quest", answering(BOUNCER).pick).state;
    expect([zoneOf(failed, BOUNCER), count(failed, ROAD, "staging")]).toEqual(["encounterDiscard", 2]);
  });

  it("307047:A:2 destroyed by an attack it also reveals the location", () => {
    const made = make({ deck: [ROAD] });
    const after = revealed(made, BOUNCER);
    const id = idOf(after, BOUNCER);
    const engaged = updateCard(moveCard(after, id, { zone: "engaged", seat: 0 }), id, { damage: 2 });
    const start = opened(made, { ...engaged, phase: "Combat", boundaryPhase: "Combat", mode: "playerAttacks", window: { kind: "playerAttack" } });
    const struck = send(start, { type: "DeclareAttackers", enemyId: id, attackerIds: [made.hero, made.hero2] }, made.ctx);
    const done = fight(made, struck, (state) => state.phase !== "Combat").state;
    expect([zoneOf(done, BOUNCER), count(done, ROAD, "staging")]).toEqual(["encounterDiscard", 1]);
  });
});

describe("307048 Ruffians on the Rise", () => {
  lineSpec("307048:A:1", "each location gets +1 Threat, the active one +2", (effects) => {
    const made = make({ active: TAVERN, staging: [HILLSIDE, RISE] }, effects);
    const plain = make({ active: TAVERN, staging: [HILLSIDE] }, effects);
    expect([stat(made, HILLSIDE, "threat") - stat(plain, HILLSIDE, "threat"), stat(made, TAVERN, "threat") - stat(plain, TAVERN, "threat")]).toEqual([1, 2]);
  });

  lineSpec("307048:A:2", "two players and one staged location: discard to a location and reveal it", (effects) => {
    const state = revealed(make({ seats: 2, staging: [HILLSIDE], deck: ["f3", ROAD, "f0"] }, effects), RISE);
    expect([count(state, "f3", "encounterDiscard"), count(state, ROAD, "staging"), count(state, "f0", "encounterDeck")]).toEqual([1, 1, 1]);
  });

  it("307048:A:2 as many staged locations as players: nothing is discarded", () => {
    const state = revealed(make({ seats: 2, staging: [HILLSIDE, SMOKE], deck: ["f3", ROAD] }), RISE);
    expect([count(state, "f3", "encounterDeck"), count(state, ROAD, "encounterDeck")]).toEqual([1, 1]);
  });

  lineSpec("307048:A:2", "the active location is not in the staging area: one player reveals a location", (effects) => {
    const state = revealed(make({ active: HILLSIDE, deck: [ROAD] }, effects), RISE);
    expect(count(state, ROAD, "staging")).toBe(1);
  });
});
