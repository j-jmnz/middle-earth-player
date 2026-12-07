// Rules: alep.faq-300071, rr.guarded, rr.damage, rr.travel (data/rules/entries.json); ledger lines 300071:A:1, 300071:A:2, 300080:A:1, 300091:B:1, 300092:B:2, 300093:B:3, 300041:A:1, 300081:A:1, 300021:A:2 (docs/scenarios/oaths-of-the-rohirrim/the-horse-lords-ire.md, Table).
// What the table says for The Horse Lord's Ire: the Mounts dial (the Mounts the players control against what the stage needs, who holds each, the warning for Mounts no player controls), Orc Battalion's attackers, and the travel choice's words.
// Each moment is built with the scene kit's layout; the engine decided every number.
import { describe, expect, it } from "vitest";

import { EFFECTS } from "../../effects/index.ts";
import { legalIntents } from "../../rules/engine/reduce.ts";
import { tableFromLayout, type Layout } from "../../../test/harness/scene-kit.ts";

import { attackersLine, attackersMark, attackersSheetNote, attackersShortLine, forcedTravelReasonOf, forcedTravelWords, mountHoldWords, mountLossWords, noVastShortWarning, noVastWarning } from "../readouts/eorl/mounts.ts";
import { MOUNT_LOSS_REASON } from "../readouts/eorl/mounts-words.ts";
import { ASKS } from "../words/asks/the-horse-lords-ire.ts";
import { scenarioDials } from "../readouts/scenario-dials.ts";
import { readoutFor } from "../readouts/readout.ts";
import { sheetFor } from "../choice/sheets.ts";
import type { PickSheet } from "../choice/sheet-types.ts";

const ID = "the-horse-lords-ire";
const STEEDS = "300071";
const table = (layout: Layout) => tableFromLayout(ID, layout, { effects: EFFECTS });
type Made = ReturnType<typeof table>;
const nameOf = (made: Made) => (code: string) => made.cards.get(code)?.name ?? code;
const mounts = (made: Made) => scenarioDials(made.state, made.ctx, nameOf(made)).find((dial) => dial.id === "mounts");
const nameById = (made: Made) => (id: string) => made.cards.get(made.state.cards[id]?.code ?? "")?.name ?? id;

