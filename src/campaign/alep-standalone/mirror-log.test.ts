// Rules: alep.the-mirror-of-galadriel-earning-a-boon, alep.the-mirror-of-galadriel-mirror-log (data/rules/entries.json). The Mirror log the briefing keeps, its save round trip and the load of a save written before it.
import { describe, expect, it } from "vitest";

import { storedSeat } from "../briefing.ts";
import { MIRROR_BOONS, mirrorCount, mirrorResultsOf, playAgainSeats, prefillMirrorLogs, shownBoons, stepMirrorLog } from "./mirror-log.ts";
import { readRunSetup } from "../run-facts/run-setup.ts";
import { dealtLoadoutSchema } from "../save.ts";
import { blankScenario } from "../../rules/core/state.ts";
import { fixtureDefinition } from "../../rules/core/test-fixture.ts";
import { spawn } from "../../rules/core/zones.ts";
import { parseStandaloneResult, standaloneResultOf } from "../standalone.ts";
import type { World } from "../world.ts";

const SAURON = "505043";
const GANDALF = "506072";

describe("the boons the briefing lists", () => {
  const codes = (logs: Parameters<typeof shownBoons>[0], adding: boolean, touched: ReadonlySet<string>) => shownBoons(logs, SAURON, adding, touched).map(([code]) => code);
  const [first, second, third] = MIRROR_BOONS.map(([code]) => code);

  it("shows every boon in print order while the player adds, and a boon at 0 keeps its row after a tap", () => {
    expect(codes({}, true, new Set())).toEqual(MIRROR_BOONS.map(([code]) => code));
    // + twice on a zero row: the list is the same between the two taps, so the second tap lands on the same boon.
    let logs = stepMirrorLog({}, SAURON, second ?? "", 1);
    expect(codes(logs, true, new Set([second ?? ""]))).toEqual(MIRROR_BOONS.map(([code]) => code));
    logs = stepMirrorLog(logs, SAURON, second ?? "", 1);
    expect(mirrorCount(logs, SAURON, second ?? "")).toBe(Math.min(2, MIRROR_BOONS[1]?.[1] ?? 0));
  });

  it("keeps a row that falls to 0 until the panel closes (the touched set is cleared)", () => {
    const logs = stepMirrorLog(stepMirrorLog({}, SAURON, first ?? "", 1), SAURON, third ?? "", 1);
    expect(codes(logs, false, new Set())).toEqual([first, third]);
    const emptied = stepMirrorLog(logs, SAURON, first ?? "", -1);
    // Without the touched set the row would go and the one below would move under the finger.
    expect(codes(emptied, false, new Set())).toEqual([third]);
    expect(codes(emptied, false, new Set([first ?? ""]))).toEqual([first, third]);
    expect(codes(emptied, false, new Set())).toEqual([third]);
  });
});

describe("the Mirror log of a seat", () => {
  it("adds and removes copies, up to the copies the box prints", () => {
    let logs = stepMirrorLog({}, SAURON, "505016", 1);
    logs = stepMirrorLog(logs, SAURON, "505016", 1);
    expect(mirrorCount(logs, SAURON, "505016")).toBe(2);
    // Eagles are Coming! prints 2 copies.
    expect(stepMirrorLog(logs, SAURON, "505016", 1)).toBe(logs);
    expect(mirrorCount(stepMirrorLog(logs, SAURON, "505016", -1), SAURON, "505016")).toBe(1);
    expect(stepMirrorLog({}, SAURON, "505016", -1)).toEqual({});
  });

  it("keeps one log for each Villain and drops a log with no boon left", () => {
    let logs = stepMirrorLog({}, SAURON, "505011", 1);
    logs = stepMirrorLog(logs, GANDALF, "506063", 1);
    expect(logs).toEqual({ [SAURON]: ["505011"], [GANDALF]: ["506063"] });
    expect(stepMirrorLog(logs, SAURON, "505011", -1)).toEqual({ [GANDALF]: ["506063"] });
  });

  it("holds the fifteen boons of the box and of Set 2", () => {
    expect(MIRROR_BOONS).toHaveLength(15);
  });

  it("is filled in from the newest finished game against each Villain, seat by seat", () => {
    const results = [
      { villain: SAURON, log: [["505011"], ["505013", "505013"]] },
      { villain: GANDALF, log: [["506063"], []] },
      { villain: SAURON, log: [["505010"], []] },
    ];
    expect(prefillMirrorLogs(results, 2)).toEqual([{ [SAURON]: ["505011"], [GANDALF]: ["506063"] }, { [SAURON]: ["505013", "505013"] }]);
    expect(prefillMirrorLogs([], 1)).toEqual([{}]);
  });
});

describe("the Mirror log in a stored loadout", () => {
  const seat = { deckId: null, heroes: ["01001"], deck: ["01020"], side: [] };

  it("round trips through the loadout schema and the stored seat", () => {
    const stored = storedSeat({ ...seat, mirrorLog: { [SAURON]: ["505011", "505011"] } });
    expect(stored.mirrorLog).toEqual({ [SAURON]: ["505011", "505011"] });
    const loadout = { scenarioId: "the-mirror-of-galadriel", difficulty: "Normal", seats: [stored], ringBearer: null };
    expect(dealtLoadoutSchema.parse(JSON.parse(JSON.stringify(loadout))).seats[0]?.mirrorLog).toEqual({ [SAURON]: ["505011", "505011"] });
  });

  it("stores no field for an empty log, and loads a save written before the field unchanged", () => {
    expect(storedSeat({ ...seat, mirrorLog: { [SAURON]: [] } })).not.toHaveProperty("mirrorLog");
    expect(storedSeat(seat)).not.toHaveProperty("mirrorLog");
    const old = { scenarioId: "the-hunt-for-gollum", difficulty: "Normal", seats: [{ deckId: "d", heroes: ["01001"], deck: ["01020"], side: [] }], ringBearer: null };
    const parsed = dealtLoadoutSchema.parse(old);
    expect(parsed.seats[0]).not.toHaveProperty("mirrorLog");
    expect(parsed).toEqual(old);
  });

  it("refuses a log that is not a list of codes by Villain", () => {
    expect(dealtLoadoutSchema.safeParse({ scenarioId: "x", difficulty: "Normal", seats: [{ ...seat, mirrorLog: [["505011"]] }], ringBearer: null }).success).toBe(false);
  });
});

