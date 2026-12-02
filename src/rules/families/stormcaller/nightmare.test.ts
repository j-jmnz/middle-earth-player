// Rules: dcce.stormcallers-area, dcce.sailing-tests, rr.travel, rr.damage (data/rules/entries.json); ledger lines 904903:A:2, 904904:A:2, 904906:A:2, 904908:A:1, 904908:A:2. The Flight of the Stormcaller Nightmare deck's engine facts on the
// scenario's table (test/scenarios/flight-of-the-stormcaller/scene.ts): the progress the Stormcaller's stage takes for the Ship enemies in its area, a Sailing test that discards a card that hears it, and a Travel cost that needs a Ship enemy.
import { beforeAll, describe, expect, it } from "vitest";

import { settle } from "../../engine/machine.ts";
import type { EngineStep } from "../../core/intents.ts";
import { travelCostUnpayable } from "../../interpret/restrictions.ts";
import { chooseLookDone } from "../sea/sailing.ts";
import { loadPrinted } from "../../../../test/harness/catalog.ts";
import { idOf, resolveRecords, run } from "../../../../test/harness/scene-kit.ts";
import { codesIn, flightFight, flightTable, loadFlightWorld, type FlightLayout, type FlightWorld } from "../../../../test/scenarios/flight-of-the-stormcaller/scene.ts";
import { areaOf } from "./zone.ts";

const TIDE_RUNNER = "904903";
const VENOM = "904904";
const INLET = "904906";
let world: FlightWorld;

beforeAll(async () => {
  world = await loadFlightWorld();
  for (const [code, card] of await loadPrinted([TIDE_RUNNER, VENOM, INLET, "904908"])) world.cards.set(code, card);
});

const make = (layout: FlightLayout = {}) => flightTable(world, layout);
const stageProgress = (state: ReturnType<typeof make>["state"]): number => state.cards[areaOf(state)!.stage]?.progress ?? 0;

describe("PlaceProgressOnStormcaller", () => {
  it("places 1 progress for each Ship enemy in the area, the Stormcaller included (904908:A:1)", () => {
    const made = make({ area: ["ship", "ship"], staging: ["ship"] });
    const placed = run(made, made.state, { verb: "PlaceProgressOnStormcaller", amount: 1, perShipInArea: true });
    expect(stageProgress(placed)).toBe(3);
  });

  it("counts a Ship enemy that is considered to be in the area wherever it stands (904903:A:2)", () => {
    const made = make({ staging: [TIDE_RUNNER] });
    const flagged = run(made, made.state, { verb: "ModifyStat", stat: "inStormcallerAreaToo", amount: 1, until: "endOfRound", target: "self" }, { sourceId: idOf(made.state, TIDE_RUNNER) });
    expect(stageProgress(run(made, flagged, { verb: "PlaceProgressOnStormcaller", amount: 1, perShipInArea: true }))).toBe(2);
    expect(stageProgress(run(made, made.state, { verb: "PlaceProgressOnStormcaller", amount: 1, perShipInArea: true }))).toBe(1);
  });

  it("places the amount once without the count, and advances a full stage (904908:A:2)", () => {
    const made = make({ callerProgress: 17 });
    const steps: EngineStep[] = [];
    const placed = run(made, made.state, { verb: "PlaceProgressOnStormcaller", amount: 1 }, { steps });
    expect(areaOf(placed)?.number).toBe(3);
    expect(steps.some((step) => step.kind === "advance")).toBe(true);
  });
});

describe("a Sailing test that discards a card that hears it (904904:A:2)", () => {
  it("announces the discard once the test is over, and the card goes into play off-course in the staging area", () => {
    const made = make({ deck: [VENOM], heading: "Cloud" });
    const id = idOf(made.state, VENOM);
    const looking = { ...made.state, sea: { ...made.state.sea!, sailing: { step: "look" as const, looked: [id] } }, window: { kind: "choose" as const, seat: 0, options: ["done"] } };
    const done = settle(chooseLookDone(looking, made.ctx), made.ctx, []);
    expect(done.cards[id]?.zone).toBe("staging");
  });

  it("puts the card into play in the Stormcaller's area on-course", () => {
    const made = make({ deck: [VENOM], heading: "Sun" });
    const id = idOf(made.state, VENOM);
    const looking = { ...made.state, sea: { ...made.state.sea!, sailing: { step: "look" as const, looked: [id] } }, window: { kind: "choose" as const, seat: 0, options: ["done"] } };
    const done = settle(chooseLookDone(looking, made.ctx), made.ctx, []);
    expect(done.cards[id]?.zone).toBe("stormcallerArea");
    expect(codesIn(done, "stormcallerArea")).toContain(VENOM);
  });
});

describe("Cliffside Inlet's Travel cost (904906:A:2, rr.travel)", () => {
  it("cannot be paid with no Ship enemy in the encounter deck or its discard pile", () => {
    const made = make({ staging: [INLET], deck: ["place"], discard: ["treachery"] });
    expect(travelCostUnpayable(made.state, made.ctx, idOf(made.state, INLET))).toBe(true);
  });

  it("can be paid when the discard pile holds one, and puts the enemy into play in the Stormcaller's area", () => {
    const made = make({ staging: [INLET], deck: ["place"], discard: ["ship"] });
    const at = idOf(made.state, INLET);
    expect(travelCostUnpayable(made.state, made.ctx, at)).toBe(false);
    const { state } = resolveRecords(made.state, made.ctx, INLET, "travel", at);
    expect(codesIn(state, "stormcallerArea")).toContain("ship");
    expect(state.cards[at]?.zone).toBe("staging");
  });
});

describe("Sahír's Getting Away! as a shadow card (904908:A:2)", () => {
  it("places 1 progress on the Stormcaller's stage when the attack damaged a Ship objective", () => {
    const { run: after } = flightFight(world, "904908", "ship", {}, { undefended: true, lands: { ship: "110136" } });
    expect(after.state.cards[after.state.sea!.stormcaller!.stage]?.progress).toBe(1);
  });

  it("places none when the attack damaged a hero, or none at all", () => {
    const hero = flightFight(world, "904908", "mild", {});
    expect(hero.run.state.cards[hero.run.state.sea!.stormcaller!.stage]?.progress).toBe(0);
  });
});
