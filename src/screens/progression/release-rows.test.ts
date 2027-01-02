// The Release order rows (release-rows.ts): groups, the current step's quests, locks, wins, also-won places, optional steps and the picker's list.
import { describe, expect, it } from "vitest";

import { progressOf } from "../../campaign/progression/judge";
import { pathFor } from "../../campaign/progression/paths";
import { stepsOf } from "../../campaign/progression/pool";
import { CYCLES, NIGHTMARES, PATH, progression, run } from "../../campaign/progression/test-kit";
import { groupKeyOf, releaseItems, startItems, stepKind, type ReleaseItem, type StepRow } from "./release-rows";

const names = (id: string) => `Quest ${id}`;
const groups = (id: string) => `Group ${id}`;

function itemsFor(extra: Parameters<typeof progression>[0], wins: ReturnType<typeof run>[], fanMade = false) {
  const p = progression(extra);
  return releaseItems({ progression: p, path: PATH, progress: progressOf(p, PATH, wins, fanMade), wins, scenarioName: names, groupName: groups, fanMade, newCards: (packs) => packs.length * 10, campaignQuests: ["a1", "a2", "b1"] });
}

const steps = (items: readonly ReleaseItem[]): StepRow[] => items.flatMap((item) => (item.kind === "step" ? [item.row] : []));

describe("the Release order rows", () => {
  it("opens on the first step with its first quest open and the later quests locked behind the one before", () => {
    const { items, currentAt } = itemsFor({}, []);
    const current = items[currentAt];
    expect(current?.kind === "step" && current.row.step.id).toBe("a");
    const row = steps(items)[0] as StepRow;
    expect(row.quests?.map((quest) => [quest.scenarioId, quest.mark, quest.opensAfter])).toEqual([
      ["a1", "open", null],
      ["a2", "locked", "Quest a1"],
      ["a3", "locked", "Quest a2"],
    ]);
    expect(row.playable).toBe("a1");
    expect(row.newCards).toBe(10);
  });

  it("shows a later step by its name alone", () => {
    const later = steps(itemsFor({}, []).items).find((row) => row.step.id === "b") as StepRow;
    expect(later.state).toBe("locked");
    expect(later.quests).toBeNull();
    expect(later.playable).toBeNull();
  });

  it("marks a win with its difficulty and seats and leaves the next quest open", () => {
    const wins = [run("a1", { difficulty: "Easy", seats: 2 })];
    const row = steps(itemsFor({}, wins).items)[0] as StepRow;
    expect(row.quests?.[0]).toMatchObject({ mark: "won", won: { difficulty: "Easy", seats: 2 } });
    expect(row.quests?.[1]).toMatchObject({ mark: "open", opensAfter: null });
    expect(row.playable).toBe("a2");
  });

  it("names where a quest not won here was won, a campaign or the Scenarios tab", () => {
    const wins = [run("a1", { tag: null, kind: "campaign", campaignId: "camp" }), run("a1", { tag: null }), run("a1", { tag: null })];
    const quest = steps(itemsFor({}, wins).items)[0]?.quests?.[0];
    expect(quest?.mark).toBe("open");
    expect(quest?.alsoWon).toEqual([{ kind: "campaign", campaignId: "camp" }, { kind: "standalone" }]);
  });

  it("offers the bonus campaign on the later step of its quests, once all are won", () => {
    const offered = (ids: string[]) => steps(itemsFor({}, ids.map((id) => run(id))).items).filter((row) => row.bonus).map((row) => row.step.id);
    expect(offered(["a1", "a2", "a3"])).toEqual([]);
    expect(offered(["a1", "a2", "a3", "b1"])).toEqual(["b"]);
  });

  it("files each run of steps of one cycle or box under a heading with its year", () => {
    const { items } = itemsFor({}, []);
    const headings = items.flatMap((item) => (item.kind === "group" ? [item.title] : []));
    // Every step of the test path is in one campaign "c", except the Core Set group's name rule: the product is not "Core Set" here, so the campaign's name leads.
    expect(headings).toEqual(["Group c"]);
    expect(items[0]).toMatchObject({ kind: "group", year: "2011" });
  });

  it("offers Skip on an optional step, and Return on one the player skipped", () => {
    const before = steps(itemsFor({}, []).items).find((row) => row.step.id === "o") as StepRow;
    expect(before).toMatchObject({ skippable: true, returnable: false });
    const wins = [run("a1"), run("a2"), run("a3"), run("b1")];
    const skipped = steps(itemsFor({ skipped: ["o"] }, wins).items).find((row) => row.step.id === "o") as StepRow;
    // The player is past it: no Return to it (it would pull them back), and its quest has Play.
    expect(skipped).toMatchObject({ state: "skipped", skippable: false, returnable: false });
    expect(skipped.quests?.[0]?.mark).toBe("open");
    // Skipped before the player reaches it: Return to it undoes the skip.
    const ahead = steps(itemsFor({ skipped: ["o"] }, []).items).find((row) => row.step.id === "o") as StepRow;
    expect(ahead).toMatchObject({ state: "skipped", skippable: false, returnable: true });
  });

  it("reads a win's words from the judge: the latest counting run, with its difficulty and seats", () => {
    const wins = [run("a1", { difficulty: "Easy" }), run("a1", { seats: 2 }), run("a1", { difficulty: "Nightmare" })];
    const quest = steps(itemsFor({}, wins).items)[0]?.quests?.[0];
    expect(quest?.won).toEqual({ difficulty: "Normal", seats: 2 });
  });

  it("shows a step before the start as skipped, by its name", () => {
    const row = steps(itemsFor({ start: "b" }, []).items)[0] as StepRow;
    expect(row.state).toBe("skipped");
    expect(row.quests).toBeNull();
    expect(row.skippable).toBe(false);
  });

  it("holds no current step once every step is won", () => {
    const wins = ["a1", "a2", "a3", "b1", "o1", "c1"].map((id) => run(id));
    expect(itemsFor({}, wins).currentAt).toBe(-1);
  });

  it("counts a whole cycle's packs at its first step when the cards open by cycle, and none at the later ones", () => {
    const p = progression({ path: "cycles", cards: "cycle" });
    const rows = steps(releaseItems({ progression: p, path: CYCLES, progress: progressOf(p, CYCLES, []), wins: [], scenarioName: names, groupName: groups, fanMade: false, newCards: (packs) => packs.length * 10, campaignQuests: [] }).items);
    expect(rows.map((row) => [row.step.id, row.newCards, ...row.newPacks])).toEqual([["a", 10, "P1"], ["b", 20, "P2", "P3"], ["o", 10, "PO"], ["c", 0], ["d", 10, "P4"]]);
  });

  it("words a step's kind", () => {
    const [core, , , saga] = [0, 1, 2, 3].map((at) => PATH.steps[at]);
    expect(stepKind({ ...(core as NonNullable<typeof core>), product: "Core Set" })).toBe("core");
    expect(stepKind(saga as NonNullable<typeof saga>)).toBe("saga");
    expect(stepKind(PATH.steps[1] as NonNullable<(typeof PATH.steps)[number]>)).toBe("adventure");
    expect(stepKind(PATH.steps[0] as NonNullable<(typeof PATH.steps)[number]>)).toBe("deluxe");
    expect(stepKind(PATH.steps[2] as NonNullable<(typeof PATH.steps)[number]>)).toBe("print");
  });
});