describe("the Mirror log in a finished game's result", () => {
  it("is read back from a stored result, and a result written before the field reads as it did", () => {
    const written = { outcome: "lost", reason: "The One Ring left play", rounds: 4, mirror: { villain: SAURON, log: [["505011"], []] } };
    expect(parseStandaloneResult(JSON.parse(JSON.stringify(written)))).toEqual(written);
    const old = { outcome: "lost", reason: null, rounds: 2 };
    expect(parseStandaloneResult(old)).toEqual(old);
  });

  it("is written by a finished game with the Villain it was played against, a lost one included", () => {
    const made = spawn(blankScenario({ seatCount: 2, seed: 1, definition: fixtureDefinition(["stage-1"]) }), SAURON, { zone: "setAside" });
    const state = { ...made.state, lost: true, lossReason: "The One Ring left play", mirror: { modules: { villain: made.id }, log: [["505011"], []] } };
    const result = standaloneResultOf({} as World, state);
    expect(result).toMatchObject({ outcome: "lost", reason: "The One Ring left play", mirror: { villain: SAURON, log: [["505011"], []] } });
    // A game with no boon in any log writes none.
    expect(standaloneResultOf({} as World, { ...state, mirror: { modules: { villain: made.id }, log: [[], []] } })).not.toHaveProperty("mirror");
  });
});

describe("the Mirror log of an online game (the run's setup)", () => {
  const online = { refId: "ROOM", scenarioId: "the-mirror-of-galadriel", startedAt: 5, endedAt: 50, setup: { own: 1 as const, mirror: { villain: SAURON, log: [["505011"], ["505010", "505010"]] } } };

  it("reads the own seat's log as the first seat's for the next briefing", () => {
    expect(mirrorResultsOf([], [online])).toEqual([{ villain: SAURON, log: [["505010", "505010"]] }]);
    expect(prefillMirrorLogs(mirrorResultsOf([], [online]), 1)).toEqual([{ [SAURON]: ["505010", "505010"] }]);
  });

  it("puts the newest finished game first, an offline one or an online one", () => {
    const offline = { id: "g1", scenarioId: "the-mirror-of-galadriel", result: { mirror: { villain: SAURON, log: [["505012"]] } } };
    const run = { refId: "g1", scenarioId: "the-mirror-of-galadriel", startedAt: 100, endedAt: 200, setup: null };
    expect(prefillMirrorLogs(mirrorResultsOf([offline], [online, run]), 1)[0]).toEqual({ [SAURON]: ["505012"] });
    expect(prefillMirrorLogs(mirrorResultsOf([offline], [{ ...online, endedAt: 300 }, run]), 1)[0]).toEqual({ [SAURON]: ["505010", "505010"] });
  });

  it("leaves out another scenario's run and a run that holds no Mirror log", () => {
    expect(mirrorResultsOf([], [{ ...online, scenarioId: "alep-the-hobbit" }, { ...online, setup: { own: 0 } }])).toEqual([]);
  });

  it("is stored in the run's setup column and read back", () => {
    const setup = { difficulty: "Normal", modeCard: null, seats: [], own: 1, mirror: online.setup.mirror };
    expect(readRunSetup(JSON.parse(JSON.stringify(setup)))).toEqual(setup);
  });
});

describe("the log Play again offers", () => {
  const seat = (mirrorLog?: Record<string, string[]>) => ({ deckId: null, heroes: [], deck: [], ...(mirrorLog ? { mirrorLog } : {}) });
  const previous = (seats: ReturnType<typeof seat>[], log: string[][] | null) => ({
    loadout: { scenarioId: "the-mirror-of-galadriel", difficulty: "Normal" as const, seats, ringBearer: null },
    result: { outcome: "lost" as const, reason: "The players resigned", rounds: 1, ...(log ? { mirror: { villain: SAURON, log } } : {}) },
  });

  it("is the log the finished game left, for each seat, and keeps the other Villain's", () => {
    const one = playAgainSeats(previous([seat({ [SAURON]: ["505009"], [GANDALF]: ["505012"] })], [["505009", "505010"]]));
    expect(one!.map((left) => left.mirrorLog)).toEqual([{ [SAURON]: ["505009", "505010"], [GANDALF]: ["505012"] }]);
    const two = playAgainSeats(previous([seat({ [SAURON]: ["505009"] }), seat()], [["505009"], ["505010"]]));
    expect(two!.map((left) => left.mirrorLog)).toEqual([{ [SAURON]: ["505009"] }, { [SAURON]: ["505010"] }]);
  });

  it("is the dealt log of a game whose result holds none, and nothing with no game to play again", () => {
    expect(playAgainSeats(previous([seat({ [SAURON]: ["505009"] })], null))!.map((left) => left.mirrorLog)).toEqual([{ [SAURON]: ["505009"] }]);
    expect(playAgainSeats(null)).toBeNull();
  });
});
