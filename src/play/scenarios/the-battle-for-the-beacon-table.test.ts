// Rules: rr.damage, hrd.current-quest, mec108.time-x (data/rules/entries.json); ledger lines 300059:A:1, 300059:A:2, 300070:A:1, 300070:A:2, 300070:B:1, 300088:B:2, 300089:B:1, 300089:B:2, 300090:B:4, 300037:A:2 (docs/scenarios/oaths-of-the-rohirrim/the-battle-for-the-beacon.md, Table).
// What the table says for The Battle for the Beacon: Erelas Beacon's damage against its hit points as a dial that warms toward the loss, who controls the beacon with the side quest's progress against its cap, stage 2B's time counters, the Surprise Attack mark and
// the quest result held back on stage 1B. Each moment is built with the scene kit's layout; the engine decided every number.
import { describe, expect, it } from "vitest";

import { EFFECTS } from "../../effects/index.ts";
import { tableFromLayout, idOf, type Layout } from "../../../test/harness/scene-kit.ts";

import { slotNumbers } from "../cards/card-effects.ts";
import { beaconHoldWords } from "../readouts/eorl/beacon.ts";
import { scenarioDials } from "../readouts/scenario-dials.ts";

const ID = "the-battle-for-the-beacon";
const BEACON = "300059";
const QUEST = "300070";
const STAGE_1 = "300088";
const STAGE_2 = "300089";
const STAGE_3 = "300090";
const table = (layout: Layout) => tableFromLayout(ID, layout, { effects: EFFECTS });
type Made = ReturnType<typeof table>;
const nameOf = (made: Made) => (code: string) => made.cards.get(code)?.name ?? code;
const dials = (made: Made) => scenarioDials(made.state, made.ctx, nameOf(made));
const dial = (made: Made, id: string) => dials(made).find((one) => one.id === id);

describe("the Beacon's damage against its hit points (300059:A:2)", () => {
  it("is a dial that warms toward 2 hit points and 3 for each player, with the control said in its note", () => {
    const made = table({
      stage: STAGE_1,
      phase: "Encounter",
      staging: [{ code: BEACON, damage: 1 }, { code: QUEST }],
    });
    expect(dial(made, "beacon")).toMatchObject({
      value: 1,
      limit: 5,
      warms: true,
    });
    expect(dial(made, "beacon")?.note).toContain("The Dunlendings control the beacon");
    const two = table({
      seats: 2,
      stage: STAGE_1,
      phase: "Encounter",
      staging: [{ code: BEACON, damage: 1 }, { code: QUEST }],
    });
    expect(dial(two, "beacon")?.limit).toBe(8);
  });

  it("warns when few hit points remain and is critical when the damage due this round reaches them", () => {
    const near = table({
      stage: STAGE_1,
      phase: "Quest",
      staging: [{ code: BEACON, damage: 2 }, { code: QUEST }],
    });
    expect(dial(near, "beacon")?.warn?.level).toBe("near");
    const lost = table({
      stage: STAGE_1,
      phase: "Quest",
      staging: [{ code: BEACON, damage: 3 }, { code: QUEST }, "300034", "300036"],
    });
    expect(dial(lost, "beacon")?.warn).toMatchObject({ level: "critical" });
    expect(dial(lost, "beacon")?.warn?.words).toContain("2 damage due this round");
    const after = table({
      stage: STAGE_1,
      phase: "Refresh",
      staging: [{ code: BEACON, damage: 3 }, { code: QUEST }, "300034", "300036"],
    });
    expect(dial(after, "beacon")?.warn?.level).toBe("near");
  });

  it("is absent with the Beacon out of play and in any other scenario", () => {
    expect(
      dial(
        table({
          stage: STAGE_1,
          phase: "Encounter",
          staging: [{ code: QUEST }],
        }),
        "beacon",
      ),
    ).toBeUndefined();
    const other = tableFromLayout("ambush-at-erelas", { stage: "300086", staging: ["300048"] }, { effects: EFFECTS });
    expect(scenarioDials(other.state, other.ctx, nameOf(other)).some((one) => one.id === "beacon" || one.id === "control")).toBe(false);
  });
});

