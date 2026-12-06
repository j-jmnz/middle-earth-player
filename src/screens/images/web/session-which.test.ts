// What the session lets the queue fetch (session.ts: `permitted`, `everythingKeys`) for a build that lists a fan-made campaign: one publisher group, with the setting and the Collection's input.
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { OfflineList } from "../../../ui/web/offline-cache";
import { campaignIds } from "../../data/campaign-data";
import { campaignPictureCodes } from "./codes";
import { buildFiles } from "./files";
import { everythingKeys, permitted, session } from "./session";
import { DEFAULT_PICTURE_PREFS, picturesStore, type Which } from "./state";

// Official cards 1 and 2, a fan-made card f1 of publisher alep; fan-made campaign "fan" holds f1 and the official card 2; the music is one extra file.
// The session reads asset URLs through expo-asset (resolveAsset), which these tests never call.
vi.mock("expo-asset", () => ({ Asset: { fromModule: () => ({ uri: "" }) } }));

const packed = {
  "1": { moduleId: { uri: "/a/1.jpg" }, width: 1, height: 1 },
  "2": { moduleId: { uri: "/a/2.jpg" }, width: 1, height: 1 },
  f1: { moduleId: { uri: "/f/f1.jpg" }, width: 1, height: 1 },
};
const list: OfflineList = {
  version: 1,
  kinds: {
    pictures: [
      { folder: "a/", files: { "1.jpg": 10, "2.jpg": 20 } },
      { folder: "f/", files: { "f1.jpg": 300 }, origin: "alep" },
    ],
    music: [{ folder: "m/", files: { "loop.mp3": 5000 } }],
    booklets: [],
  },
  campaigns: { fan: "alep" },
};
const resolve = (id: number | { uri: string }) => (typeof id === "number" ? null : id.uri);

function setup(which: Which, on: string[], entries: { id: string; on: boolean; codes?: string[] }[] = []): void {
  session.files = buildFiles(packed, resolve, list, "https://app.test");
  picturesStore.setState({ prefs: { ...DEFAULT_PICTURE_PREFS, which, entries }, fanMadeOn: new Set(on) });
}

beforeEach(() => {
  session.files = buildFiles({}, () => null, null, "");
  picturesStore.setState({ prefs: DEFAULT_PICTURE_PREFS, fanMadeOn: new Set() });
});

describe("what a build with a fan-made group lets the queue fetch", () => {
  it("fetches no fan-made picture under Official, and Download everything counts only what is allowed", () => {
    setup("official", ["alep"]);
    expect(permitted(["1", "f1"])).toEqual(["1"]);
    expect(everythingKeys()).toEqual(["1", "2", "file:m/loop.mp3"]);
  });

  it("fetches both kinds under Both, once the publisher is on in the Collection", () => {
    setup("both", ["alep"]);
    expect(permitted(["1", "f1"])).toEqual(["1", "f1"]);
    expect(everythingKeys()).toEqual(["1", "2", "f1", "file:m/loop.mp3"]);
    setup("both", []);
    expect(permitted(["1", "f1"])).toEqual(["1"]);
    expect(everythingKeys()).toEqual(["1", "2", "file:m/loop.mp3"]);
  });

  it("fetches under Fan-made the fan-made pictures, and of the official ones only a kept deck's and a fan-made campaign's that is on", () => {
    // A real campaign stands in as the fan-made one: its first card is the official picture its scenarios deal.
    const campaign = campaignIds()[0] ?? "";
    const dealt = campaignPictureCodes(campaign)[0] ?? "";
    const map = { ...packed, [dealt]: { moduleId: { uri: "/a/dealt.jpg" }, width: 1, height: 1 } };
    const fan: OfflineList = { ...list, campaigns: { [campaign]: "alep" } };
    const open = (on: string[]) => {
      session.files = buildFiles(map, resolve, fan, "https://app.test");
      picturesStore.setState({ prefs: { ...DEFAULT_PICTURE_PREFS, which: "fan-made", entries: [{ id: "deck:d", on: true, codes: ["1"] }] }, fanMadeOn: new Set(on) });
    };
    open(["alep"]);
    expect(permitted(["1", "2", dealt, "f1"])).toEqual(["1", dealt, "f1"]);
    open([]);
    expect(permitted(["1", "2", dealt, "f1"])).toEqual(["1"]);
  });

  it("fetches no fan-made picture of a set that is off, in any mode", () => {
    for (const which of ["official", "both", "fan-made"] as const) {
      setup(which, []);
      expect(permitted(["f1"])).toEqual([]);
    }
  });

  it("leaves a build with no fan-made picture exactly as it was: the same keys, the same array", () => {
    session.files = buildFiles(packed, resolve, { ...list, kinds: { ...list.kinds, pictures: [{ folder: "a/", files: { "1.jpg": 10, "2.jpg": 20 } }, { folder: "f/", files: { "f1.jpg": 300 } }] }, campaigns: {} }, "https://app.test");
    const keys = ["1", "f1"];
    expect(permitted(keys)).toBe(keys);
    expect(everythingKeys()).toBe(everythingKeys());
  });
});
