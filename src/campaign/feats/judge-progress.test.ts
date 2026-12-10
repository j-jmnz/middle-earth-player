// The judge's other outputs (judge.ts): the run that earned a feat, the progress of each, a run that lacks the facts a feat needs, and a judge that reads and changes nothing.
import { describe, expect, it } from "vitest";

import { FEATS } from "./catalogue.ts";
import { judged } from "../../../test/harness/feats/cases.ts";
import { known, lost, runOf, save } from "../../../test/harness/feats/runs.ts";
import { SET_GROUPS } from "./set.ts";

const earned = (runs: Parameters<typeof judged>[0], id: string) => judged(runs).earned.find((one) => one.id === id);
const progress = (runs: Parameters<typeof judged>[0], id: string) => judged(runs).progress.get(id);

describe("the judge", () => {
  it("gives progress for every feat of the catalogue, and an empty device earns nothing", () => {
    const none = judged([]);
    expect(none.earned).toEqual([]);
    expect([...none.progress.keys()]).toEqual(FEATS.map((feat) => feat.id));
    for (const [, one] of none.progress) expect(one.have).toBe(0);
  });

  it("names the run that earned a test, a count and a comparison", () => {
    const runs = [lost({ id: "a" }), runOf({ id: "b", score: 100 }), runOf({ id: "c", score: 90 })];
    expect(earned(runs, "the-road-goes-ever-on")?.runId).toBe("a");
    expect(earned(runs, "a-light-in-dark-places")?.runId).toBe("b");
    expect(earned(runs, "the-blade-reforged")?.runId).toBe("b");
    expect(earned(runs, "a-better-road")?.runId).toBe("c");
    const decks = ["a", "b", "c", "d", "e", "f"].map((deck, at) => known({ id: `d${at}` }, {}, { seats: [{ deckId: deck, prebuilt: false, packs: null }] }));
    expect(earned(decks, "many-paths")?.runId).toBe("d4");
  });

  it("counts toward a feat without passing its multiplier, and caps progress at the multiplier", () => {
    expect(progress([runOf(), runOf(), runOf()], "a-hundred-victories")).toEqual({ have: 3, need: 100 });
    expect(progress([known({}, { byTrait: { Orc: 130 } })], "orc-slayer")).toEqual({ have: 100, need: 100 });
    expect(progress([runOf()], "a-light-in-dark-places")).toEqual({ have: 1, need: 1 });
    expect(progress([runOf({ heroes: [["h1"]] }), runOf({ heroes: [["h2"]] }), lost({ heroes: [["h3"]] })], "the-free-peoples")).toEqual({ have: 2, need: 40 });
  });

  it("names the progress of a cover by the group that is furthest on", () => {
    const [first] = SET_GROUPS.filter((group) => group.kind === "cycle");
    const ids = first?.scenarios ?? [];
    expect(progress(ids.slice(0, 1).map((scenarioId) => runOf({ scenarioId })), "a-cycle-complete")).toEqual({ have: 1, need: ids.length });
    expect(progress([], "a-cycle-complete")?.have).toBe(0);
  });

  it("earns nothing from a fact a run does not have", () => {
    // A run written before the facts has no play and no setup; a back-filled one has neither.
    const old = [runOf({ rounds: 3, threats: [30] }), runOf({ backfilled: true })];
    const got = judged(old).earned.map((one) => one.id);
    expect(got).toContain("swift-as-the-wind");
    expect(got).toContain("unseen-by-the-eye");
    for (const id of ["none-shall-fall", "last-one-standing", "gathering-of-the-company", "into-the-dark", "orc-slayer", "lone-wanderer"]) expect(got, id).not.toContain(id);
  });

  it("does not count a game that ended by the fall of the last player as a win", () => {
    const ended = runOf({ lossCause: "Every player fell" });
    expect(judged([ended]).earned.map((one) => one.id)).toEqual(["the-road-goes-ever-on"]);
  });

  it("does not compare a back-filled run's heroes, which are the log's and not the dealt ones", () => {
    expect(judged([runOf({ backfilled: true }), runOf({ heroes: [["h-tact-1"]] })]).earned.map((one) => one.id)).not.toContain("back-again");
    expect(judged([runOf(), runOf({ heroes: [["h-tact-1"]], backfilled: true })]).earned.map((one) => one.id)).not.toContain("back-again");
  });

  it("gives a log test the last run of the save, or none when the save has no run", () => {
    const runs = [runOf({ id: "x", kind: "campaign", refId: "s", campaignId: "fellowship-of-the-ring" }), runOf({ id: "y", kind: "campaign", refId: "s", campaignId: "fellowship-of-the-ring" }), runOf({ id: "z" })];
    const group = SET_GROUPS.find((one) => one.id === "fellowship-of-the-ring")?.scenarios ?? [];
    expect(earned({ runs, saves: [save("s", "fellowship-of-the-ring", group)] }, "journeys-end")?.runId).toBe("y");
    expect(earned({ runs: [], saves: [save("s", "fellowship-of-the-ring", group)] }, "journeys-end")?.runId).toBeNull();
  });

  it("reads and changes nothing it is given", () => {
    const runs = Object.freeze([Object.freeze(runOf()), Object.freeze(known({}, { byTrait: { Orc: 3 } }))]);
    expect(judged(runs)).toEqual(judged(runs));
  });
});
