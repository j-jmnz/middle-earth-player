// Rules: rr.damage, hrd.current-quest, mec108.time-x (data/rules/entries.json); ledger lines 300059:A:1, 300059:A:2, 300070:A:1, 300070:A:2, 300070:B:1, 300088:B:2, 300089:B:1, 300089:B:2, 300090:B:4, 300037:A:2 (docs/scenarios/oaths-of-the-rohirrim/the-battle-for-the-beacon.md, Table).
// What the table says for The Battle for the Beacon: Erelas Beacon's damage against its hit points as a dial that warms toward the loss, who controls the beacon with the side quest's progress against its cap, stage 2B's time counters, the Surprise Attack mark and
// the quest result held back on stage 1B. Each moment is built with the scene kit's layout; the engine decided every number.
import { describe, expect, it } from "vitest";

import { EFFECTS } from "../../effects/index.ts";
import { tableFromLayout, idOf, type Layout } from "../../../test/harness/scene-kit.ts";

import { slotNumbers } from "../cards/card-effects.ts";
import { beaconDetail, beaconHands, beaconHoldWords, beaconKeepWords } from "../readouts/eorl/beacon.ts";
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
      word: "1/5",
    });
    expect(dial(made, "beacon")?.note).toContain("The Dunlendings control the beacon");
    expect(dial(made, "beacon")?.cardId).toBeUndefined();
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
    // Near is 3 hit points left or fewer once the damage due is counted: 4 left with nothing due is quiet.
    expect(dial(table({ stage: STAGE_1, phase: "Quest", staging: [{ code: BEACON, damage: 1 }, { code: QUEST }] }), "beacon")?.warn).toBeUndefined();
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

describe("the Beacon dial's panel (300059:A:1, 300059:A:2)", () => {
  it("reads the damage of the hit points, the hit points left, the damage due this round and who controls the beacon", () => {
    const made = table({ stage: STAGE_1, phase: "Quest", staging: [{ code: BEACON, damage: 2 }, { code: QUEST }, "300034", "300063"] });
    const lines = dial(made, "beacon")?.lists?.[0]?.lines ?? [];
    expect(lines).toEqual(["Damage: 2 of 5 hit points", "Hit points left: 3", expect.stringContaining("Damage due this round: 2 (1 enemy in the staging area"), "The Dunlendings control the beacon (Reclaim the Beacon shows)"]);
    expect(dial(made, "beacon")?.foot).toContain("never destroyed");
  });

  it("counts the damage of each Wooden Barricade in the staging area at the end of combat, and warns near by the damage that is due", () => {
    const made = table({ stage: STAGE_1, phase: "Quest", staging: [{ code: BEACON, damage: 1 }, { code: QUEST }, "300063", "300063"] });
    // Two barricades deal 2 at the end of combat: 4 hit points left, 2 due, 2 would remain: near.
    expect(dial(made, "beacon")?.warn).toMatchObject({ level: "near" });
    const lost = table({ stage: STAGE_1, phase: "Quest", staging: [{ code: BEACON, damage: 3 }, { code: QUEST }, "300063", "300063"] });
    expect(dial(lost, "beacon")?.warn).toMatchObject({ level: "critical" });
    const quiet = table({ stage: STAGE_1, phase: "Quest", staging: [{ code: BEACON, damage: 0 }, { code: QUEST }] });
    expect(dial(quiet, "beacon")?.warn).toBeUndefined();
  });

  it("reads the hit points the engine holds on the Beacon (modifiedStat), for two players too", () => {
    const made = table({ seats: 2, stage: STAGE_1, phase: "Encounter", staging: [{ code: BEACON, damage: 1 }, { code: QUEST }] });
    expect(dial(made, "beacon")).toMatchObject({ limit: 8, word: "1/8" });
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
      label: "Foes",
      word: "2/3",
      goal: true,
    });
    expect(dial(made, "control")?.name).toBe("Reclaim the Beacon, the Dunlendings control the beacon, 2 of 3 progress");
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
      label: "Ours",
      word: "3/4",
    });
    expect(dial(made, "control")?.name).toBe("Defend the Beacon, the players control the beacon, 3 of 4 progress");
    expect(dial(made, "control")?.goal).toBeUndefined();
    expect(dial(made, "control")?.warn).toBeUndefined();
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

  it("names the loss only while the Dunlendings control the beacon: with Defend the Beacon showing it says what holds instead", () => {
    const held = table({ stage: STAGE_2, phase: "Encounter", staging: [{ code: BEACON }, { code: QUEST, progress: 1, upgraded: true }] });
    const text = [dial(held, "control")?.note, ...(dial(held, "control")?.lists?.flatMap((list) => list.lines) ?? []), dial(held, "control")?.foot].join(" ");
    expect(text).not.toContain("the players lose at once, unless");
    expect(dial(held, "control")?.foot).toContain("if Reclaim the Beacon shows, the players lose at once");
    const win = table({ stage: STAGE_3, phase: "Encounter", staging: [{ code: BEACON }, { code: QUEST, progress: 1, upgraded: true }] });
    expect(dial(win, "control")?.foot).toContain("the players win at the end of the round");
    expect(dial(win, "control")?.warn).toBeUndefined();
  });

  it("opens a panel that reads 2B (lost at once) and 3B (lost at the end of the round) differently", () => {
    const two = table({ stage: STAGE_2, phase: "Encounter", staging: [{ code: BEACON }, { code: QUEST, progress: 1 }] });
    const three = table({ stage: STAGE_3, phase: "Encounter", staging: [{ code: BEACON }, { code: QUEST, progress: 1 }] });
    const lines = (made: Made) => dial(made, "control")?.lists?.[0]?.lines.join(" ") ?? "";
    expect(lines(two)).toContain("lose at once");
    expect(lines(three)).toContain("lose at the end of the round");
    expect(lines(two)).toContain("Reclaim the Beacon: 1 of 3 progress");
    expect(dial(two, "control")?.cardId).toBeUndefined();
  });

  it("says Defend the Beacon cancels the loss only while it shows with progress, and never for control", () => {
    expect(lines2(table({ stage: STAGE_2, phase: "Encounter", staging: [{ code: BEACON }, { code: QUEST, progress: 1 }] }))).not.toContain("unless");
    const lost = (staging: Layout["staging"]) => dial(table({ stage: STAGE_1, phase: "Quest", staging }), "beacon")?.warn?.words ?? "";
    const due = ["300034", "300036"];
    expect(lost([{ code: BEACON, damage: 3 }, { code: QUEST }, ...due])).not.toContain("unless");
    expect(lost([{ code: BEACON, damage: 3 }, { code: QUEST, progress: 1, upgraded: true }, ...due])).toContain("unless Defend the Beacon cancels it");
    expect(lost([{ code: BEACON, damage: 3 }, { code: QUEST, progress: 0, upgraded: true }, ...due])).not.toContain("unless");
  });
});

