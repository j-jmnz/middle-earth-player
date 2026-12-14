// Rules: mec109.toughness, rr.step-6-8-3 (data/rules/entries.json).
// The attack readout says the damage the engine places on an enemy with Toughness: the attack less its Defense, then less its
// Toughness (keyword-flags.ts, toughnessOf), as placeDamage takes it off. Soldier of Isengard prints Toughness 1 (143036:A:1),
// Uruk-hai Fighter Toughness 2 (143064:A:1).
import { beforeAll, describe, expect, it } from "vitest";

import { EFFECTS } from "../../effects/index.ts";
import { addModifier } from "../../rules/core/modified-stat.ts";
import { definePrinted } from "../../rules/core/printed.ts";
import type { ScenarioState } from "../../rules/core/state.ts";
import type { Sheet } from "../choice/sheet-types.ts";
import { starterBase } from "../../../test/scenarios/a-shadow-of-the-past/starter-scene.ts";
import { loadPrinted } from "../../../test/harness/catalog.ts";
import { idsOf } from "../../../test/harness/scene.ts";
import { attacking, playerTableFor } from "../../../test/harness/player-table.ts";
import { readoutFor } from "./readout.ts";

const SOLDIER = "143036";
const FIGHTER = "143064";
// Stand-in heroes with Attack 2 and Attack 4; a stand-in enemy with Defense 1 and no Toughness.
const BLADE = "blade";
const AXE = "axe";
const PLAIN = "plain";

let base: Awaited<ReturnType<typeof starterBase>>;
const table = playerTableFor(() => base);

beforeAll(async () => {
  const starter = await starterBase();
  const cards = new Map([...starter.cards, ...(await loadPrinted([SOLDIER, FIGHTER]))]);
  cards.set(BLADE, definePrinted({ code: BLADE, name: "Blade", type: "hero", threat: 8, willpower: 1, attack: 2, defense: 1, health: 5 }));
  cards.set(AXE, definePrinted({ code: AXE, name: "Axe", type: "hero", threat: 8, willpower: 1, attack: 4, defense: 1, health: 5 }));
  cards.set(PLAIN, definePrinted({ code: PLAIN, name: "Plain", type: "enemy", threat: 2, engagementCost: 50, attack: 1, defense: 1, health: 4 }));
  base = { ...starter, cards };
});

// The readout's words for an attack on `enemy` with `attacker`: dealt (the strike open), or while the attackers are picked
// (the attack sheet's build, with the line on what destroys the enemy). `held` gives the enemy that much Toughness from an effect.
function words(enemy: string, attacker: string, opts: { picking?: boolean; held?: number } = {}): string | null | undefined {
  const tab = table(EFFECTS, { heroes: [{ code: BLADE, seat: 0 }, { code: AXE, seat: 0 }], engaged: [{ code: enemy, seat: 0 }] });
  const [enemyId, attackerId] = [idsOf(tab, enemy), idsOf(tab, attacker)];
  const open = attacking(tab.state);
  const state: ScenarioState = opts.held ? addModifier(open, enemyId, enemyId, "toughness", opts.held, "endOfRound") : open;
  if (!opts.picking) return readoutFor({ ...state, pendingStrike: { seat: 0, enemyId, attackerIds: [attackerId] } }, tab.ctx, null, null, (id) => id)?.result;
  const sheet: Sheet = { kind: "multi", key: "attack", step: "Combat", title: "Attack", note: null, verb: "Attack", options: [{ id: attackerId, label: attacker, code: attacker }], build: { kind: "attack", enemyId }, allowEmpty: false, preselected: [], alternative: null };
  return readoutFor(state, tab.ctx, sheet, { key: "attack", ids: [attackerId], shares: [] }, (id) => id)?.result;
}

describe("the attack readout and Toughness", () => {
  it("143036:A:1 says no damage when Toughness 1 takes all the damage of Attack 2 against Defense 1", () => {
    expect(words(SOLDIER, BLADE)).toBe("No damage after Toughness 1");
  });

  it("143036:A:1 says 2 damage for Attack 4 against Defense 1", () => {
    expect(words(SOLDIER, AXE)).toBe("2 damage after Toughness 1");
  });

  it("143064:A:1 takes Toughness 2 off the 2 damage of Attack 4 against Defense 2", () => {
    expect(words(FIGHTER, AXE)).toBe("No damage after Toughness 2");
  });

  it("143036:A:1 says what destroys it while the attackers are picked, counted before Toughness", () => {
    expect(words(SOLDIER, BLADE, { picking: true })).toBe("No damage after Toughness 1; 4 more damage destroys it");
  });

  it("adds the Toughness an effect gives to the printed one (143043:A:2 gives Toughness 2)", () => {
    expect(words(SOLDIER, AXE, { held: 2 })).toBe("No damage after Toughness 3");
    expect(words(PLAIN, AXE, { held: 2 })).toBe("1 damage after Toughness 2");
  });

  it("an enemy with no Toughness keeps the plain words", () => {
    expect(words(PLAIN, BLADE)).toMatch(/^1 damage(;|$)/);
  });
});
