// The Fan-made group end to end over the page's own parts (the web app smoke's 5.2 exit, which this container cannot run: docs/development.md, The web app on Cloudflare): the real file index
// (`buildFiles`) over a list with a fan-made folder, the real queue runner, the controller's Download and `remove.ts`, with an in-memory file cache. Under Both a Download of the group puts its
// pictures in the cache at their `/fan-made/<sha256>` path, Remove fan-made takes them out and leaves an official picture, and under Official the Download turns the setting to Both first. No set
// is on in the Collection in any of them: the queue does not read it.
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { OfflineList } from "../../../ui/web/offline-cache";
import { campaignIds } from "../../data/campaign-data";
import { campaignPictureCodes } from "./codes";
import { startGroup } from "./controller";
import { buildFiles } from "./files";
import { markHeld, resetHere } from "./here";
import { removeFanMade } from "./remove";
import { createRunner } from "./runner";
import { session, state, tell } from "./session";
import { DEFAULT_PICTURE_PREFS, type Which } from "./state";

// The controller loads the scan map of the web variant and the session resolves a bundled picture through expo-asset; neither is needed here.
vi.mock("../scan-map", () => ({}));
vi.mock("expo-asset", () => ({ Asset: { fromModule: () => ({ uri: "" }) } }));

// The controller's page listeners and stored settings are not part of what is checked here.
vi.mock("./prefs-store", () => ({ bindPicturePrefs: () => () => undefined }));
vi.mock("./window", () => ({ listenToPage: () => undefined, askPersist: async () => undefined }));


const ORIGIN = "https://app.test";
const CAMPAIGN = campaignIds()[0] ?? "";
const DEALT = campaignPictureCodes(CAMPAIGN)[0] ?? "";
const HASH = "c".repeat(64);
const OFFICIAL = "assets/assets/scans/official.jpg";
const list: OfflineList = {
  version: 1,
  kinds: {
    pictures: [
      { folder: "assets/assets/scans/", files: { "official.jpg": 100 } },
      { folder: "fan-made/", files: { [HASH]: 300 }, origin: "alep", pictures: { [DEALT]: [HASH, 1, 1] } },
    ],
    music: [],
    booklets: [],
  },
  campaigns: { [CAMPAIGN]: "alep" },
};

// The file cache of the page: a map of URL to body.
const cache = new Map<string, string>();
const paths = () => [...cache.keys()].map((url) => new URL(url).pathname);

// The controller asks the browser for room before it queues a Download, so the queue fills a moment after the call; then the runner works until it has nothing left.
async function drain(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 30));
  for (let tries = 0; tries < 200 && (session.runner?.load() ?? 0) > 0; tries += 1) await new Promise((resolve) => setTimeout(resolve, 10));
}

function open(which: Which): void {
  session.files = buildFiles({ official: { moduleId: { uri: `/${OFFICIAL}` }, width: 1, height: 1 } }, (id) => (typeof id === "number" ? null : id.uri), list, ORIGIN);
  state().hydrate({ ...DEFAULT_PICTURE_PREFS, which, asked: true });
  state().setRuntime({ listed: true });
  session.started = true;
  session.ready = true;
}

beforeEach(() => {
  cache.clear();
  resetHere();
  vi.stubGlobal("caches", {
    open: async () => ({
      keys: async () => [...cache.keys()].map((url) => ({ url })),
      delete: async (url: string) => cache.delete(url),
      match: async (url: string) => (cache.has(url) ? new Response(cache.get(url)) : undefined),
    }),
  });
  session.runner = createRunner({
    fetch: async (url) => new Response(`bytes of ${url}`),
    cache: async () => ({ has: async (url) => cache.has(url), put: async (url, response) => void cache.set(url, await response.text()), delete: async (url) => cache.delete(url) }),
    wait: async () => undefined,
    ready: () => true,
    landed: (key) => {
      markHeld([key]);
      tell();
    },
    failed: () => tell(),
    settled: tell,
    noRoom: () => tell(),
  });
});

// The file runs in a worker that other files share (isolate is off) and loaded the real scenario codes: a file that mocks them must not get these modules.
afterAll(() => {
  vi.resetModules();
});

afterEach(() => {
  vi.unstubAllGlobals();
  session.started = false;
  session.ready = false;
  session.runner = null;
  session.files = buildFiles({}, () => null, null, "");
  state().hydrate(DEFAULT_PICTURE_PREFS);
  state().setRuntime({ listed: false });
  resetHere();
});

describe("the Fan-made group, downloaded and removed", () => {
  it("under Both: Download puts its pictures in the cache by hash, Remove fan-made takes them out and an official picture stays", async () => {
    open("both");
    cache.set(`${ORIGIN}/${OFFICIAL}`, "official");
    markHeld(["official"]);
    startGroup(`campaign:${CAMPAIGN}`);
    await drain();
    expect(paths()).toContain(`/fan-made/${HASH}`);
    expect(state().prefs.entries.map((entry) => entry.id)).toEqual([`campaign:${CAMPAIGN}`]);
    await removeFanMade([`campaign:${CAMPAIGN}`]);
    expect(paths()).toEqual([`/${OFFICIAL}`]);
    expect(state().prefs.entries).toEqual([]);
  });

  it("under Official: the group's Download turns Which pictures to Both and fetches its pictures", async () => {
    open("official");
    startGroup(`campaign:${CAMPAIGN}`);
    await drain();
    expect(state().prefs.which).toBe("both");
    expect(paths()).toContain(`/fan-made/${HASH}`);
  });

  it("under Fan-made: the group downloads, and the setting stays", async () => {
    open("fan-made");
    startGroup(`campaign:${CAMPAIGN}`);
    await drain();
    expect(state().prefs.which).toBe("fan-made");
    expect(paths()).toEqual([`/fan-made/${HASH}`]);
  });

  it("leaves Which pictures as it is for an official campaign's Download", () => {
    open("official");
    session.files = buildFiles({ official: { moduleId: { uri: `/${OFFICIAL}` }, width: 1, height: 1 } }, (id) => (typeof id === "number" ? null : id.uri), { ...list, campaigns: {} }, ORIGIN);
    startGroup(`campaign:${CAMPAIGN}`);
    expect(state().prefs.which).toBe("official");
  });
});
