import { beforeEach, describe, expect, it } from "vitest";

import { stored } from "./answer.ts";
import { clean, INSTALL_PARALLEL, precache, staleFiles, staleShellCaches } from "./lifecycle.ts";
import { config, FakeCaches, hashText, network, ORIGIN, SHELL_BODIES } from "./test-kit.ts";

const SITE = SHELL_BODIES;

let caches: FakeCaches;
let net: ReturnType<typeof network>;
const deps = () => ({ caches, fetch: net.fetch, origin: ORIGIN });

beforeEach(() => {
  caches = new FakeCaches();
  net = network(SITE);
});

describe("install", () => {
  it("keeps every shell file in a cache named for the build, under its key, with its build hash", async () => {
    await precache(config(), deps());
    const shell = await caches.open("mep-shell-v1");
    expect([...shell.entries.keys()].sort()).toEqual(
      ["index.html", "settings/index.html", "table/%5BsaveId%5D.html", "%2Bnot-found.html", "_expo/static/js/web/entry-1.js"].map((key) => `${ORIGIN}/${key}`).sort(),
    );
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

describe("activate", () => {
  it("deletes the shell caches of other builds and no other cache", async () => {
    await caches.open("mep-shell-v0");
    await caches.open("mep-shell-v1");
    await caches.open("mep-files");
    await caches.open("other");
    await clean(config(), deps());
    expect(await caches.keys()).toEqual(["mep-shell-v1", "mep-files", "other"]);
  });

  it("drops the large files this build no longer has and keeps the rest", async () => {
    const files = await caches.open("mep-files");
    for (const key of ["assets/assets/scans/00001.aaa.jpg", "assets/assets/scans/00002.old.jpg", "assets/assets/music/menu.bbb.m4a"]) await files.put(`${ORIGIN}/${key}`, stored(new Blob(["x"]), "x"));
    await clean(config(), deps());
    expect([...files.entries.keys()].sort()).toEqual([`${ORIGIN}/assets/assets/music/menu.bbb.m4a`, `${ORIGIN}/assets/assets/scans/00001.aaa.jpg`]);
  });

  it("names what is stale", () => {
    expect(staleShellCaches(["mep-shell-a", "mep-shell-b", "mep-files", "x"], "mep-shell-", "mep-shell-b")).toEqual(["mep-shell-a"]);
    expect(staleFiles([`${ORIGIN}/a`, `${ORIGIN}/b`, "https://other/c"], new Set(["a"]), ORIGIN)).toEqual([`${ORIGIN}/b`]);
  });
});
