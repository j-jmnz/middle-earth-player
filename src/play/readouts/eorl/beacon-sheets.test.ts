// Rules: rr.cancel, rr.damage (data/rules/entries.json); ledger lines 300067:A:1, 300068:A:1, 300070:B:3, 300088:B:1 (docs/scenarios/oaths-of-the-rohirrim/the-battle-for-the-beacon.md, Table).
// What the sheets of The Battle for the Beacon say before the tap that can lose the game: each "Deal N damage to Erelas Beacon" row with the damage it would stand at and a second tap when it reaches the last hit point, and the amounts of Defend the Beacon's Response
// with the progress each leaves and a second tap when the last one goes (2B loses at once, 3B at the end of the round).
import { describe, expect, it } from "vitest";

import { EFFECTS } from "../../../effects/index.ts";
import { legalIntents } from "../../../rules/engine/legal.ts";
import { reduce } from "../../../rules/engine/reduce.ts";
import { pushCardEffects } from "../../../rules/interpret/effect-frames.ts";
import { settle } from "../../../rules/engine/machine.ts";
import type { EngineStep } from "../../../rules/core/intents.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";
import { spawn } from "../../../rules/core/zones.ts";
import { run as runInstruction, tableFromLayout, type Layout } from "../../../../test/harness/scene-kit.ts";

import { sheetFor } from "../../choice/sheets.ts";
import type { PickSheet, SheetNames, TriggerSheet } from "../../choice/sheet-types.ts";

const BEACON = "300059";
const QUEST = "300070";
const table = (layout: Layout) => tableFromLayout("the-battle-for-the-beacon", layout, { effects: EFFECTS });
type Made = ReturnType<typeof table>;
const namesOf = (made: Made, state: ScenarioState): SheetNames => ({ card: (id) => made.cards.get(state.cards[id]?.code ?? "")?.name ?? id, line: () => null });
const caution = (option: PickSheet["options"][number]): string | undefined => ("caution" in option ? option.caution : undefined);

// The sheet of the Choose a When Revealed card's record asks first.
function revealed(made: Made, code: string): { sheet: PickSheet; state: ScenarioState } {
  const spawned = spawn(made.state, code, { zone: "staging" });
  const steps: EngineStep[] = [];
  const effects = made.ctx.effects.filter((effect) => effect.cardCode === code && effect.timing === "whenRevealed");
  const pushed = pushCardEffects(spawned.state, "whenRevealed", spawned.id, spawned.state.firstPlayer, false, effects, made.ctx, steps);
  const state = settle({ ...pushed, window: null, mode: "stopped" }, made.ctx, steps);
  const sheet = sheetFor(state, made.ctx, legalIntents(state, made.ctx), namesOf(made, state));
  if (sheet?.kind !== "pick") throw new Error(`no pick sheet: ${JSON.stringify(state.window)}`);
  return { sheet, state };
}

const beaconRow = (sheet: PickSheet) => sheet.options.find((option) => option.id === "beacon");

describe("a row that deals damage to Erelas Beacon (300067:A:1)", () => {
  it("says the damage the Beacon would stand at against its hit points, and asks twice only when it reaches the last one", () => {
    const early = revealed(table({ stage: "300088", phase: "Encounter", play: ["ally", "ally"], staging: [{ code: BEACON, damage: 2 }, { code: QUEST }] }), "300067").sheet;
    expect(beaconRow(early)?.label).toBe("Deal 1 damage to Erelas Beacon (3 of 5 damage)");
    expect(caution(beaconRow(early)!)).toBeUndefined();
    const last = revealed(table({ stage: "300088", phase: "Encounter", play: ["ally", "ally"], staging: [{ code: BEACON, damage: 4 }, { code: QUEST }] }), "300067").sheet;
    expect(beaconRow(last)?.label).toBe("Deal 1 damage to Erelas Beacon (5 of 5 damage)");
    expect(caution(beaconRow(last)!)).toBe("Tap again: the damage reaches the last hit point of Erelas Beacon and the players lose the game");
  });

  it("names Defend the Beacon's cancel only while it shows with progress to remove", () => {
    const cancel = revealed(table({ stage: "300088", phase: "Encounter", play: ["ally", "ally"], staging: [{ code: BEACON, damage: 4 }, { code: QUEST, progress: 2, upgraded: true }] }), "300067").sheet;
    expect(caution(beaconRow(cancel)!)).toContain("unless Defend the Beacon cancels it");
    const bare = revealed(table({ stage: "300088", phase: "Encounter", play: ["ally", "ally"], staging: [{ code: BEACON, damage: 4 }, { code: QUEST, progress: 0, upgraded: true }] }), "300067").sheet;
    expect(caution(beaconRow(bare)!)).not.toContain("unless");
  });

  it("counts the 2 damage of Another Wave (300068:A:1) and caps the count at the hit points", () => {
    const wave = revealed(table({ stage: "300088", phase: "Encounter", play: ["ally", "ally"], staging: [{ code: BEACON, damage: 4 }, { code: QUEST, progress: 1, upgraded: true }] }), "300068").sheet;
    expect(beaconRow(wave)?.label).toBe("Deal 2 damage to Erelas Beacon (5 of 5 damage)");
    expect(caution(beaconRow(wave)!)).toContain("lose the game");
    const one = revealed(table({ stage: "300088", phase: "Encounter", play: ["ally", "ally"], staging: [{ code: BEACON, damage: 3 }, { code: QUEST, progress: 1, upgraded: true }] }), "300068").sheet;
    expect(caution(beaconRow(one)!)).toContain("lose the game");
    const safe = revealed(table({ stage: "300088", phase: "Encounter", play: ["ally", "ally"], staging: [{ code: BEACON, damage: 2 }, { code: QUEST, progress: 1, upgraded: true }] }), "300068").sheet;
    expect(caution(beaconRow(safe)!)).toBeUndefined();
  });
});

