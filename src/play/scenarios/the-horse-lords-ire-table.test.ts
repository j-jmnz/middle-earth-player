// Rules: alep.faq-300071, rr.guarded, rr.damage, rr.travel (data/rules/entries.json); ledger lines 300071:A:1, 300071:A:2, 300080:A:1, 300091:B:1, 300092:B:2, 300093:B:3, 300041:A:1, 300081:A:1, 300021:A:2 (docs/scenarios/oaths-of-the-rohirrim/the-horse-lords-ire.md, Table).
// What the table says for The Horse Lord's Ire: the Mounts dial (the Mounts the players control against what the stage needs, who holds each, the warning for Mounts no player controls), Orc Battalion's attackers, and the travel choice's words.
// Each moment is built with the scene kit's layout; the engine decided every number.
import { describe, expect, it } from "vitest";

import { EFFECTS } from "../../effects/index.ts";
import { tableFromLayout, type Layout } from "../../../test/harness/scene-kit.ts";

import { attackersLine, attackersMark, forcedTravelReasonOf, forcedTravelWords, noVastShortWarning, noVastWarning } from "../readouts/eorl/mounts.ts";
import { ASKS } from "../words/asks/the-horse-lords-ire.ts";
import { scenarioDials } from "../readouts/scenario-dials.ts";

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
    expect(mounts(made)).toMatchObject({ value: 1, limit: 2, goal: true, word: "1/2" });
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
    const other = Object.values(made.state.cards).find((card) => card.code === STEEDS)?.id ?? "";
    expect(attackersMark(made.state, other)).toBeNull();
  });
});

describe("the travel choice (300081:A:1, 300021:A:2)", () => {
  it("says a vast location cannot be chosen while the Hovel is in play, with the reason for each vast location", () => {
    const made = table({ stage: "300092", phase: "Travel", staging: [STEEDS, "300081", "300022"] });
    const name = nameById(made);
    expect(forcedTravelWords(made.state, name)).toContain("a vast location cannot be chosen");
    const vast = Object.values(made.state.cards).find((card) => card.code === "300022")?.id ?? "";
    expect(forcedTravelReasonOf(made.state, made.ctx, vast, name)).toContain("makes the players travel to a non-vast location");
  });

  it("warns of the Forced effects when no vast location would be active, and not when one would", () => {
    const made = table({ stage: "300091", phase: "Travel", staging: [STEEDS, "300021", "300081"] });
    const name = nameById(made);
    const vast = Object.values(made.state.cards).find((card) => card.code === "300021")?.id ?? "";
    const hovel = Object.values(made.state.cards).find((card) => card.code === "300081")?.id ?? "";
    expect(noVastWarning(made.state, made.ctx, vast, name)).toBeNull();
    expect(noVastWarning(made.state, made.ctx, hovel, name)).toContain("Wild Country: each player deals 1 damage to a character they control");
    expect(noVastWarning(made.state, made.ctx, null, name)).toContain("No vast active location at the end of the travel phase");
    expect(noVastShortWarning(made.state, made.ctx, hovel)).toBe("No vast location active: 1 Forced effect follow");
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
