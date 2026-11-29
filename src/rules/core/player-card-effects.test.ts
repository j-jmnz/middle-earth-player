// Rules: rr.ownership-and-control, rr.objective-cards, hrd.objective-heroes, rr.immune, rr.ready, rr.drawing-cards (data/rules/entries.json). One check for each kind of effect that asks whether its source is a player card (`isPlayerCard`): an objective ally of a scenario is no player card, a hero is.
import { describe, expect, it } from "vitest";

import { EFFECTS } from "../../effects/index.ts";
import { idOf, run, tableFromLayout, type Layout } from "../../../test/harness/scene-kit.ts";
import { encounterRaised, playerSource } from "../families/quest/threat.ts";
import { fromPlayerCard } from "./holder-classes.ts";
import type { Modifier } from "./state.ts";

const SID = "the-land-of-sorrow";
const FARIN = "22126";
const GRIMA = "07016";
const MENDOR = "01135";
const NALIR = "08068";
const ELFHELM = "02100";
const table = (layout: Layout) => tableFromLayout(SID, layout, { effects: EFFECTS, extra: [GRIMA, MENDOR, NALIR, ELFHELM] });
const LORGAN = "22119";

describe("effects of an objective ally and of a hero", () => {
  it("ready and draw read the source: Mendor and Gríma are no player source, a hero is (playerSource)", () => {
    const made = table({ play: [GRIMA, MENDOR] });
    for (const code of [GRIMA, MENDOR]) expect(playerSource(made.state, idOf(made.state, code), made.ctx), code).toBe(false);
    expect(playerSource(made.state, idOf(made.state, "dh1"), made.ctx)).toBe(true);
  });
  it("damage to each enemy: Farin's reaches a Warden, immune to player card effects, a hero's does not", () => {
    const made = table({ staging: [LORGAN], play: [FARIN] });
    const damage = (source: string): number => run(made, made.state, { verb: "DamageEach", amount: 1, pick: { type: "enemy", control: "any", staging: true } }, { sourceId: idOf(made.state, source) }).cards[idOf(made.state, LORGAN)]?.damage ?? 0;
    expect(damage(FARIN)).toBe(1);
    expect(damage("dh1")).toBe(0);
  });
  it("a threat raise by an objective ally is an encounter card effect, announced to Elfhelm (02100); a hero's raise is not", () => {
    const made = table({ play: [NALIR, ELFHELM] });
    const heard = (source: string): boolean => (encounterRaised(made.state, [0], idOf(made.state, source), made.ctx).pendingEvents ?? []).some((event) => event.trigger === "threatRaisedByEncounter");
    expect(heard(NALIR)).toBe(true);
    expect(heard("dh1")).toBe(false);
  });
  it("a modifier an objective ally gives is no player card's modifier (the willpower bar of Frozen Silverlode, 901306)", () => {
    const made = table({ play: [GRIMA] });
    const modifier = (source: string): Modifier => ({ instanceId: idOf(made.state, "dh1"), sourceId: idOf(made.state, source), stat: "willpower", amount: 1, until: "whileSourceInPlay" });
    expect(fromPlayerCard(made.state, modifier(GRIMA), made.ctx.cards)).toBe(false);
    expect(fromPlayerCard(made.state, modifier("dh2"), made.ctx.cards)).toBe(true);
  });
});
