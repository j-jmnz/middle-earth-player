// Rules: dcce.grapple, rr.destroy, rr.priority-of-simultaneous-resolution (data/rules/entries.json); ledger lines 905001:A:4, 905002:A:1, 905003:A:1, 905005:A:2, 905006:A:1, 905007:A:1, 905008:A:1. The Thing in the Depths Nightmare deck's engine facts on the
// scenario's table (test/scenarios/the-thing-in-the-depths/scene.ts): the two Grapple forms that count grappled enemies, the grapple of every Tentacle at the end of a round, the amounts and flags the cards read.
import { beforeAll, describe, expect, it } from "vitest";

import { parseKeywordTokens } from "../../../catalog/keyword-line.ts";
import { modifiedStat } from "../../core/keywords.ts";
import { placeDamage } from "../../core/damage.ts";
import { ruleCause } from "../../core/cause.ts";
import { frameScope, resolveAmount } from "../../interpret/amounts.ts";
import { holds } from "../../interpret/conditions.ts";
import type { EngineStep } from "../../core/intents.ts";
import { loadPrinted } from "../../../../test/harness/catalog.ts";
import { finish, idOf, revealedTop, run } from "../../../../test/harness/scene-kit.ts";
import { pushCardEffects } from "../../interpret/effect-frames.ts";
import { settle } from "../../engine/machine.ts";
import { spawn } from "../../core/zones.ts";
import { depthsTable, loadDepthsWorld, type DepthsLayout, type DepthsWorld } from "../../../../test/scenarios/the-thing-in-the-depths/scene.ts";
import { grappledWith, resourcesRead } from "./values.ts";

const AFT = "905003";
const QUARTERS = "905002";
const DUELIST = "905005";
const SLITHERING = "905006";
const CRASHING = "905007";
let world: DepthsWorld;

beforeAll(async () => {
  world = await loadDepthsWorld();
  for (const [code, card] of await loadPrinted([QUARTERS, AFT, DUELIST, SLITHERING, CRASHING, "905001"])) world.cards.set(code, card);
});

const make = (layout: DepthsLayout = {}) => depthsTable(world, layout);
const hostOf = (state: ReturnType<typeof make>["state"], code: string) => state.cards[idOf(state, code)]?.host ?? null;

describe("Grapple (most enemies grappled) and Grapple (fewest enemies grappled)", () => {
  it("reads both forms from the keyword line (905006:A:1, 905007:A:1)", () => {
    expect(parseKeywordTokens(["Surge. Grapple (most enemies grappled)."]).keywords).toEqual({ surge: true, grapple: "mostGrappled" });
    expect(parseKeywordTokens(["Grapple (fewest enemies grappled)."]).keywords).toEqual({ grapple: "fewestGrappled" });
    expect(world.cards.get(SLITHERING)?.keywords.grapple).toBe("mostGrappled");
    expect(world.cards.get(CRASHING)?.keywords.grapple).toBe("fewestGrappled");
  });

  it("attaches to the location with the most enemies grappled with it, and to the one with the fewest", () => {
    for (const [arm, wanted] of [[SLITHERING, "ship-place"], [CRASHING, "place"]] as const) {
      const made = make({ staging: ["place", "ship-place", arm], grappled: [["creature", "ship-place"]] });
      const id = idOf(made.state, arm);
      const out = run(made, made.state, { verb: "ResolveGrapple", card: id }, { sourceId: id });
      expect(out.cards[id]?.zone).toBe("grappled");
      expect(out.cards[id]?.host).toBe(idOf(out, wanted));
    }
  });
});

describe("ResolveGrappleEach (905001:A:4)", () => {
  it("moves a grappled Tentacle to the location its criterion names now, and keeps its damage; the arm already there is not counted for itself", () => {
    const made = make({ staging: ["place", "ship-place"], grappled: [[SLITHERING, "ship-place"], ["creature", "ship-place"]], damage: [[SLITHERING, 2]] });
    const steps: EngineStep[] = [];
    const moved = run(made, made.state, { verb: "ResolveGrappleEach", trait: "Tentacle" }, { steps });
    const arm = moved.cards[idOf(moved, SLITHERING)]!;
    // The arm leaves its own count out: the other enemy keeps "ship-place" the one with the most, so the arm stays with it.
    expect(arm.zone).toBe("grappled");
    expect(arm.host).toBe(idOf(moved, "ship-place"));
    expect(arm.damage).toBe(2);
    expect(grappledWith(moved, idOf(moved, "ship-place"))).toHaveLength(2);
  });

  it("does nothing with no Tentacle in play", () => {
    const made = make({ staging: ["place"] });
    expect(run(made, made.state, { verb: "ResolveGrappleEach", trait: "Tentacle" }).window ?? null).toEqual(made.state.window ?? null);
  });
});

