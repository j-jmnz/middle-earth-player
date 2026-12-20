import { beforeAll, describe, expect, it } from "vitest";

import type { Effect, Instruction } from "../../src/catalog/boundary.ts";
import { EFFECTS } from "../../src/effects/index.ts";

import { formatIdle } from "./idle.ts";
import { KNOWN_IDLE, staleKnownIdle } from "./idle-known.ts";
import { playGame } from "./encounter-games.ts";
import { encounterWorld } from "./encounter-world.ts";
import { smokeCard, smokeWorld, type SmokeWorld } from "./run.ts";

// The idle check of the card smoke (scripts/card-smoke/idle.ts): an Action that is offered, used and changes nothing is reported, one that changes the table is not. Sam Gamgee (141002) is
// on the table from the start of the smoke game, so an Action added to his records is offered there.
const SAM = "141002";
// The ids KNOWN_IDLE held when its cap was written: the list may shrink, never grow (a new entry is a fault to fix through potential.ts, not to list).
const HELD_KNOWN_IDLE: readonly string[] = ["22146:response:1"];

let world: SmokeWorld;
beforeAll(async () => {
  world = await smokeWorld([SAM]);
}, 60_000);

const action = (id: string, instructions: Instruction[]): Effect => ({ id, cardCode: SAM, lines: [`${SAM}:A:1`], timing: "action", instructions });
const withRecord = (record: Effect) => ({ ...world, ctx: { ...world.ctx, effects: [...EFFECTS, record] } });

describe("the idle check of the card smoke", () => {
  it("reports an Action that was offered, used and changed nothing, with its record id", () => {
    // SwitchActor only says who carries out the steps after it: the engine cannot tell the Action does nothing, and the table does not move.
    const idle = action(`${SAM}:action:98`, [{ verb: "SwitchActor", to: "picked" }]);
    const summary = smokeCard(SAM, { world: withRecord(idle) });
    expect(summary.problems).toEqual([]);
    expect(summary.idle.map((hit) => hit.recordId)).toContain(idle.id);
    expect(formatIdle(summary.idle[0]!)).toContain(`offered ${summary.idle[0]!.recordId} and it changed nothing`);
  });

  it("does not report an Action that changes the table", () => {
    const draws = action(`${SAM}:action:97`, [{ verb: "Draw", amount: 1 }]);
    const summary = smokeCard(SAM, { world: withRecord(draws) });
    expect(summary.problems).toEqual([]);
    expect(summary.idle.map((hit) => hit.recordId)).not.toContain(draws.id);
  });

  it("holds no known idle ability whose record is gone", () => {
    expect(staleKnownIdle()).toEqual([]);
    expect(Object.values(KNOWN_IDLE).every((reason) => reason.length > 20)).toBe(true);
  });

  it("holds no known idle entry that the list did not hold before", () => {
    expect(Object.keys(KNOWN_IDLE).filter((id) => !HELD_KNOWN_IDLE.includes(id)), "fix the record instead of listing it").toEqual([]);
  });

  // Bilbo's Magic Ring (503011:A:2) cancels the 1 damage Tom, Bert, and William's excess point dealt to Bilbo; the next excess point deals it again in the same intent, so the table after the Response equals the table after its cost.
  // Game 970832 of the Hobbit soak reaches that moment (Bilbo the only other character, two excess points).
  it("does not report a Response whose spared damage the next excess point of the attack deals again", async () => {
    const summary = playGame(await encounterWorld("alep-the-hobbit"), 970832);
    expect(summary.problem).toBeNull();
    expect(summary.idle.map((hit) => hit.recordId)).not.toContain("503011:response:1");
  }, 60_000);
});
