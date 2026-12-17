import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { BACKGROUND_FILL_LIMIT, BOOKLET_FILL_LIMIT, fillLimitOf, keepWhole, RETRY_DELAYS_MS, respondTo } from "./fetch-handler.ts";
import type { CacheLike } from "./store.ts";
import { config, FakeCaches, hashText, network, ORIGIN, SHELL_BODIES } from "./test-kit.ts";
import { stored } from "./answer.ts";
import { precache, resetShellState } from "./lifecycle.ts";

const SHELL = "mep-shell-v1";
const FILES = "mep-files";
const PICTURE = "assets/assets/scans/00001.aaa.jpg";
const LOOP = "assets/assets/music/menu.bbb.m4a";

let caches: FakeCaches;
let net: ReturnType<typeof network>;
let work: Promise<unknown>[];

async function shellHas(path: string, body: string, type = "text/html"): Promise<void> {
  await (await caches.open(SHELL)).put(`${ORIGIN}/${path}`, stored(new Blob([body]), type, "h"));
}

// A Request cannot be made in navigate mode, so a navigation is a request whose mode is set on the object.
function ask(path: string, init: RequestInit & { navigate?: boolean } = {}): Promise<Response> | null {
  const request = new Request(`${ORIGIN}${path}`, init);
  if (init.navigate) Object.defineProperty(request, "mode", { value: "navigate" });
  return respondTo(request, config(), { caches, fetch: net.fetch, origin: ORIGIN }, (promise) => work.push(promise));
}
const settled = () => Promise.all(work);

beforeEach(() => {
  caches = new FakeCaches();
  net = network({ [`/${PICTURE}`]: "PICTURE-BYTES", [`/${LOOP}`]: "0123456789" });
  work = [];
  resetShellState();
});

