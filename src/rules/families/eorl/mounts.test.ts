import { describe, expect, it } from "vitest";

import { answer, HERO, idOf, opened, run, tableFromLayout } from "../../../../test/harness/scene-kit.ts";
import { heldAmount, updateCard, type ScenarioState } from "../../core/state.ts";
import { moveCard } from "../../core/zones.ts";
import { guardWith } from "../objectives/guard.ts";
import { attackersShort } from "./attackers.ts";
import { mountHolder, mountIsLoose } from "./mount-held.ts";
import { nonVastTravel } from "./vast-reads.ts";
import { matchesPick } from "../../interpret/pick.ts";

// Rules: alep.faq-300071, alep.vast, rr.ownership-and-control, rr.damage (data/rules/entries.json); ledger lines 300071:A:1, 300079:A:1, 300080:A:2, 300041:A:1, 300081:A:1.
// The engine pieces of The Horse Lord's Ire (Stolen Steeds, the Mounts, Pommel-pouncer, Spoiled Pasture, Orc Battalion, the Hovel): the settle sweep that claims each loose Mount, Pommel-pouncer's take, mountLost, the attackers a card needs and the forced travel.
// The line-by-line rows of each card are the spec's (test/scenarios/the-horse-lords-ire).
const STEEDS = "300071";
const FLINTHOOF = "300072";
const BRIGHTMANE = "300073";
const FELAROF = "300074";
const POUNCER = "300079";
const PASTURE = "300080";
const REIN = "300077";
const BATTALION = "300041";
const HOVEL = "300081";
const COUNTRY = "300021";
const FARMHOUSE = "300031";

const table = (layout: Parameters<typeof tableFromLayout>[1] = {}) => tableFromLayout("the-horse-lords-ire", { stage: "300091", phase: "Encounter", ...layout }, { extra: [FARMHOUSE] });
// A settle: a harmless instruction run on the opened table.
const settled = (made: ReturnType<typeof table>, state: ScenarioState = opened(made).state): ScenarioState => run(made, state, { verb: "RaiseThreat", amount: 1, who: "eachSeat" });
// The claim asks which hero takes the Mount (two heroes have room): the first hero answers each time.
const claimed = (made: ReturnType<typeof table>, state: ScenarioState = opened(made).state): ScenarioState => answer({ ...opened(made), state: settled(made, state) }, made.ctx, () => idOf(state, HERO)).state;

describe("the claim sweep (alep.faq-300071)", () => {
  it("claims a loose Mount for a hero and attaches it, controlled by that hero's player", () => {
    const made = table({ staging: [STEEDS, FLINTHOOF] });
    const after = claimed(made);
    const mount = after.cards[idOf(after, FLINTHOOF)];
    expect(mount?.claimed).toBe(true);
    expect(mount?.host).toBe(idOf(after, HERO));
    expect(mountHolder(after, idOf(after, FLINTHOOF))).toBe(0);
  });

  it("claims nothing without Stolen Steeds in play", () => {
    const made = table({ staging: [FLINTHOOF] });
    const after = settled(made);
    expect(after.cards[idOf(after, FLINTHOOF)]?.claimed).not.toBe(true);
    expect(after.cards[idOf(after, FLINTHOOF)]?.zone).toBe("staging");
  });

  it("leaves a guarded Mount where it is: an encounter card attached to it keeps it unclaimed", () => {
    const made = table({ staging: [STEEDS, FLINTHOOF, "300076"], attached: [{ code: "300076", to: FLINTHOOF, guard: true }] });
    const after = settled(made);
    expect(mountIsLoose(after, idOf(after, FLINTHOOF))).toBe(false);
    expect(after.cards[idOf(after, FLINTHOOF)]?.claimed).not.toBe(true);
  });

  it("lets Pommel-pouncer take one Mount as its guarded objective, and the next Mount goes to a hero", () => {
    const made = table({ staging: [STEEDS, POUNCER, FLINTHOOF, BRIGHTMANE] });
    const after = claimed(made);
    const states = [FLINTHOOF, BRIGHTMANE].map((code) => after.cards[idOf(after, code)]);
    // Exactly one is claimed by a hero, the other lies in the staging area guarded by the Pommel-pouncer.
    expect(states.filter((card) => card?.claimed === true)).toHaveLength(1);
    const guarded = [FLINTHOOF, BRIGHTMANE].find((code) => after.cards[idOf(after, code)]?.claimed !== true) ?? "";
    expect(after.cards[idOf(after, POUNCER)]?.host).toBe(idOf(after, guarded));
    expect(after.cards[idOf(after, POUNCER)]?.guard).toBe(true);
    expect(mountIsLoose(after, idOf(after, guarded))).toBe(false);
  });
});