const lines2 = (made: Made): string => [dial(made, "control")?.foot, dial(made, "beacon")?.foot, ...(dial(made, "control")?.lists?.flatMap((list) => list.lines) ?? [])].join(" ");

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
  const marked = (made: Made) => ({ ...made.state, modifiers: [...made.state.modifiers, { instanceId: "table", sourceId: "table", stat: "nextEngagedMarked" as const, amount: 1, until: "endOfRound" as const }] });

  it("is a mark on the first player's dial while the next engaged enemy is still to come (no dial), and none after", () => {
    const made = table({ stage: STAGE_1, phase: "Encounter", staging: [{ code: BEACON }, { code: QUEST }] });
    expect(beaconHands(made.state)).toEqual([]);
    const now = marked(made);
    expect(beaconHands(now)).toMatchObject([{ seat: 0, short: "Next", note: expect.stringContaining("returns to the staging area") }]);
    expect(scenarioDials(now, made.ctx, nameOf(made)).some((one) => one.id === "surprise")).toBe(false);
    expect(dial({ ...made, state: now }, "beacon")?.lists?.map((list) => list.heading)).toContain("Surprise Attack");
  });

  it("marks the enemy that will return to the staging area, and no other", () => {
    const made = table({ stage: STAGE_1, phase: "Combat", staging: [{ code: BEACON }, { code: QUEST }], engaged: ["300034", "300036"] });
    const ravager = idOf(made.state, "300034");
    const scout = idOf(made.state, "300036");
    const hit = { ...made.state, modifiers: [...made.state.modifiers, { instanceId: ravager, sourceId: "table", stat: "returnsAfterAttack" as const, amount: 1, until: "endOfRound" as const }] };
    expect(slotNumbers(hit, made.ctx, ravager).determined).toMatchObject({ word: "No dmg" });
    expect(slotNumbers(hit, made.ctx, scout).determined).toBeNull();
    expect(slotNumbers(made.state, made.ctx, ravager).determined).toBeNull();
    expect(beaconDetail(hit, ravager)).toContain("takes no damage this round and returns to the staging area after its attack");
    expect(beaconDetail(hit, scout)).toBeNull();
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

  it("counts only the progress that lands on the stage: an active location takes its share first, so a margin it soaks leaves no hold line", () => {
    const soaked = table({ stage: STAGE_1, phase: "Quest", progress: 10, active: "place", staging: [{ code: BEACON }, { code: QUEST }] });
    expect(beaconHoldWords(soaked.state, soaked.ctx, 3), "the location (2 quest points) takes 2 of the 3: 11 of 12 on the stage").toBeNull();
    const reaching = table({ stage: STAGE_1, phase: "Quest", progress: 10, active: "place", staging: [{ code: BEACON }, { code: QUEST }] });
    expect(beaconHoldWords(reaching.state, reaching.ctx, 4), "4 progress: 2 on the stage fill it").toContain("cannot be defeated while Reclaim the Beacon shows");
  });

  it("says so on the row that keeps stage 1B as the current quest, only while the Dunlendings control the beacon", () => {
    const reclaim = table({ stage: STAGE_1, phase: "Quest", staging: [{ code: BEACON }, { code: QUEST }] });
    expect(beaconKeepWords(reclaim.state)).toContain("cannot be defeated while the Dunlendings control the beacon");
    const defend = table({ stage: STAGE_1, phase: "Quest", staging: [{ code: BEACON }, { code: QUEST, upgraded: true }] });
    expect(beaconKeepWords(defend.state)).toBeNull();
  });
});