describe("the worker's answers", () => {
  it("answers a shell file from the shell cache with the site's isolation headers", async () => {
    await shellHas("_expo/static/js/web/entry-1.js", "console.log(1)", "text/javascript");
    const response = await ask("/_expo/static/js/web/entry-1.js");
    expect(await response?.text()).toBe("console.log(1)");
    expect(response?.headers.get("content-type")).toBe("text/javascript");
    expect(response?.headers.get("cross-origin-opener-policy")).toBe("same-origin");
    expect(response?.headers.get("cross-origin-embedder-policy")).toBe("require-corp");
    expect(response?.headers.get("cross-origin-resource-policy")).toBe("same-origin");
    expect(response?.headers.get("content-security-policy")).toBe("default-src 'none'");
    expect(net.requests).toEqual([]);
  });

  it("answers a navigation with its page, a route with a parameter with its page, and the rest with the not-found page and a 404", async () => {
    await shellHas("index.html", "home");
    await shellHas("settings/index.html", "settings");
    await shellHas("table/%5BsaveId%5D.html", "table");
    await shellHas("%2Bnot-found.html", "lost");
    for (const [path, body, status] of [["/", "home", 200], ["/settings", "settings", 200], ["/settings/", "settings", 200], ["/table/abc", "table", 200], ["/nowhere", "lost", 404]] as const) {
      const response = await ask(path, { navigate: true });
      expect(response?.status, path).toBe(status);
      expect(await response?.text(), path).toBe(body);
      expect(response?.headers.get("cross-origin-embedder-policy"), path).toBe("require-corp");
    }
    expect(net.requests).toEqual([]);
  });

  it("answers a page with its bytes, so a stored Blob that is gone after the answer does not fail the page (issue #392)", async () => {
    // WebKit reads a Blob answer again by its blob URL after respondWith; a Blob whose data is not found then fails the navigation with "WebKitBlobResource error 1".
    await shellHas("index.html", "home");
    const shell = await caches.open(SHELL);
    const gone = new Blob(["home"]);
    Object.defineProperty(gone, "stream", { value: () => new ReadableStream({ start: (controller) => controller.error(new TypeError("WebKitBlobResource error 1")) }) });
    const match = shell.match.bind(shell);
    shell.match = async (request) => {
      const hit = await match(request);
      if (hit) Object.defineProperty(hit, "blob", { value: async () => gone });
      return hit;
    };
    const response = await ask("/", { navigate: true });
    expect(await response?.text()).toBe("home");
    expect(response?.headers.get("content-type")).toBe("text/html");
  });

  it("leaves another origin, another method and an unknown path to the network", () => {
    expect(respondTo(new Request("https://ringsdb.com/api/public/decklist/1"), config(), { caches, fetch: net.fetch, origin: ORIGIN }, () => undefined)).toBeNull();
    expect(ask("/_expo/static/js/web/entry-1.js", { method: "POST" })).toBeNull();
    expect(ask("/api/unknown")).toBeNull();
    expect(ask("/assets/assets/scans/unlisted.jpg")).toBeNull();
  });

  it("falls back to the network for a shell file a complete cache lacks", async () => {
    for (const [path, body] of Object.entries(SHELL_BODIES)) net.files.set(path, body);
    await precache(config(), { caches, fetch: net.fetch, origin: ORIGIN });
    await (await caches.open(SHELL)).delete(`${ORIGIN}/_expo/static/js/web/entry-1.js`);
    net.files.set("/_expo/static/js/web/entry-1.js", "from network");
    net.requests.length = 0;
    expect(await (await ask("/_expo/static/js/web/entry-1.js"))?.text()).toBe("from network");
    expect(net.requests).toHaveLength(1);
  });

  it("keeps a page of a shell an install with no page open left, then answers it from the cache", async () => {
    for (const [path, body] of Object.entries(SHELL_BODIES)) net.files.set(path, body);
    const response = await ask("/", { navigate: true });
    expect(await response?.text()).toBe("home");
    expect(response?.headers.get("cross-origin-embedder-policy")).toBe("require-corp");
    expect(net.requests.map((request) => new URL(request.url).pathname)).toEqual(["/index.html"]);
    expect(await (await (await caches.open(SHELL)).match(`${ORIGIN}/index.html`))?.text()).toBe("home");
  });

  it("answers an unchanged page offline from an older build's cache while the shell is not complete", async () => {
    await (await caches.open("mep-shell-v0")).put(`${ORIGIN}/index.html`, stored(new Blob(["home"]), "text/html", hashText("home")));
    net.offline = true;
    expect(await (await ask("/", { navigate: true }))?.text()).toBe("home");
  });

  it("answers every file from the older build while this build's shell is not complete, unhashed ones and this build's kept ones too", async () => {
    const old = await caches.open("mep-shell-v0");
    await old.put(`${ORIGIN}/index.html`, stored(new Blob(["old home"]), "text/html", "h-old"));
    await old.put(`${ORIGIN}/_expo/static/js/web/entry-0.js`, stored(new Blob(["old entry"]), "text/javascript", "h-old-entry"));
    // A file whose name holds no hash, which both builds have (canvaskit.wasm in the export): the older page gets its own build's.
    await old.put(`${ORIGIN}/settings/index.html`, stored(new Blob(["old settings"]), "text/html", "h-old-settings"));
    // A page of this build kept before its shell is complete does not switch the app to this build.
    await shellHas("index.html", "home");
    net.offline = true;
    const page = await ask("/", { navigate: true });
    expect(await page?.text()).toBe("old home");
    expect(page?.headers.get("cross-origin-embedder-policy")).toBe("require-corp");
    expect(await (await ask("/_expo/static/js/web/entry-0.js"))?.text()).toBe("old entry");
    expect(await (await ask("/settings/index.html"))?.text()).toBe("old settings");
    // A file the older build does not have is this build's.
    await shellHas("_expo/static/js/web/entry-1.js", "entry", "text/javascript");
    expect(await (await ask("/_expo/static/js/web/entry-1.js"))?.text()).toBe("entry");
  });

  it("answers from the build that ran last, the oldest older cache, not a later install that did not finish", async () => {
    await (await caches.open("mep-shell-v0")).put(`${ORIGIN}/index.html`, stored(new Blob(["v0 home"]), "text/html", "h-v0"));
    await (await caches.open("mep-shell-v0b")).put(`${ORIGIN}/index.html`, stored(new Blob(["v0b home"]), "text/html", "h-v0b"));
    net.offline = true;
    expect(await (await ask("/", { navigate: true }))?.text()).toBe("v0 home");
  });

  it("answers this build from the first page load that finds its shell complete, after it deletes the older caches", async () => {
    for (const [path, body] of Object.entries(SHELL_BODIES)) net.files.set(path, body);
    const old = await caches.open("mep-shell-v0");
    await old.put(`${ORIGIN}/index.html`, stored(new Blob(["old home"]), "text/html", "h-old"));
    await old.put(`${ORIGIN}/settings/index.html`, stored(new Blob(["old settings"]), "text/html", "h-old-settings"));
    await precache(config(), { caches, fetch: net.fetch, origin: ORIGIN });
    // A request of the older page still open is its build's until a page load.
    expect(await (await ask("/settings/index.html"))?.text()).toBe("old settings");
    expect(await (await ask("/", { navigate: true }))?.text()).toBe("home");
    expect(await caches.keys()).not.toContain("mep-shell-v0");
    expect(await (await ask("/settings/index.html"))?.text()).toBe("settings");
  });

  it("answers the older build's page, not bytes the build did not make, when the page cannot be kept", async () => {
    await (await caches.open("mep-shell-v0")).put(`${ORIGIN}/index.html`, stored(new Blob(["old home"]), "text/html", "h-old"));
    net.files.set("/index.html", "home <script>injected by a proxy</script>");
    expect(await (await ask("/", { navigate: true }))?.text()).toBe("old home");
  });

  it("fails an offline page load when the shell is not complete and no older build has the page, as the page would without a worker", async () => {
    net.offline = true;
    await expect(ask("/", { navigate: true })).rejects.toThrow();
  });

  it("sends a hashed file this build does not have to the network", async () => {
    net.files.set("/_expo/static/js/web/entry-9.js", "elsewhere");
    expect(await (await ask("/_expo/static/js/web/entry-9.js"))?.text()).toBe("elsewhere");
  });
});