describe("mountLost (300080:A:2)", () => {
  it("raises the threat of the player who loses control of a Mount when it is attached to an enemy as a guarded objective", () => {
    const made = table({ staging: [STEEDS, PASTURE], engaged: [REIN], claimed: [{ code: FELAROF, by: HERO }], threat: [30, 30] });
    const before = opened(made).state;
    const threatBefore = before.seats[0]?.threat ?? 0;
    const settledOnce = settled(made, before);
    const base = settledOnce.seats[0]?.threat ?? 0;
    expect(base).toBe(threatBefore + 1);
    const mount = idOf(before, FELAROF);
    expect(heldAmount(settledOnce, mount, "mountHeldBy")).toBe(1);
    // What AttachGuard with `detach` does to a Mount a hero holds: it goes back to the staging area unclaimed, and the enemy becomes its guard (objectives/guard.ts).
    const freed = updateCard(moveCard(settledOnce, mount, { zone: "staging" }), mount, { face: "up", claimed: undefined, controller: null });
    const after = settled(made, guardWith(freed, idOf(before, REIN), mount, true));
    expect(mountHolder(after, mount)).toBeNull();
    // 1 from the settle's own raise above is already in `base`; the Forced effect adds 1 and the claim sweep does not take a guarded Mount back.
    expect(after.seats[0]?.threat).toBe(base + 1 + 1);
  });
});

describe("Orc Battalion needs 3 attackers (300041:A:1)", () => {
  const strike = (made: ReturnType<typeof table>, attackers: readonly string[]): ScenarioState => {
    const state = opened(made).state;
    const enemyId = idOf(state, BATTALION);
    return { ...state, pendingStrike: { seat: 0, enemyId, attackerIds: attackers.map((code) => idOf(state, code)) } };
  };

  it("bars combat damage while fewer than 3 characters attack it, and only combat damage", () => {
    const made = table({ engaged: [BATTALION] });
    const state = strike(made, [HERO]);
    const id = idOf(state, BATTALION);
    expect(heldAmount(state, id, "needsAttackers")).toBe(3);
    expect(attackersShort(state, id, "combat")).toBe(true);
    expect(attackersShort(state, id, "effect")).toBe(false);
  });

  it("passes the damage with 3 attackers, and not an attacker that left play", () => {
    const made = table({ engaged: [BATTALION], heroes: [{ code: "300001", seat: 0 }, { code: "300002", seat: 0 }] });
    const state = strike(made, [HERO, "300001", "300002"]);
    const id = idOf(state, BATTALION);
    expect(attackersShort(state, id, "combat")).toBe(false);
    const gone = updateCard(state, idOf(state, "300002"), { zone: "removed" } as never);
    expect(attackersShort(gone, id, "combat")).toBe(true);
  });
});

describe("the forced travel of the Hovel (300081:A:1)", () => {
  it("lists the non-vast locations in the staging area while the Hovel is in play, and none without it", () => {
    const without = table({ phase: "Travel", staging: [COUNTRY, FARMHOUSE] });
    expect(nonVastTravel(opened(without).state, without.ctx)).toEqual([]);
    const made = table({ phase: "Travel", staging: [HOVEL, COUNTRY, FARMHOUSE] });
    const state = opened(made).state;
    const forced = nonVastTravel(state, made.ctx).map((id) => state.cards[id]?.code);
    expect(forced.sort()).toEqual([FARMHOUSE, HOVEL].sort());
  });

});

describe("the vast and restricted-room picks, and DiscardUntil with vast", () => {
  it("`vast` keeps the Rohan locations with the keyword and leaves the others (300026:A:1, 300021:A:2)", () => {
    const made = table({ staging: [COUNTRY, FARMHOUSE] });
    const state = opened(made).state;
    const at = { seat: 0, sourceId: null };
    expect(matchesPick(state, idOf(state, COUNTRY), { type: "location", control: "any", vast: true }, at, made.ctx)).toBe(true);
    expect(matchesPick(state, idOf(state, FARMHOUSE), { type: "location", control: "any", vast: true }, at, made.ctx)).toBe(false);
  });

  it("`restrictedRoom` keeps a hero that holds fewer Restricted attachments than it may, and drops one with two Mounts (rr.restricted)", () => {
    const empty = opened(table({ staging: [STEEDS] }));
    const full = table({ staging: [STEEDS], claimed: [{ code: FLINTHOOF, by: HERO }, { code: BRIGHTMANE, by: HERO }] });
    const state = opened(full).state;
    const at = { seat: 0, sourceId: null };
    const spec = { type: "hero", control: "you", restrictedRoom: true } as const;
    expect(matchesPick(empty.state, idOf(empty.state, HERO), spec, at, table().ctx)).toBe(true);
    expect(matchesPick(state, idOf(state, HERO), spec, at, full.ctx)).toBe(false);
  });

  it("discards from the top of the encounter deck until a vast location is discarded, and leaves the rest (300026:A:2)", () => {
    const made = table({ deck: [FARMHOUSE, "300076", COUNTRY, "300077"] });
    const after = run(made, opened(made).state, { verb: "DiscardUntil", type: "location", vast: true, reshuffle: true });
    expect(after.encounterDiscard.map((id) => after.cards[id]?.code)).toEqual([FARMHOUSE, "300076", COUNTRY]);
    expect(after.encounterDeck.map((id) => after.cards[id]?.code)).toEqual(["300077"]);
  });
});
