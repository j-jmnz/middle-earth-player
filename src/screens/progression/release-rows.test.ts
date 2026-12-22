// The Release order rows (release-rows.ts): groups, the current step's quests, locks, wins, also-won places, optional steps and the picker's list.
import { describe, expect, it } from "vitest";

import { progressOf } from "../../campaign/progression/judge";
import { progressionPath } from "../../campaign/progression/paths";
import { PATH, progression, run } from "../../campaign/progression/test-kit";
import { groupKeyOf, releaseItems, startItems, stepKind, type ReleaseItem, type StepRow } from "./release-rows";

const names = (id: string) => `Quest ${id}`;
const groups = (id: string) => `Group ${id}`;

function itemsFor(extra: Parameters<typeof progression>[0], wins: ReturnType<typeof run>[], fanMade = false) {
  const p = progression(extra);
  return releaseItems({ progression: p, path: PATH, progress: progressOf(p, PATH, wins, fanMade), wins, scenarioName: names, groupName: groups, newCards: (packs) => packs.length * 10 });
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

  it("counts a step's new cards against the packs of the steps before it", () => {
    const p = progression();
    const asked = new Map<string, string[]>();
    releaseItems({ progression: p, path: PATH, progress: progressOf(p, PATH, []), wins: [], scenarioName: names, groupName: groups, newCards: (packs, held) => (asked.set(packs.join(), [...held]), 0) });
    expect([...asked]).toEqual([["P1", []], ["P2", ["P1"]], ["", ["P1", "P2"]], ["P3,P1", ["P1", "P2"]]]);
  });

  it("words the steps of the repackaged order: a Core Set, a Saga Expansion, a cycle's two boxes", () => {
    const steps = progressionPath("repackaged").steps;
    const kind = (id: string) => stepKind(steps.find((step) => step.id === id) as (typeof steps)[number]);
    expect(["revised-core-set", "the-dark-of-mirkwood", "angmar-awakened", "the-two-towers", "the-hunt-for-gollum"].map(kind)).toEqual(["core", "print", "cycle", "saga", "adventure"]);
    const first = startItems(progressionPath("repackaged"), true, false, groups)[0];
    expect(first).toMatchObject({ kind: "group", title: "Revised Core Set", year: "2022" });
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
    const rows = steps(releaseItems({ progression: p, path: PATH, progress, wins, scenarioName: names, groupName: groups, newCards: () => 10 }).items);
    const coming = rows.find((row) => row.step.id === "b") as StepRow;
    expect(coming).toMatchObject({ state: "coming", quests: null, playable: null, current: false });
    expect(rows.find((row) => row.current)?.step.id).toBe("o");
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