describe("the Mounts dial (300071:A:1, 300091:B:1, 300092:B:2)", () => {
  it("counts the Mounts the players control against the 2 stage 1B needs, and names each Mount's holder", () => {
    const made = table({ stage: "300091", phase: "Quest", staging: [STEEDS, "300073"], claimed: [{ code: "300072", by: "dh1" }] });
    // Brightmane lies unclaimed, so the dial warns: a goal dial keeps its accent look whatever it warns (chrome/threat-dial.tsx), so it is a plain dial with the limit while the warning holds.
    expect(mounts(made)).toMatchObject({ value: 1, limit: 2, word: "1/2", warn: { level: "near" } });
    expect(mounts(made)?.goal).toBeUndefined();
    const calm = table({ stage: "300091", phase: "Quest", staging: [STEEDS], claimed: [{ code: "300072", by: "dh1" }] });
    expect(mounts(calm)).toMatchObject({ value: 1, limit: 2, goal: true });
    expect(mounts(calm)?.warn).toBeUndefined();
    expect(mounts(made)?.lists?.find((list) => list.heading === "Flinthoof")?.lines).toEqual(["Held by dh1"]);
    expect(mounts(made)?.lists?.find((list) => list.heading === "Brightmane")?.lines).toEqual(["In the staging area, waiting to be claimed"]);
  });

  it("needs 3 on stage 2B, and names the player of each Mount two-handed", () => {
    const made = table({ seats: 2, stage: "300092", phase: "Quest", staging: [STEEDS], claimed: [{ code: "300072", by: "dh1" }, { code: "300073", by: "dh3" }] });
    expect(mounts(made)).toMatchObject({ value: 2, limit: 3, word: "2/3" });
    expect(mounts(made)?.lists?.find((list) => list.heading === "Brightmane")?.lines).toEqual(["Held by dh3 (Player 2)"]);
  });

  it("warns, in the panel and on the dial, of the threat Mounts no player controls cost at the end of the round", () => {
    const made = table({ stage: "300092", phase: "Encounter", staging: [STEEDS, "300074", "300073"], claimed: [{ code: "300072", by: "dh1" }], attached: [{ code: "300079", to: "300073", encounter: true, guard: true }] });
    const dial = mounts(made);
    expect(dial?.warn).toMatchObject({ level: "near" });
    expect(dial?.warn?.words).toContain("2 Mounts in play no player controls");
    expect(dial?.lists?.[0]).toEqual({ heading: "Warning", lines: [dial?.warn?.words] });
    expect(dial?.lists?.find((list) => list.heading === "Brightmane")?.lines).toEqual(["Guarded by Pommel-pouncer: no player controls it"]);
    expect(dial?.lists?.find((list) => list.heading === "End of the round")?.lines[0]).toContain("threat rises by 2");
  });

  it("has no warning when every Mount in play is held, and is critical on stage 3B with a Mount held by an enemy", () => {
    const held = table({ stage: "300092", phase: "Quest", staging: [STEEDS], claimed: [{ code: "300072", by: "dh1" }] });
    expect(mounts(held)?.warn).toBeUndefined();
    const lost = table({ stage: "300093", phase: "Encounter", staging: [STEEDS, "300074", "300041"], attached: [{ code: "300041", to: "300074", encounter: true, guard: true }] });
    expect(mounts(lost)?.warn).toMatchObject({ level: "critical" });
    expect(mounts(lost)?.limit).toBeUndefined();
    // The loss ends the game before the round does: no end-of-round row.
    expect(mounts(lost)?.lists?.some((list) => list.heading === "End of the round")).toBe(false);
  });

  it("names the Mount and the enemy on the Defeat sheet when stage 3B lost the game, and says why stage 1B and 2B do not advance", () => {
    const lost = table({ stage: "300093", phase: "Encounter", staging: [STEEDS, "300074", "300041"], attached: [{ code: "300041", to: "300074", encounter: true, guard: true }] });
    expect(mountLossWords({ ...lost.state, lost: true, lossReason: MOUNT_LOSS_REASON }, lost.ctx, nameById(lost))).toBe("Felar\u00f3f is a guarded objective of Orc Battalion: a Mount held by an enemy loses the game.");
    expect(mountLossWords(lost.state, lost.ctx, nameById(lost))).toBeNull();
    // The first Mount a location guards is no loss: the Defeat sheet names the Mount an enemy guards.
    const both = table({ stage: "300093", phase: "Encounter", staging: [STEEDS, "300072", "300074", "300041", "300021"], attached: [{ code: "300021", to: "300072", guard: true }, { code: "300041", to: "300074", encounter: true, guard: true }] });
    expect(mountLossWords({ ...both.state, lost: true, lossReason: MOUNT_LOSS_REASON }, both.ctx, nameById(both))).toBe("Felar\u00f3f is a guarded objective of Orc Battalion: a Mount held by an enemy loses the game.");
    // Stage 1B: 6 quest points, 2 Mounts needed, 1 held. 5 progress on the stage and 1 more reaches 6.
    const one = table({ stage: "300091", phase: "Quest", staging: [STEEDS], claimed: [{ code: "300072", by: "dh1" }] });
    const stage = Object.values(one.state.cards).find((card) => card.code === "300091");
    const word = nameOf(one);
    const flipped = { ...one.state, cards: { ...one.state.cards, [stage?.id ?? ""]: { ...stage!, face: "B" as const, progress: 4 } } };
    expect(mountHoldWords(flipped, one.ctx, 2, word)).toBe("Thieves and Coursers cannot be defeated until the players control 2 Mount objectives");
    expect(mountHoldWords(flipped, one.ctx, 1, word)).toBeNull();
    const two = table({ stage: "300091", phase: "Quest", staging: [STEEDS], claimed: [{ code: "300072", by: "dh1" }, { code: "300073", by: "dh2" }] });
    const twoStage = Object.values(two.state.cards).find((card) => card.code === "300091");
    const enough = { ...two.state, cards: { ...two.state.cards, [twoStage?.id ?? ""]: { ...twoStage!, face: "B" as const, progress: 4 } } };
    expect(mountHoldWords(enough, two.ctx, 2, word), "the players control the 2 Mounts the stage needs").toBeNull();
  });

  it("counts only the progress that lands on the stage: an active location takes its share first, so a margin it soaks leaves no hold line", () => {
    const made = table({ stage: "300091", phase: "Quest", staging: [STEEDS], active: "place", claimed: [{ code: "300072", by: "dh1" }] });
    const stage = Object.values(made.state.cards).find((card) => card.code === "300091");
    const flipped = { ...made.state, cards: { ...made.state.cards, [stage?.id ?? ""]: { ...stage!, face: "B" as const, progress: 4 } } };
    expect(mountHoldWords(flipped, made.ctx, 2, nameOf(made)), "the location (2 quest points) takes both: 4 of 6 on the stage").toBeNull();
    expect(mountHoldWords(flipped, made.ctx, 4, nameOf(made)), "4 progress: 2 on the stage fill it").toContain("cannot be defeated until the players control 2 Mount objectives");
  });

  it("is empty in any other scenario", () => {
    const other = tableFromLayout("the-battle-for-the-beacon", { stage: "300088", phase: "Quest", staging: ["300059", "300070"] }, { effects: EFFECTS });
    expect(scenarioDials(other.state, other.ctx, (code) => code).some((dial) => dial.id === "mounts")).toBe(false);
  });
});

