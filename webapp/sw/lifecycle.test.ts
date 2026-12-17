import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { stored } from "./answer.ts";
import { activate, dropStaleFiles, FILL_RETRY_MS, fillShell, install, INSTALL_PARALLEL, keepShellFile, precache, resetShellState, SHELL_COMPLETE_KEY, shellComplete, staleFiles } from "./lifecycle.ts";
import { dropOlderShells, staleShellCaches } from "./older.ts";
import { config, FakeCaches, hashText, network, ORIGIN, SHELL_BODIES } from "./test-kit.ts";

const SITE = SHELL_BODIES;

let caches: FakeCaches;
let net: ReturnType<typeof network>;
const deps = () => ({ caches, fetch: net.fetch, origin: ORIGIN });

beforeEach(() => {
  caches = new FakeCaches();
  net = network(SITE);
  resetShellState();
});

afterEach(() => {
  vi.useRealTimers();
});

const SHELL_KEYS = ["index.html", "settings/index.html", "table/%5BsaveId%5D.html", "%2Bnot-found.html", "_expo/static/js/web/entry-1.js"];

describe("install", () => {
  it("keeps every shell file in a cache named for the build, under its key, with its build hash", async () => {
    await precache(config(), deps());
    const shell = await caches.open("mep-shell-v1");
    expect([...shell.entries.keys()].sort()).toEqual([...SHELL_KEYS, SHELL_COMPLETE_KEY].map((key) => `${ORIGIN}/${key}`).sort());
    expect(await shellComplete(config(), deps())).toBe(true);
    expect(shell.entries.get(`${ORIGIN}/index.html`)?.headers.get("x-mep-hash")).toBe(hashText("home"));
    expect(await shell.entries.get(`${ORIGIN}/index.html`)?.text()).toBe("home");
  });

  it("asks the server again for a page, and lets the browser reuse a file whose name holds its hash", async () => {
    await precache(config(), deps());
    const how = new Map(net.requests.map((request) => [new URL(request.url).pathname, request.cache]));
    expect(how.get("/index.html")).toBe("reload");
    expect(how.get("/_expo/static/js/web/entry-1.js")).toBe("default");
  });

  it("fetches only what an older build's cache lacks or has changed", async () => {
    const old = await caches.open("mep-shell-v0");
    await old.put(`${ORIGIN}/index.html`, stored(new Blob(["home"]), "text/html", hashText("home")));
    await old.put(`${ORIGIN}/settings/index.html`, stored(new Blob(["old settings"]), "text/html", "h-OLD"));
    await precache(config(), deps());
    const asked = net.requests.map((request) => new URL(request.url).pathname);
    expect(asked).not.toContain("/index.html");
    expect(asked).toContain("/settings/index.html");
    expect(await (await caches.open("mep-shell-v1")).entries.get(`${ORIGIN}/settings/index.html`)?.text()).toBe("settings");
  });

  it("fails the install when a file's bytes are not the build's, and keeps the old build's cache", async () => {
    await (await caches.open("mep-shell-v0")).put(`${ORIGIN}/index.html`, stored(new Blob(["old"]), "text/html", "h-old"));
    net.files.set("/settings/index.html", "settings <script>injected by a proxy</script>");
    await expect(precache(config(), deps())).rejects.toThrow("settings/index.html: the bytes served are not the build's");
    expect(caches.stores.has("mep-shell-v1")).toBe(false);
    expect(caches.stores.has("mep-shell-v0")).toBe(true);
  });

  it("copies a file forward from an older cache only under the same hash", async () => {
    const old = await caches.open("mep-shell-v0");
    await old.put(`${ORIGIN}/settings/index.html`, stored(new Blob(["rewritten"]), "text/html", "h-OTHER"));
    await precache(config(), deps());
    expect(await (await caches.open("mep-shell-v1")).entries.get(`${ORIGIN}/settings/index.html`)?.text()).toBe("settings");
  });

  it("fails and deletes what it wrote when one file cannot be fetched, leaving the older build's cache alone", async () => {
    await (await caches.open("mep-shell-v0")).put(`${ORIGIN}/index.html`, stored(new Blob(["old"]), "text/html", "h-old"));
    net.files.delete("/settings/index.html");
    await expect(precache(config(), deps())).rejects.toThrow("settings/index.html: 404");
    expect(caches.stores.has("mep-shell-v1")).toBe(false);
    expect(caches.stores.has("mep-shell-v0")).toBe(true);
  });

  it("fails when the network is gone", async () => {
    net.offline = true;
    await expect(precache(config(), deps())).rejects.toThrow();
    expect(caches.stores.has("mep-shell-v1")).toBe(false);
  });

  it("fetches several files at once", () => {
    expect(INSTALL_PARALLEL).toBeGreaterThan(1);
  });
});