// The Response of Defend the Beacon after 2 damage on the Beacon.
function offered(made: Made, damage: number): ScenarioState {
  const hit = runInstruction(made, made.state, { verb: "DamageBeacon", amount: damage });
  return hit;
}

describe("the amount of progress Defend the Beacon removes (300070:B:3)", () => {
  const stage = (code: string, progress: number) => table({ stage: code, phase: "Encounter", staging: [{ code: BEACON, damage: 0 }, { code: QUEST, progress, upgraded: true }] });

  function amountSheet(made: Made, damage: number): PickSheet {
    const hit = offered(made, damage);
    const intent = legalIntents(hit, made.ctx).flatMap((one) => (one.type === "Trigger" && one.effectId === "300070:response:1" ? [one] : []))[0];
    if (!intent) throw new Error("no Response");
    const done = reduce(hit, { type: "Trigger", cardId: intent.cardId, effectId: intent.effectId }, made.ctx);
    if (!done.ok) throw new Error(`refused: ${JSON.stringify(done)}`);
    const sheet = sheetFor(done.state, made.ctx, legalIntents(done.state, made.ctx), namesOf(made, done.state));
    if (sheet?.kind !== "pick") throw new Error(`no pick sheet: ${JSON.stringify(done.state.window)}`);
    return sheet;
  }

  it("shows the progress each amount leaves and asks twice for the last one on stage 2B: the players lose at once", () => {
    const sheet = amountSheet(stage("300089", 2), 2);
    expect(sheet.options.map((option) => [option.label, caution(option)])).toEqual([
      ["Remove 1 progress (1 left)", undefined],
      ["Remove 2 progress (0 left, flips to Reclaim the Beacon)", "Tap again: Defend the Beacon flips back to Reclaim the Beacon and the players lose at once"],
    ]);
    expect(sheet.note).toContain("Removing the last progress flips Defend the Beacon back to Reclaim the Beacon");
  });

  it("names the loss at the end of the round on stage 3B", () => {
    const sheet = amountSheet(stage("300090", 2), 2);
    expect(caution(sheet.options[1]!)).toContain("lose at the end of the round");
  });

  it("asks twice on no amount on stage 1B, where Reclaim the Beacon loses nothing", () => {
    const sheet = amountSheet(stage("300088", 2), 2);
    expect(sheet.options.map((option) => caution(option))).toEqual([undefined, undefined]);
    expect(sheet.options[1]?.label).toContain("flips to Reclaim the Beacon");
  });

  it("asks twice on the Response itself when its one progress is the last (the amount is not asked)", () => {
    const made = stage("300089", 1);
    const hit = offered(made, 2);
    const sheet = sheetFor(hit, made.ctx, legalIntents(hit, made.ctx), namesOf(made, hit));
    const trigger = sheet as TriggerSheet;
    expect(trigger.kind).toBe("trigger");
    const option = trigger.options.find((one) => one.effectId === "300070:response:1");
    expect(option?.caution).toBe("Tap again: Defend the Beacon flips back to Reclaim the Beacon and the players lose at once");
    const spare = stage("300089", 3);
    const spareHit = offered(spare, 2);
    const spareSheet = sheetFor(spareHit, spare.ctx, legalIntents(spareHit, spare.ctx), namesOf(spare, spareHit)) as TriggerSheet;
    expect(spareSheet.options.find((one) => one.effectId === "300070:response:1")?.caution).toBeUndefined();
  });
});