describe("Orc Battalion's attackers (300041:A:1)", () => {
  it("wears the pill with the attackers against the 3 it needs, and its line says an attack by fewer does nothing", () => {
    const made = table({ stage: "300092", phase: "Combat", staging: [STEEDS], engaged: ["300041"] });
    const id = Object.values(made.state.cards).find((card) => card.code === "300041")?.id ?? "";
    expect(attackersMark(made.state, id)).toMatchObject({ word: "Atk 0/3" });
    expect(attackersLine(made.state, id)).toContain("an attack by fewer than 3 deals it no damage");
    // The attack readout and the sheet note say the rule while fewer than 3 characters attack it.
    expect(attackersShortLine(made.state, id, ["a", "b"], "Orc Battalion")).toBe("No damage: Orc Battalion needs 3 attackers (0 of 3)");
    expect(attackersSheetNote(made.state, id)).toContain("Fewer than 3 attackers deal it no damage");
    const other = Object.values(made.state.cards).find((card) => card.code === STEEDS)?.id ?? "";
    expect(attackersMark(made.state, other)).toBeNull();
  });
});

describe("the loss reason of stage 3B (300093:B:3)", () => {
  it("is the reason the record gives, which the Defeat sheet reads", () => {
    const record = EFFECTS.find((effect) => effect.lines.includes("300093:B:3") && effect.instructions.some((instruction) => instruction.verb === "LoseGame"));
    expect(record?.instructions.find((instruction) => instruction.verb === "LoseGame")).toMatchObject({ reason: MOUNT_LOSS_REASON });
  });
});