describe("what the cards read", () => {
  it("adds 3 Threat for each grappled enemy while Aft Cabin is in the staging area, and two copies still give 3 (905003:A:1)", () => {
    const threat = (layout: DepthsLayout) => {
      const made = make({ grappled: [["creature", "12044"]], ...layout });
      return modifiedStat(made.state, made.state.cards[idOf(made.state, "12044")]!, "threat", made.ctx.cards);
    };
    const plain = threat({ staging: ["12044"] });
    expect(threat({ staging: ["12044", AFT] })).toBe(plain + 1);
    expect(threat({ staging: ["12044", AFT, AFT] })).toBe(plain + 1);
  });

  it("makes a Raider card read no resources while Captain's Quarters is grappled, and keeps the tokens (905002:A:1)", () => {
    const free = make({ staging: [QUARTERS, DUELIST] });
    const placed = (made: ReturnType<typeof make>) => run(made, made.state, { verb: "PlaceResourceTokens", amount: 2, on: "self" }, { sourceId: idOf(made.state, DUELIST) });
    expect(resourcesRead(placed(free), idOf(free.state, DUELIST))).toBe(2);
    const bound = make({ staging: [QUARTERS, DUELIST], grappled: [["creature", QUARTERS]] });
    const held = placed(bound);
    const id = idOf(held, DUELIST);
    expect(held.cards[id]?.resources).toBe(2);
    expect(resourcesRead(held, id)).toBe(0);
    expect(resolveAmount(held, { stat: "resources", of: "self" }, frameScope(held, 0, id), bound.ctx)).toBe(0);
  });

  it("counts the locations in play with no grappled enemy, and holds `grappledSelf` while an enemy is grappled with the location (905008:A:1)", () => {
    const made = make({ staging: ["place", "ship-place", QUARTERS], grappled: [["creature", "ship-place"]] });
    expect(resolveAmount(made.state, { ungrappled: true }, frameScope(made.state, 0, null), made.ctx)).toBe(2);
    const at = (id: string) => ({ actor: 0, sourceId: id, returned: 0 });
    expect(holds(made.state, { kind: "grappledSelf" }, at(idOf(made.state, "ship-place")), made.ctx)).toBe(true);
    expect(holds(made.state, { kind: "grappledSelf" }, at(idOf(made.state, "place")), made.ctx)).toBe(false);
    expect(hostOf(made.state, "creature")).toBe(idOf(made.state, "ship-place"));
  });
});

describe("Corsair Duelist (905005:A:2)", () => {
  it("loses 1 resource and all its damage instead of being defeated, and is defeated with none", () => {
    const made = make({ engaged: [{ code: DUELIST, seat: 0, damage: 0, resources: 1 }] });
    const id = idOf(made.state, DUELIST);
    const hit = placeDamage(made.state, id, 99, made.ctx.cards, [], "combat", ruleCause("rr.damage"));
    expect(hit.cards[id]?.zone).toBe("engaged");
    expect(hit.cards[id]).toMatchObject({ damage: 0, resources: 0 });
    const again = placeDamage(hit, id, 99, made.ctx.cards, [], "combat", ruleCause("rr.damage"));
    expect(again.cards[id]?.zone).not.toBe("engaged");
  });
});

describe("the setup card's Forced effects (905001:A:2, A:3)", () => {
  const nightmareOf = (layout: DepthsLayout) => {
    const made = make(layout);
    const spawned = spawn(made.state, "905001", { zone: "nightmare" });
    return { made, state: spawned.state, id: spawned.id };
  };
  const resolveOne = (state: ReturnType<typeof make>["state"], made: ReturnType<typeof make>, id: string, effectId: string) => {
    const steps: EngineStep[] = [];
    const effect = made.ctx.effects.filter((one) => one.id === effectId);
    const pushed = pushCardEffects({ ...state, window: null }, "forced", id, 0, false, effect, made.ctx, steps);
    return finish({ state: settle({ ...pushed, window: null, mode: "stopped" }, made.ctx, steps), steps }, made.ctx).state;
  };

  it("reveals the location the discard turns up when stage 3 has fewer locations in play than players (A:3)", () => {
    const { made, state, id } = nightmareOf({ stage: "12041", staging: [], deck: ["treachery", "place", "f0"] });
    const done = resolveOne(state, made, id, "905001:forced:2");
    expect(done.staging.map((one) => done.cards[one]?.code)).toContain("place");
    expect(done.encounterDiscard.map((one) => done.cards[one]?.code)).toContain("treachery");
  });

  it("holds the condition only on stage 3 with a location short (A:3)", () => {
    const { made, state } = nightmareOf({ stage: "12041", staging: ["place"] });
    const effect = made.ctx.effects.find((one) => one.id === "905001:forced:2");
    const scope = { actor: 0, sourceId: null, returned: 0, phase: "Quest" as const };
    expect(effect?.condition && holds({ ...state, phase: "Quest" }, effect.condition, scope, made.ctx)).toBe(false);
    const empty = nightmareOf({ stage: "12041", staging: [] });
    expect(effect?.condition && holds({ ...empty.state, phase: "Quest" }, effect.condition, scope, made.ctx)).toBe(true);
    const early = nightmareOf({ stage: "12039", staging: [] });
    expect(effect?.condition && holds({ ...early.state, phase: "Quest" }, effect.condition, scope, made.ctx)).toBe(false);
  });
});

describe("Corsair Duelist enters play with 2 resources (905005:A:1)", () => {
  it("is given them as it is revealed into the staging area", () => {
    const made = make({ deck: ["f0"] });
    const state = revealedTop(made, DUELIST);
    expect(state.cards[idOf(state, DUELIST)]).toMatchObject({ zone: "staging", resources: 2 });
  });
});
