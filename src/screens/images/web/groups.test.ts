// A row's Download and Resume over the controller (controller.ts: startGroup, resumeGroup) with a real runner that never starts a fetch, so its line shows what was asked for: Download takes
// the whole campaign, and Resume goes on with the kept entry as it is, a campaign kept for some of its scenarios included.
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { resumeGroup, startGroup, stopGroup } from "./controller";
import { buildFiles } from "./files";
import { markHeld, resetHere } from "./here";
import { createRunner, type Runner } from "./runner";
import { session, state } from "./session";
import { DEFAULT_PICTURE_PREFS, parsePicturePrefs } from "./state";

vi.mock("expo-asset", () => ({ Asset: { fromModule: () => ({ uri: "" }) } }));
// The controller loads the scan map and the campaign data for the app; neither is read here.
vi.mock("../scan-map", () => ({}));
vi.mock("../../data/campaign-data", () => ({ campaignIds: () => [] }));
// One campaign of three scenarios: a and b, then c, then d.
vi.mock("./codes", () => ({
  campaignPictureCodes: (_campaignId: string, scenarioIds?: readonly string[]) => {
    const scenarios: Record<string, string[]> = { first: ["a", "b"], second: ["c"], third: ["d"] };
    return (scenarioIds ?? Object.keys(scenarios)).flatMap((id) => scenarios[id] ?? []);
  },
  campaignOfBriefing: () => null,
  nextScenario: () => null,
  scenarioPictureCodes: () => [],
}));

const SCANS = "assets/assets/scans/";
const packed = Object.fromEntries(["a", "b", "c", "d"].map((code) => [code, { moduleId: { uri: `/${SCANS}${code}.jpg` }, width: 1, height: 1 }]));
const GROUP = "campaign:groups-test";

let runner: Runner;
// The keys in the runner's line: each is taken out in turn, and the load says whether it was there.
const waiting = (): string[] => ["a", "b", "c", "d"].filter((key) => {
  const before = runner.load();
  runner.cancel(new Set([key]));
  return runner.load() < before;
});
const keep = (entries: unknown[]) => state().hydrate(parsePicturePrefs({ mode: "ask", asked: true, entries }));
const entry = () => state().prefs.entries.find((each) => each.id === GROUP);

beforeEach(() => {
  resetHere();
  session.files = buildFiles(packed, (id) => (typeof id === "number" ? null : id.uri), null, "https://app.test");
  session.started = true;
  runner = createRunner({
    fetch: async () => new Response(""),
    cache: async () => ({ has: async () => false, put: async () => undefined, delete: async () => true }),
    wait: async () => undefined,
    ready: () => false,
    landed: () => undefined,
    failed: () => undefined,
    noRoom: () => undefined,
  });
  session.runner = runner;
  state().hydrate(DEFAULT_PICTURE_PREFS);
});

// The file runs in a worker that other files share (isolate is off): the modules it loaded with its mocks must not be the ones the next file gets.
afterAll(() => {
  vi.doUnmock("./codes");
  vi.doUnmock("../../data/campaign-data");
  vi.doUnmock("../scan-map");
  vi.resetModules();
});

afterEach(() => {
  session.started = false;
  session.runner = null;
  session.files = buildFiles({}, () => null, null, "");
  state().hydrate(DEFAULT_PICTURE_PREFS);
  resetHere();
});

describe("a row's Download and Resume", () => {
  it("Resume on a campaign kept for some scenarios resumes those and keeps the entry's scenarios", async () => {
    keep([{ id: GROUP, on: false, scenarios: ["first", "second"] }]);
    markHeld(["a"]);
    resumeGroup(GROUP);
    expect(entry()).toEqual({ id: GROUP, on: true, scenarios: ["first", "second"] });
    await vi.waitFor(() => expect(runner.load()).toBe(2));
    // The third scenario's picture was never asked for.
    expect(waiting()).toEqual(["b", "c"]);
  });

  it("Resume on a kept group that waits (no network, no room) asks for the same files again and changes no setting", async () => {
    keep([{ id: GROUP, on: true, scenarios: ["second"] }]);
    const before = state().prefs;
    resumeGroup(GROUP);
    expect(state().prefs).toBe(before);
    await vi.waitFor(() => expect(runner.load()).toBe(1));
    expect(waiting()).toEqual(["c"]);
  });

  it("Download takes the whole campaign: on a row with no entry, and on one kept for its first scenarios", async () => {
    startGroup(GROUP);
    expect(entry()).toEqual({ id: GROUP, on: true });
    await vi.waitFor(() => expect(runner.load()).toBe(4));
    expect(waiting()).toEqual(["a", "b", "c", "d"]);
    keep([{ id: GROUP, on: true, scenarios: ["first"] }]);
    startGroup(GROUP);
    expect(entry()).toEqual({ id: GROUP, on: true });
    await vi.waitFor(() => expect(runner.load()).toBe(4));
  });

  it("Resume on a row with no entry starts the whole group, and a deck's Resume keeps its cards", async () => {
    resumeGroup(GROUP);
    expect(entry()).toEqual({ id: GROUP, on: true });
    await vi.waitFor(() => expect(runner.load()).toBe(4));
    waiting();
    keep([{ id: "deck:1", on: false, codes: ["b", "d"] }]);
    resumeGroup("deck:1");
    expect(state().prefs.entries).toEqual([{ id: "deck:1", on: true, codes: ["b", "d"] }]);
    await vi.waitFor(() => expect(runner.load()).toBe(2));
  });

  it("Pause keeps the part: the entry stays with its scenarios, stopped, and its files leave the line", async () => {
    keep([{ id: GROUP, on: true, scenarios: ["first"] }]);
    resumeGroup(GROUP);
    await vi.waitFor(() => expect(runner.load()).toBe(2));
    stopGroup(GROUP);
    expect(entry()).toEqual({ id: GROUP, on: false, scenarios: ["first"] });
    expect(runner.load()).toBe(0);
  });
});