describe("who controls the beacon, and the side quest's progress against X (300070:A:1, 300070:A:2, 300070:B:1)", () => {
  it("Reclaim the Beacon: the Dunlendings control it; the progress fills toward X, 2 and 1 for each player, as a goal", () => {
    const made = table({
      stage: STAGE_1,
      phase: "Encounter",
      staging: [{ code: BEACON }, { code: QUEST, progress: 2 }],
    });
    expect(dial(made, "control")).toMatchObject({
      value: 2,
      limit: 3,
      word: "Foes",
      goal: true,
    });
    expect(dial(made, "control")?.name).toContain("Dunlendings control the beacon");
    expect(dial(made, "control")?.warn).toBeUndefined();
  });

  it("Defend the Beacon: the players control it; the dial is no goal and the cap is still X", () => {
    const made = table({
      seats: 2,
      stage: STAGE_1,
      phase: "Encounter",
      staging: [{ code: BEACON }, { code: QUEST, progress: 3, upgraded: true }],
    });
    expect(dial(made, "control")).toMatchObject({
      value: 3,
      limit: 4,
      word: "Players",
    });
    expect(dial(made, "control")?.goal).toBeUndefined();
    expect(dial(made, "beacon")?.note).toContain("The players control the beacon");
  });

  it("warns that the players lose when the Dunlendings control the beacon on stage 2B (at once) and on stage 3B (at the end of the round)", () => {
    const two = table({
      stage: STAGE_2,
      phase: "Encounter",
      staging: [{ code: BEACON }, { code: QUEST }],
    });
    expect(dial(two, "control")?.warn).toMatchObject({ level: "critical" });
    expect(dial(two, "control")?.warn?.words).toContain("at once");
    const three = table({
      stage: STAGE_3,
      phase: "Encounter",
      staging: [{ code: BEACON }, { code: QUEST }],
    });
    expect(dial(three, "control")?.warn?.words).toContain("end of the round");
    const held = table({
      stage: STAGE_2,
      phase: "Encounter",
      staging: [{ code: BEACON }, { code: QUEST, progress: 1, upgraded: true }],
    });
    expect(dial(held, "control")?.warn).toBeUndefined();
  });
});

describe("stage 2B's time counters (300089:B:1, 300089:B:2)", () => {
  it("is a Time dial with the counters left, and says the damage the Beacon takes each round", () => {
    const made = table({
      stage: STAGE_2,
      phase: "Encounter",
      timeCounters: 3,
      staging: [{ code: BEACON }, { code: QUEST, upgraded: true }],
    });
    expect(dial(made, "time")).toMatchObject({ label: "Time", value: 3 });
    expect(dial(made, "time")?.note).toContain("takes 1 damage at the end of each round");
  });

  it("is absent on any other stage", () => {
    expect(
      dial(
        table({
          stage: STAGE_1,
          phase: "Encounter",
          staging: [{ code: BEACON }, { code: QUEST }],
        }),
        "time",
      ),
    ).toBeUndefined();
  });

  it("counts the stage's own damage due at the end of the round in the warning of the Beacon's dial", () => {
    const made = table({
      stage: STAGE_2,
      phase: "Refresh",
      timeCounters: 2,
      staging: [
        { code: BEACON, damage: 4 },
        { code: QUEST, upgraded: true },
      ],
    });
    expect(dial(made, "beacon")?.warn).toMatchObject({ level: "critical" });
  });
});

describe("Surprise Attack (300037:A:2)", () => {
  it("shows a dial while the next engaged enemy is still to come, and none after", () => {
    const made = table({
      stage: STAGE_1,
      phase: "Encounter",
      staging: [{ code: BEACON }, { code: QUEST }],
    });
    expect(dial(made, "surprise")).toBeUndefined();
    const marked = {
      ...made.state,
      modifiers: [
        ...made.state.modifiers,
        {
          instanceId: "table",
          sourceId: "table",
          stat: "nextEngagedMarked" as const,
          amount: 1,
          until: "endOfRound" as const,
        },
      ],
    };
    expect(scenarioDials(marked, made.ctx, nameOf(made)).find((one) => one.id === "surprise")).toMatchObject({ word: "Next" });
  });

  it("marks the enemy that will return to the staging area, and no other", () => {
    const made = table({
      stage: STAGE_1,
      phase: "Combat",
      staging: [{ code: BEACON }, { code: QUEST }],
      engaged: ["300034", "300036"],
    });
    const ravager = idOf(made.state, "300034");
    const scout = idOf(made.state, "300036");
    const marked = {
      ...made.state,
      modifiers: [
        ...made.state.modifiers,
        {
          instanceId: ravager,
          sourceId: "table",
          stat: "returnsAfterAttack" as const,
          amount: 1,
          until: "endOfRound" as const,
        },
      ],
    };
    expect(slotNumbers(marked, made.ctx, ravager).determined).toMatchObject({
      word: "No harm",
    });
    expect(slotNumbers(marked, made.ctx, scout).determined).toBeNull();
    expect(slotNumbers(made.state, made.ctx, ravager).determined).toBeNull();
  });
});

describe("stage 1B cannot be defeated while Reclaim the Beacon shows (300088:B:2)", () => {
  it("says so in the quest result when the progress would fill the stage, and not once the players control the beacon", () => {
    const reclaim = table({
      stage: STAGE_1,
      phase: "Quest",
      progress: 10,
      staging: [{ code: BEACON }, { code: QUEST }],
    });
    expect(beaconHoldWords(reclaim.state, reclaim.ctx, 3)).toContain("cannot be defeated while Reclaim the Beacon shows");
    expect(beaconHoldWords(reclaim.state, reclaim.ctx, 1)).toBeNull();
    const defend = table({
      stage: STAGE_1,
      phase: "Quest",
      progress: 10,
      staging: [{ code: BEACON }, { code: QUEST, upgraded: true }],
    });
    expect(beaconHoldWords(defend.state, defend.ctx, 3)).toBeNull();
  });
});