describe("the step picker", () => {
  it("lists the steps with the sagas on or off and the fan-made steps only when asked", () => {
    const ids = (sagas: boolean, fanMade: boolean) => startItems(PATH, sagas, fanMade, groups).flatMap((item) => (item.kind === "start" ? [item.step.id] : []));
    expect(ids(true, false)).toEqual(["a", "b", "o", "s", "c"]);
    expect(ids(false, false)).toEqual(["a", "b", "o", "c"]);
    expect(ids(false, true)).toEqual(["a", "b", "o", "c", "f"]);
  });

  it("shows a step of quests the app does not deal yet as Coming later, with no quest rows, and the optional step after it as the current one", () => {
    const p = progression();
    const wins = [run("a1"), run("a2"), run("a3")];
    const progress = progressOf(p, PATH, wins, false, (id) => id !== "b1");
    const rows = steps(releaseItems({ progression: p, path: PATH, progress, wins, scenarioName: names, groupName: groups, fanMade: false, newCards: () => 10, campaignQuests: [] }).items);
    const coming = rows.find((row) => row.step.id === "b") as StepRow;
    expect(coming).toMatchObject({ state: "coming", quests: null, playable: null, current: false });
    expect(rows.find((row) => row.current)?.step.id).toBe("o");
  });
});

describe("the Nightmare steps in the list", () => {
  const p = progression({ path: "nightmares" });
  const wins = ["a1", "a2", "a3", "b1"].map((id) => run(id));
  const rows = (list: ReturnType<typeof run>[]) => steps(releaseItems({ progression: p, path: NIGHTMARES, progress: progressOf(p, NIGHTMARES, list), wins: list, scenarioName: (id, nightmare) => `${names(id)}${nightmare ? " (N)" : ""}`, groupName: groups, fanMade: false, newCards: () => 0, campaignQuests: [] }).items);

  it("shows a Nightmare step's quests open together, each said to be at Nightmare", () => {
    const row = rows(wins).find((one) => one.step.id === "n") as StepRow;
    expect(row).toMatchObject({ kind: "nightmare", current: true, playable: "a1", skippable: true });
    expect(row.quests?.map((quest) => [quest.name, quest.nightmare, quest.mark])).toEqual([
      ["Quest a1 (N)", true, "open"],
      ["Quest a2 (N)", true, "open"],
      ["Quest a3 (N)", true, "open"],
    ]);
    // On the step's own card the names stand without it; a screen reader still hears the full name.
    expect(row.quests?.map((quest) => quest.shown)).toEqual(["Quest a1", "Quest a2", "Quest a3"]);
  });

  it("names no quest before a quest of a skipped Nightmare step that an earlier step holds", () => {
    const skipped = progression({ path: "nightmares", skipped: ["n"] });
    const held = steps(releaseItems({ progression: skipped, path: NIGHTMARES, progress: progressOf(skipped, NIGHTMARES, []), wins: [], scenarioName: names, groupName: groups, fanMade: false, newCards: () => 0, campaignQuests: [] }).items).find((one) => one.step.id === "n") as StepRow;
    expect(held.quests?.map((quest) => [quest.mark, quest.opensAfter])).toEqual([["locked", null], ["locked", null], ["locked", null]]);
  });

  it("words a Nightmare step's kind", () => {
    expect(stepKind(NIGHTMARES.steps[2]!)).toBe("nightmare");
  });
});