describe("the large files", () => {
  it("fetches a file on a miss, answers it and keeps the whole file", async () => {
    const response = await ask(`/${PICTURE}`);
    expect(await response?.text()).toBe("PICTURE-BYTES");
    await settled();
    expect(await (await (await caches.open(FILES)).match(`${ORIGIN}/${PICTURE}`))?.text()).toBe("PICTURE-BYTES");
  });

  it("answers a kept file from the cache with the isolation headers and no request", async () => {
    await ask(`/${PICTURE}`);
    await settled();
    net.requests.length = 0;
    net.offline = true;
    const response = await ask(`/${PICTURE}`);
    expect(await response?.text()).toBe("PICTURE-BYTES");
    expect(response?.headers.get("cross-origin-embedder-policy")).toBe("require-corp");
    expect(response?.headers.get("cross-origin-resource-policy")).toBe("same-origin");
    expect(net.requests).toEqual([]);
  });

  it("fetches, keeps and answers a fan-made picture that no list of the build names, and answers it offline from the cache", async () => {
    const path = `fan-made/${"c".repeat(64)}`;
    net.files.set(`/${path}`, "FAN-BYTES");
    expect(await (await ask(`/${path}`))?.text()).toBe("FAN-BYTES");
    await settled();
    expect(await (await (await caches.open(FILES)).match(`${ORIGIN}/${path}`))?.text()).toBe("FAN-BYTES");
    net.requests.length = 0;
    net.offline = true;
    const kept = await ask(`/${path}`);
    expect(await kept?.text()).toBe("FAN-BYTES");
    expect(kept?.headers.get("cross-origin-embedder-policy")).toBe("require-corp");
    expect(net.requests).toEqual([]);
  });

  it("leaves a path under the fan-made folder that is no SHA-256 to the network", () => {
    expect(ask("/fan-made/not-a-hash")).toBeNull();
    expect(ask(`/fan-made/${"c".repeat(63)}`)).toBeNull();
  });

  it("answers an Italian picture from the cache only, with the site's headers and a range, and offline", async () => {
    const path = `pictures-it/${"d".repeat(64)}`;
    await (await caches.open(FILES)).put(`${ORIGIN}/${path}`, stored(new Blob(["ITALIAN-BYTES"]), "image/jpeg"));
    const kept = await ask(`/${path}`);
    expect(await kept?.text()).toBe("ITALIAN-BYTES");
    expect(kept?.headers.get("content-type")).toBe("image/jpeg");
    expect(kept?.headers.get("cross-origin-embedder-policy")).toBe("require-corp");
    expect(kept?.headers.get("cross-origin-resource-policy")).toBe("same-origin");
    const part = await ask(`/${path}`, { headers: { range: "bytes=0-6" } });
    expect(part?.status).toBe(206);
    expect(await part?.text()).toBe("ITALIAN");
    net.offline = true;
    expect(await (await ask(`/${path}`))?.text()).toBe("ITALIAN-BYTES");
    expect(net.requests).toEqual([]);
  });

  it("answers an Italian picture that is not kept with a 404 of its own and never asks the network, and keeps nothing", async () => {
    const path = `pictures-it/${"e".repeat(64)}`;
    net.files.set(`/${path}`, "SERVER-HAS-IT");
    const response = await ask(`/${path}`);
    expect(response?.status).toBe(404);
    expect(response?.headers.get("cache-control")).toBe("no-store");
    expect(response?.headers.get("cross-origin-embedder-policy")).toBe("require-corp");
    await settled();
    expect(net.requests).toEqual([]);
    expect((await (await caches.open(FILES)).keys()).length).toBe(0);
  });

  it("answers a Spanish or German picture from the cache only, and a /pictures/<language>/<sha256> request is the network's", async () => {
    for (const folder of ["pictures-es", "pictures-de"]) {
      const path = `${folder}/${"f".repeat(64)}`;
      await (await caches.open(FILES)).put(`${ORIGIN}/${path}`, stored(new Blob(["SPANISH-BYTES"]), "image/jpeg"));
      net.offline = true;
      expect(await (await ask(`/${path}`))?.text()).toBe("SPANISH-BYTES");
      expect(net.requests).toEqual([]);
      net.offline = false;
      const gone = await ask(`/${folder}/${"0".repeat(64)}`);
      expect(gone?.status).toBe(404);
      expect(net.requests).toEqual([]);
    }
    expect(ask(`/pictures/es/${"f".repeat(64)}`)).toBeNull();
  });

  it("leaves a path under the Italian folder that is no SHA-256 to the network", () => {
    expect(ask("/pictures-it/not-a-hash")).toBeNull();
    expect(ask(`/pictures-it/${"e".repeat(63)}`)).toBeNull();
  });

  it("keeps nothing for a file the network does not have", async () => {
    net.files.delete(`/${PICTURE}`);
    expect((await ask(`/${PICTURE}`))?.status).toBe(404);
    await settled();
    expect((await (await caches.open(FILES)).keys()).length).toBe(0);
  });

  it("answers a range from the kept whole file with a 206", async () => {
    await (await caches.open(FILES)).put(`${ORIGIN}/${LOOP}`, stored(new Blob(["0123456789"]), "audio/mp4"));
    net.offline = true;
    const part = await ask(`/${LOOP}`, { headers: { range: "bytes=2-5" } });
    expect(part?.status).toBe(206);
    expect(part?.headers.get("content-range")).toBe("bytes 2-5/10");
    expect(part?.headers.get("accept-ranges")).toBe("bytes");
    expect(await part?.text()).toBe("2345");
    const open = await ask(`/${LOOP}`, { headers: { range: "bytes=0-" } });
    expect(open?.headers.get("content-range")).toBe("bytes 0-9/10");
    const past = await ask(`/${LOOP}`, { headers: { range: "bytes=10-" } });
    expect(past?.status).toBe(416);
    expect(past?.headers.get("content-range")).toBe("bytes */10");
  });

  it("answers a range for a file it does not hold from the network, then keeps the whole file in the background", async () => {
    const part = await ask(`/${LOOP}`, { headers: { range: "bytes=0-3" } });
    expect(part?.status).toBe(206);
    expect(await part?.text()).toBe("0123");
    await settled();
    expect(await (await (await caches.open(FILES)).match(`${ORIGIN}/${LOOP}`))?.text()).toBe("0123456789");
    // Two ranges at once ask for one background fetch.
    net.requests.length = 0;
    const again = await ask(`/${LOOP}`, { headers: { range: "bytes=4-5" } });
    expect(await again?.text()).toBe("45");
    expect(net.requests).toEqual([]);
  });

  it("does not fetch a file over the background limit whole", async () => {
    net.files.set(`/${LOOP}`, "x".repeat(32));
    const response = new Response("x".repeat(32), { headers: { "content-length": "32" } });
    await keepWhole(response, LOOP, config(), { caches, fetch: net.fetch, origin: ORIGIN }, 16);
    expect((await (await caches.open(FILES)).keys()).length).toBe(0);
    expect(BACKGROUND_FILL_LIMIT).toBe(16 * 1024 * 1024);
  });

  // A booklet is read by ranges, so a booklet the player opened is on the device afterwards only if the whole file is fetched in the background: the limit is the loops' for music and
  // far above the largest booklet's 30 MB for a booklet, whether the site serves it from its assets or from R2.
  it("fetches a booklet whole in the background after its first range, up to its own limit", async () => {
    const BOOK = "assets/assets/booklets/dream-chaser.aaa.pdf";
    expect(fillLimitOf(BOOK)).toBe(BOOKLET_FILL_LIMIT);
    expect(fillLimitOf(LOOP)).toBe(BACKGROUND_FILL_LIMIT);
    expect(BOOKLET_FILL_LIMIT).toBeGreaterThan(31_064_590);
    net.files.set(`/${BOOK}`, "%PDF-0123456789");
    const withBook = config({ files: `${config().files}\n${BOOK}` });
    const deps = { caches, fetch: net.fetch, origin: ORIGIN };
    const pending: Promise<unknown>[] = [];
    const part = await respondTo(new Request(`${ORIGIN}/${BOOK}`, { headers: { range: "bytes=0-4" } }), withBook, deps, (work) => pending.push(work));
    expect(part?.status).toBe(206);
    expect(await part?.text()).toBe("%PDF-");
    await Promise.all(pending);
    expect(await (await (await caches.open(FILES)).match(`${ORIGIN}/${BOOK}`))?.text()).toBe("%PDF-0123456789");
    net.requests.length = 0;
    net.offline = true;
    const offline = await respondTo(new Request(`${ORIGIN}/${BOOK}`, { headers: { range: "bytes=5-9" } }), withBook, deps, () => undefined);
    expect(offline?.status).toBe(206);
    expect(await offline?.text()).toBe("01234");
  });

  it("answers a miss with a network error when offline, as the page would have it without a worker", async () => {
    net.offline = true;
    await expect(ask(`/${PICTURE}`)).rejects.toThrow();
  });
});