describe("an install with no page open (issue #392)", () => {
  // WebKit stops a site's workers soon after its last page closes, an installing one too; a page the old worker cannot load never runs the update.
  it("keeps the whole shell while a page is open, and nothing with none, so it ends at once", async () => {
    await install(config(), deps(), async () => 0);
    expect(net.requests).toEqual([]);
    expect(await shellComplete(config(), deps())).toBe(false);
    await install(config(), deps(), async () => 1);
    expect(await shellComplete(config(), deps())).toBe(true);
  });

  it("keeps the whole shell when the browser cannot say whether a page is open", async () => {
    await install(config(), deps(), () => Promise.reject(new Error("no clients")));
    expect(await shellComplete(config(), deps())).toBe(true);
  });

  it("keeps the older builds' caches at activate while the shell is not complete", async () => {
    await caches.open("mep-shell-v0");
    await install(config(), deps(), async () => 0);
    await activate(config(), deps());
    expect(await caches.keys()).toContain("mep-shell-v0");
  });

  it("fills the shell, copying unchanged files from an older build, then marks it complete and keeps the older caches for a page load to drop", async () => {
    const old = await caches.open("mep-shell-v0");
    await old.put(`${ORIGIN}/index.html`, stored(new Blob(["home"]), "text/html", hashText("home")));
    await fillShell(config(), deps());
    const asked = net.requests.map((request) => new URL(request.url).pathname);
    expect(asked).not.toContain("/index.html");
    expect(asked).toHaveLength(SHELL_KEYS.length - 1);
    expect(await shellComplete(config(), deps())).toBe(true);
    expect(await caches.keys()).toContain("mep-shell-v0");
    await fillShell(config(), deps());
    expect(net.requests).toHaveLength(SHELL_KEYS.length - 1);
  });

  it("keeps what a failed fill kept, waits FILL_RETRY_MS before another, and the next fill fetches only the rest", async () => {
    vi.useFakeTimers();
    await caches.open("mep-shell-v0");
    net.files.delete("/settings/index.html");
    await expect(fillShell(config(), deps())).rejects.toThrow("settings/index.html: 404");
    expect(await caches.keys()).toContain("mep-shell-v0");
    const kept = [...(await caches.open("mep-shell-v1")).entries.keys()];
    expect(kept.length).toBeGreaterThan(0);
    net.requests.length = 0;
    await fillShell(config(), deps());
    expect(net.requests).toEqual([]);
    net.files.set("/settings/index.html", "settings");
    vi.advanceTimersByTime(FILL_RETRY_MS);
    await fillShell(config(), deps());
    expect(net.requests).toHaveLength(SHELL_KEYS.length - kept.length);
    expect(await shellComplete(config(), deps())).toBe(true);
  });

  it("drops the older builds' shell caches at activate when the shell is complete, and the stale large files either way", async () => {
    const files = await caches.open("mep-files");
    await files.put(`${ORIGIN}/assets/assets/scans/00002.old.jpg`, stored(new Blob(["x"]), "x"));
    await caches.open("mep-shell-v0");
    await activate(config(), deps());
    expect(await caches.keys()).toContain("mep-shell-v0");
    expect(files.entries.size).toBe(0);
    await precache(config(), deps());
    await activate(config(), deps());
    expect(await caches.keys()).not.toContain("mep-shell-v0");
  });

  it("shares one fetch between a fill and a page's request for the same file", async () => {
    await Promise.all([fillShell(config(), deps()), keepShellFile(config(), deps(), "index.html")]);
    expect(net.requests.filter((request) => new URL(request.url).pathname === "/index.html")).toHaveLength(1);
  });
});

describe("activate", () => {
  it("deletes the shell caches of other builds and no other cache", async () => {
    await caches.open("mep-shell-v0");
    await caches.open("mep-shell-v1");
    await caches.open("mep-files");
    await caches.open("other");
    await dropOlderShells(config(), deps());
    expect(await caches.keys()).toEqual(["mep-shell-v1", "mep-files", "other"]);
  });

  it("drops the large files this build no longer has and keeps the rest", async () => {
    const files = await caches.open("mep-files");
    for (const key of ["assets/assets/scans/00001.aaa.jpg", "assets/assets/scans/00002.old.jpg", "assets/assets/music/menu.bbb.m4a"]) await files.put(`${ORIGIN}/${key}`, stored(new Blob(["x"]), "x"));
    await dropStaleFiles(config(), deps());
    expect([...files.entries.keys()].sort()).toEqual([`${ORIGIN}/assets/assets/music/menu.bbb.m4a`, `${ORIGIN}/assets/assets/scans/00001.aaa.jpg`]);
  });

  it("keeps a fan-made picture, which no build's list names", async () => {
    const files = await caches.open("mep-files");
    const kept = `fan-made/${"a".repeat(64)}`;
    for (const key of [kept, "fan-made/not-a-hash", "assets/assets/scans/00002.old.jpg"]) await files.put(`${ORIGIN}/${key}`, stored(new Blob(["x"]), "x"));
    await dropStaleFiles(config(), deps());
    expect([...files.entries.keys()]).toEqual([`${ORIGIN}/${kept}`]);
  });

  it("keeps an Italian picture, which no build's list names, and drops a path under its folder that is no hash", async () => {
    const files = await caches.open("mep-files");
    const kept = `pictures-it/${"b".repeat(64)}`;
    for (const key of [kept, "pictures-it/not-a-hash"]) await files.put(`${ORIGIN}/${key}`, stored(new Blob(["x"]), "x"));
    await dropStaleFiles(config(), deps());
    expect([...files.entries.keys()]).toEqual([`${ORIGIN}/${kept}`]);
  });

  it("keeps a Spanish and a German picture too", async () => {
    const files = await caches.open("mep-files");
    const kept = [`pictures-es/${"c".repeat(64)}`, `pictures-de/${"d".repeat(64)}`];
    for (const key of [...kept, "pictures-es/not-a-hash"]) await files.put(`${ORIGIN}/${key}`, stored(new Blob(["x"]), "x"));
    await dropStaleFiles(config(), deps());
    expect([...files.entries.keys()].sort()).toEqual(kept.map((key) => `${ORIGIN}/${key}`).sort());
  });

  it("names what is stale", () => {
    expect(staleShellCaches(["mep-shell-a", "mep-shell-b", "mep-files", "x"], "mep-shell-", "mep-shell-b")).toEqual(["mep-shell-a"]);
    expect(staleFiles([`${ORIGIN}/a`, `${ORIGIN}/b`, "https://other/c"], new Set(["a"]), ORIGIN)).toEqual([`${ORIGIN}/b`]);
  });
});