describe("the travel choice (300081:A:1, 300021:A:2)", () => {
  it("says a vast location cannot be chosen while the Hovel is in play, with the reason for each vast location", () => {
    const made = table({ stage: "300092", phase: "Travel", staging: [STEEDS, "300081", "300022"] });
    const name = nameById(made);
    expect(forcedTravelWords(made.state, name)).toBe("A vast location cannot be chosen while Horse Thieves’ Hovel is in play");
    const vast = Object.values(made.state.cards).find((card) => card.code === "300022")?.id ?? "";
    expect(forcedTravelReasonOf(made.state, made.ctx, vast, name)).toBe("A vast location cannot be chosen while Horse Thieves’ Hovel is in play");
    // A location that is not vast has no such reason.
    const farmhouse = Object.values(made.state.cards).find((card) => card.code === "300081")?.id ?? "";
    expect(forcedTravelReasonOf(made.state, made.ctx, farmhouse, name)).toBeNull();
  });

  it("says each player in the named warning, and drops the names when all four locations do not fit the dock", () => {
    const one = table({ stage: "300091", phase: "Travel", staging: [STEEDS, "300021", "300022"] });
    expect(noVastWarning(one.state, one.ctx, null, nameById(one))).toBe("each player takes 1 damage (Wild Country), exhausts an ally (Endless Grasslands)");
    const all = table({ stage: "300091", phase: "Travel", staging: [STEEDS, "300021", "300022", "300023", "300024"] });
    expect(noVastWarning(all.state, all.ctx, null, nameById(all))).toBe("each player takes 1 damage, exhausts an ally, discards a card, raises threat by 1");
  });

  it("says the forced travel and the Forced effects when no location is picked and the staging area adds no threat", () => {
    const made = table({ stage: "300092", phase: "Travel", staging: [STEEDS, "300081", "300022", "300021"] });
    const cards = new Map(made.ctx.cards);
    for (const code of ["300081", "300022", "300021"]) cards.set(code, { ...made.cards.get(code)!, threat: 0 });
    const ctx = { ...made.ctx, cards };
    const name = nameById(made);
    const sheet = sheetFor(made.state, ctx, legalIntents(made.state, ctx), { card: name, line: () => null }) as PickSheet;
    const said = readoutFor(made.state, ctx, sheet, { key: sheet.key, ids: [], shares: [] }, name)?.result;
    expect(said, "no threat to show, but the two lines are said").toContain("A vast location cannot be chosen while Horse Thieves’ Hovel is in play");
  });

  it("warns of the Forced effects when no vast location would be active, and not when one would", () => {
    const made = table({ stage: "300091", phase: "Travel", staging: [STEEDS, "300021", "300081"] });
    const name = nameById(made);
    const vast = Object.values(made.state.cards).find((card) => card.code === "300021")?.id ?? "";
    const hovel = Object.values(made.state.cards).find((card) => card.code === "300081")?.id ?? "";
    expect(noVastWarning(made.state, made.ctx, vast, name)).toBeNull();
    expect(noVastWarning(made.state, made.ctx, hovel, name)).toBe("each player takes 1 damage (Wild Country)");
    expect(noVastWarning(made.state, made.ctx, null, name)).toBe("each player takes 1 damage (Wild Country)");
    // The readout's condition: for a pick that leaves no vast location active, or for no pick while Do not travel is offered.
    expect(noVastShortWarning(made.state, made.ctx, hovel, false)).toBe("If no vast location is active: 1 Forced effect follows");
    expect(noVastShortWarning(made.state, made.ctx, vast, false)).toBeNull();
    expect(noVastShortWarning(made.state, made.ctx, null, true)).toBe("If no vast location is active: 1 Forced effect follows");
    expect(noVastShortWarning(made.state, made.ctx, null, false)).toBeNull();
  });
});

describe("the choices that give a Mount to an enemy (300093:B:3)", () => {
  it("ask twice on stage 3B, and the second tap names the loss", () => {
    for (const key of ["300076:shadow:1 @0 attach", "300077:forced:1 @0 attach", "300083:whenRevealed:1 @1.0 attach"]) {
      const caution = ASKS[key]?.caution;
      expect(caution?.when, key).toEqual({ kind: "stageIsCurrent", code: "300093" });
      expect(JSON.stringify(caution?.text), key).toContain("loses the game");
    }
  });
});