// A cache whose reads fail the way Safari's did ("Load failed" for a file that was there): the first `failures` reads of the stored body (as a Blob or as bytes) reject, or the first matches throw.
class FlakyCache {
  matches = 0;
  bodyReads = 0;
  readonly inner: CacheLike;
  readonly how: { matchFails?: number; bodyFails?: number; missOnce?: boolean; lateMatchFails?: number; missUntil?: number };
  constructor(inner: CacheLike, how: { matchFails?: number; bodyFails?: number; missOnce?: boolean; lateMatchFails?: number; missUntil?: number }) {
    this.inner = inner;
    this.how = how;
  }
  async match(request: string): Promise<Response | undefined> {
    this.matches += 1;
    if (this.matches <= (this.how.matchFails ?? 0)) throw new TypeError("Load failed");
    if (this.how.missOnce && this.matches === 1) return undefined;
    if (this.how.missUntil !== undefined && this.matches < this.how.missUntil) return undefined;
    if (this.matches > 1 && this.matches <= 1 + (this.how.lateMatchFails ?? 0)) throw new TypeError("Load failed");
    const hit = await this.inner.match(request);
    if (!hit) return hit;
    const flaky = this;
    return new Proxy(hit, {
      get(target, name) {
        if (name === "blob" || name === "arrayBuffer") {
          return async () => {
            flaky.bodyReads += 1;
            if (flaky.bodyReads <= (flaky.how.bodyFails ?? 0)) throw new TypeError("Load failed");
            return name === "blob" ? target.blob() : target.arrayBuffer();
          };
        }
        const value = Reflect.get(target, name, target) as unknown;
        return typeof value === "function" ? (value as () => unknown).bind(target) : value;
      },
    });
  }
  put = (request: string, response: Response) => this.inner.put(request, response);
  delete = (request: string) => this.inner.delete(request);
  keys = () => this.inner.keys();
}