// The headings of the release order as they were before a release of Nightmare decks could stand in it.
const ORIGINAL_HEADINGS = {
  sagas: ["Core Set", "shadows-of-mirkwood", "dwarrowdelf", "the-hobbit", "standalone-scenarios", "against-the-shadow", "the-hobbit", "against-the-shadow", "fellowship-of-the-ring", "against-the-shadow", "the-ring-maker", "fellowship-of-the-ring", "the-ring-maker", "standalone-scenarios", "angmar-awakened", "the-two-towers", "angmar-awakened", "the-two-towers", "angmar-awakened", "dream-chaser", "the-return-of-the-king", "dream-chaser", "haradrim", "the-return-of-the-king", "haradrim", "standalone-scenarios", "ered-mithrin", "standalone-scenarios", "vengeance-of-mordor", "standalone-scenarios", "the-dark-of-mirkwood"],
  noSagas: ["Core Set", "shadows-of-mirkwood", "dwarrowdelf", "standalone-scenarios", "against-the-shadow", "the-ring-maker", "standalone-scenarios", "angmar-awakened", "dream-chaser", "haradrim", "standalone-scenarios", "ered-mithrin", "standalone-scenarios", "vengeance-of-mordor", "standalone-scenarios", "the-dark-of-mirkwood"],
};

describe("the steps a progression can begin at", () => {
  const ids = (nightmare: boolean, sagas: boolean) => startItems(pathFor({ mirkwoodFirst: false, nightmare }), sagas, false, groups).flatMap((item) => (item.kind === "start" && item.step.nightmare ? [item.step.id] : []));

  it("lists the Nightmare steps only when they are on, and no saga one with the sagas off", () => {
    expect(ids(false, true)).toEqual([]);
    expect(ids(true, true)).toHaveLength(24);
    expect(ids(true, false)).toContain("nightmare-core-set");
    expect(ids(true, false)).not.toContain("nightmare-over-hill-and-under-hill");
    expect(ids(true, false).length).toBeLessThan(24);
  });
});

describe("the headings of the paths", () => {
  const headings = (choice: { mirkwoodFirst: boolean; nightmare: boolean }, sagas: boolean) => startItems(pathFor(choice), sagas, false, (id) => id).flatMap((item) => (item.kind === "group" ? [item.title] : []));

  it("gives the original path the headings it had", () => {
    expect(headings({ mirkwoodFirst: false, nightmare: false }, true)).toEqual(ORIGINAL_HEADINGS.sagas);
    expect(headings({ mirkwoodFirst: false, nightmare: false }, false)).toEqual(ORIGINAL_HEADINGS.noSagas);
    expect(headings({ mirkwoodFirst: true, nightmare: false }, true)).toEqual(["Core Set", "the-dark-of-mirkwood", ...ORIGINAL_HEADINGS.sagas.slice(1, -1)]);
  });

  it("files a run of optional steps of several campaigns under the cycle around it", () => {
    const path = pathFor({ mirkwoodFirst: false, nightmare: true });
    const walked = stepsOf(path, { sagas: true, fanMade: false });
    const under = (id: string) => groupKeyOf(walked, walked.findIndex((step) => step.id === id));
    // Its campaign is Mirkwood Paths, and it lies between two Against the Shadow steps.
    expect(under("nightmare-core-set")).toBe("against-the-shadow");
    // Two releases of two cycles between two Ring-maker steps.
    expect(under("nightmare-shadows-of-mirkwood-2")).toBe("the-ring-maker");
    expect(under("nightmare-khazad-dum")).toBe("the-ring-maker");
  });
});

describe("the group of a step", () => {
  const at = (campaign: string, optional = false) => ({ id: `${campaign}-${optional ? "o" : "m"}`, campaign, optional }) as unknown as Parameters<typeof groupKeyOf>[0][number];

  it("keeps an optional step between two steps of one cycle in that cycle", () => {
    const list = [at("x"), at("y", true), at("x")];
    expect(groupKeyOf(list, 1)).toBe("x");
    expect(groupKeyOf(list, 0)).toBe("x");
  });

  it("keeps a run of optional steps in the cycle around it and leaves a lone one in its own", () => {
    const run2 = [at("x"), at("y", true), at("y", true), at("x")];
    expect(groupKeyOf(run2, 2)).toBe("x");
    const alone = [at("x"), at("y", true), at("z")];
    expect(groupKeyOf(alone, 1)).toBe("y");
    expect(groupKeyOf(alone, 5)).toBe("");
  });
});