describe("a kept file whose first read fails", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  // Runs the worker's answer on the fake clock and settles it, with the time it took.
  async function askThrough(flaky: { how: ConstructorParameters<typeof FlakyCache>[1]; offline?: boolean; path?: string; init?: RequestInit; stored?: boolean }): Promise<{ response: Response | undefined; cache: FlakyCache; failure: unknown; took: number }> {
    const path = flaky.path ?? `/${PICTURE}`;
    if (flaky.stored !== false) await (await caches.open(FILES)).put(`${ORIGIN}${path}`, stored(new Blob(["PICTURE-BYTES"]), "image/jpeg"));
    const cache = new FlakyCache(await caches.open(FILES), flaky.how);
    const through = { open: async () => cache, keys: async () => [FILES], delete: async () => true };
    net.offline = flaky.offline ?? true;
    const started = Date.now();
    let failure: unknown;
    let response: Response | undefined;
    const answered = respondTo(new Request(`${ORIGIN}${path}`, flaky.init), config(), { caches: through, fetch: net.fetch, origin: ORIGIN }, (promise) => work.push(promise))!.then(
      (value) => void (response = value),
      (error: unknown) => void (failure = error),
    );
    await vi.runAllTimersAsync();
    await answered;
    return { response, cache, failure, took: Date.now() - started };
  }

  const TOTAL = RETRY_DELAYS_MS.reduce((sum, ms) => sum + ms, 0);

  it("reads the stored body again and answers the file, with the network off", async () => {
    const { response, cache, took } = await askThrough({ how: { bodyFails: 1 } });
    expect(await response?.text()).toBe("PICTURE-BYTES");
    expect(cache.bodyReads).toBe(2);
    expect(net.requests).toEqual([]);
    expect(took).toBe(100);
  });

  it("keeps reading through a run of failed matches until the cache answers", async () => {
    const { response, cache, took } = await askThrough({ how: { matchFails: 3 } });
    expect(await response?.text()).toBe("PICTURE-BYTES");
    expect(cache.matches).toBe(4);
    expect(net.requests).toEqual([]);
    expect(took).toBe(TOTAL);
  });

  it("does the same for a range and for a match that throws", async () => {
    const part = await askThrough({ how: { matchFails: 2 }, init: { headers: { range: "bytes=0-6" } } });
    expect(part.response?.status).toBe(206);
    expect(await part.response?.text()).toBe("PICTURE");
    expect(net.requests).toEqual([]);
  });

  it("reads the cache again after the network failed when the first match missed, and answers the file", async () => {
    const { response, cache, took } = await askThrough({ how: { missOnce: true } });
    expect(await response?.text()).toBe("PICTURE-BYTES");
    expect(cache.matches).toBe(2);
    expect(net.requests).toHaveLength(1);
    expect(work).toEqual([]);
    expect(took).toBe(100);
  });

  it("reads again after the network failed when the late reads throw at first", async () => {
    const { response, cache } = await askThrough({ how: { missOnce: true, lateMatchFails: 2 } });
    expect(await response?.text()).toBe("PICTURE-BYTES");
    expect(cache.matches).toBe(4);
  });

  it("reads the late reads from the unused pauses when the first reads threw once and then missed", async () => {
    // Match 1 throws, match 2 (after the first pause) misses, the network fails, the late reads use the two pauses left and the second hits.
    const { response, cache, took } = await askThrough({ how: { matchFails: 1, missUntil: 4 } });
    expect(await response?.text()).toBe("PICTURE-BYTES");
    expect(cache.matches).toBe(4);
    expect(net.requests).toHaveLength(1);
    expect(took).toBe(RETRY_DELAYS_MS[0] + RETRY_DELAYS_MS[1] + RETRY_DELAYS_MS[2]);
  });

  it("waits through the delays before the network when a read that throws is followed by an online fetch", async () => {
    const { response, took } = await askThrough({ how: { matchFails: 99 }, offline: false });
    expect(response?.status).toBe(200);
    expect(took).toBe(TOTAL);
  });

  it("falls to the network after every read failed, and the network's failure stands offline", async () => {
    const { failure, cache, took } = await askThrough({ how: { bodyFails: 99 } });
    expect(failure).toBeInstanceOf(TypeError);
    // Four reads before the network (three pauses), one read after it.
    expect(cache.bodyReads).toBe(5);
    expect(net.requests).toHaveLength(1);
    expect(took).toBe(TOTAL);
  });

  it("fails about a second after the network when the file is not on the device and the cache only misses", async () => {
    const { failure, cache, took } = await askThrough({ how: {}, stored: false });
    expect(failure).toBeInstanceOf(TypeError);
    expect(cache.matches).toBe(1 + RETRY_DELAYS_MS.length);
    expect(took).toBe(TOTAL);
  });

  it("answers a file the cache never held from the network online, with no wait", async () => {
    const started = Date.now();
    const response = await ask(`/${LOOP}`);
    expect(await response?.text()).toBe("0123456789");
    expect(Date.now() - started).toBe(0);
  });

  it("answers a kept file with no wait when the first read works", async () => {
    const { response, took } = await askThrough({ how: {} });
    expect(await response?.text()).toBe("PICTURE-BYTES");
    expect(took).toBe(0);
  });

  it("waits for nothing online when the file is not kept and the network answers", async () => {
    const { response, took } = await askThrough({ how: {}, stored: false, offline: false, path: `/${LOOP}` });
    expect(response?.status).toBe(200);
    expect(took).toBe(0);
  });
});
