import { createHash, generateKeyPairSync, sign } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { updateFileUrl, UPDATE_MANIFEST_URL, UPDATE_SIGNATURE_URL } from "./policy.ts";
import { activeRoot, createUpdater, type FetchBytes, type UpdateState } from "./updates.ts";

const { publicKey, privateKey } = generateKeyPairSync("ed25519");
const KEY = publicKey.export({ format: "der", type: "spki" }).subarray(-32).toString("base64");
const sha = (text: string): string => createHash("sha256").update(text).digest("hex");

type Site = { manifest: string; signature: string; files: Map<string, string>; requests: string[]; status: Record<string, number> };

function release(version: string, files: Record<string, string>, change: { tamper?: boolean } = {}): Site {
  const manifest = JSON.stringify({ version, engine: 12, protocol: 1, files: Object.fromEntries(Object.entries(files).map(([name, body]) => [name, { sha256: sha(body), size: Buffer.byteLength(body) }])) });
  const site: Site = { manifest, signature: sign(null, Buffer.from(manifest), privateKey).toString("base64"), files: new Map(Object.values(files).map((body) => [sha(body), body])), requests: [], status: {} };
  if (change.tamper) site.manifest = manifest.replace(version, "9.9.9");
  return site;
}

const serve = (site: Site): FetchBytes => async (url) => {
  site.requests.push(url);
  const status = site.status[url] ?? 200;
  let body: string | undefined;
  if (url === UPDATE_MANIFEST_URL) body = site.manifest;
  else if (url === UPDATE_SIGNATURE_URL) body = site.signature;
  else body = site.files.get(url.slice(url.lastIndexOf("/") + 1));
  if (body === undefined) return { status: 404, bytes: async () => new Uint8Array() };
  return { status, bytes: async () => new Uint8Array(Buffer.from(body)) };
};

let dir: string;
let states: UpdateState[];
let relaunched: number;
beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), "mep-update-"));
  states = [];
  relaunched = 0;
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

const updater = (site: Site, change: { running?: string; publicKey?: string } = {}) =>
  createUpdater({ dir, running: change.running ?? "1.4.0", publicKey: change.publicKey ?? KEY, fetch: serve(site), now: () => 99, onChange: (state) => states.push(state), relaunch: () => void (relaunched += 1) });

const FILES = { "index.html": "<html>1.5</html>", "_expo/entry.js": "console.log(1)" };

describe("the desktop update", () => {
  it("makes no request when no key is built in", async () => {
    const site = release("1.5.0", FILES);
    const u = updater(site, { publicKey: "" });
    expect(u.state().enabled).toBe(false);
    await u.check();
    expect(site.requests).toEqual([]);
    expect(await u.apply()).toBe(false);
  });

  it("downloads a signed later version, checks every file and waits for the player's tap", async () => {
    const site = release("1.5.0", FILES);
    const u = updater(site);
    const state = await u.check();
    expect(state).toMatchObject({ phase: "ready", version: "1.5.0", engine: 12, protocol: 1, checkedAt: 99, progress: 1 });
    expect(states.map((each) => each.phase)).toEqual(["checking", "downloading", "downloading", "downloading", "ready"]);
    expect(readFileSync(path.join(dir, "1.5.0", "_expo/entry.js"), "utf8")).toBe(FILES["_expo/entry.js"]);
    // Nothing is served and nothing restarts until the tap.
    expect(existsSync(path.join(dir, "active.json"))).toBe(false);
    expect(activeRoot(dir, "1.4.0", KEY)).toBeNull();
    expect(relaunched).toBe(0);
  });

  it("applies on the tap: the next start serves the downloaded export, and the app restarts", async () => {
    const u = updater(release("1.5.0", FILES));
    await u.check();
    expect(await u.apply()).toBe(true);
    expect(relaunched).toBe(1);
    expect(activeRoot(dir, "1.4.0", KEY)).toBe(path.join(dir, "1.5.0"));
  });

  it("ignores an applied update once the installed app is as new, and removes it", async () => {
    const u = updater(release("1.5.0", FILES));
    await u.check();
    await u.apply();
    expect(activeRoot(dir, "1.5.0", KEY)).toBeNull();
    expect(existsSync(path.join(dir, "1.5.0"))).toBe(false);
  });

  it("does not serve a folder that is not whole", async () => {
    const u = updater(release("1.5.0", FILES));
    await u.check();
    await u.apply();
    rmSync(path.join(dir, "1.5.0", "_expo/entry.js"));
    expect(activeRoot(dir, "1.4.0", KEY)).toBeNull();
  });

  it("checks the signature and every hash at start: a swapped pointer or a changed file of the same size is not served", async () => {
    const u = updater(release("1.5.0", FILES));
    await u.check();
    await u.apply();
    expect(activeRoot(dir, "1.4.0", KEY)).toBe(path.join(dir, "1.5.0"));
    // The pointer swapped for another manifest of the same files, with the old signature.
    const pointer = path.join(dir, "active.json");
    const text = readFileSync(pointer, "utf8");
    writeFileSync(pointer, text.replace("1.5.0", "9.9.9"));
    expect(activeRoot(dir, "1.4.0", KEY)).toBeNull();
  });

  it("does not serve a file whose bytes changed at the same size", async () => {
    const u = updater(release("1.5.0", FILES));
    await u.check();
    await u.apply();
    writeFileSync(path.join(dir, "1.5.0", "_expo/entry.js"), "console.log(2)");
    expect(activeRoot(dir, "1.4.0", KEY)).toBeNull();
  });

  it("does not serve a pointer with no signature, or one signed by another key", async () => {
    const u = updater(release("1.5.0", FILES));
    await u.check();
    await u.apply();
    const other = generateKeyPairSync("ed25519").publicKey.export({ format: "der", type: "spki" }).subarray(-32).toString("base64");
    expect(activeRoot(dir, "1.4.0", other)).toBeNull();
  });

  it("does not serve a pointer with no signature file", async () => {
    const u = updater(release("1.5.0", FILES));
    await u.check();
    await u.apply();
    rmSync(path.join(dir, "active.sig"));
    expect(activeRoot(dir, "1.4.0", KEY)).toBeNull();
  });

  it("refuses a manifest whose signature does not match, and writes nothing", async () => {
    const site = release("1.5.0", FILES, { tamper: true });
    const state = await updater(site).check();
    expect(state.phase).toBe("failed");
    expect(existsSync(path.join(dir, "9.9.9"))).toBe(false);
    expect(site.requests.filter((url) => url.includes("/files/"))).toEqual([]);
  });

  it("refuses a file whose bytes are not the manifest's hash, and removes the partial folder", async () => {
    const site = release("1.5.0", FILES);
    site.files.set(sha(FILES["index.html"]), "<html>changed</html>!");
    const state = await updater(site).check();
    expect(state.phase).toBe("failed");
    expect(existsSync(path.join(dir, "1.5.0"))).toBe(false);
  });

  it("says none for a version that is not later than the installed app or the update already kept", async () => {
    expect((await updater(release("1.4.0", FILES)).check()).phase).toBe("none");
    const u = updater(release("1.5.0", FILES));
    await u.check();
    await u.apply();
    expect((await updater(release("1.5.0", FILES), { running: "1.4.0" }).check()).phase).toBe("none");
  });

  it("says none for a 404 and failed for a server error or no answer", async () => {
    const missing = release("1.5.0", FILES);
    missing.status[UPDATE_MANIFEST_URL] = 404;
    expect((await updater(missing).check()).phase).toBe("none");
    const broken = release("1.5.0", FILES);
    broken.status[UPDATE_MANIFEST_URL] = 500;
    expect((await updater(broken).check()).phase).toBe("failed");
    const offline = createUpdater({ dir, running: "1.4.0", publicKey: KEY, fetch: async () => Promise.reject(new Error("offline")), relaunch: () => undefined });
    expect((await offline.check()).phase).toBe("failed");
  });

  it("reuses a file of the update already kept when its hash is the same, and downloads the rest", async () => {
    const first = updater(release("1.5.0", FILES));
    await first.check();
    await first.apply();
    const second = release("1.6.0", { ...FILES, "index.html": "<html>1.6</html>" });
    await updater(second, { running: "1.4.0" }).check();
    const downloads = second.requests.filter((url) => url.includes("/files/"));
    expect(downloads).toEqual([updateFileUrl(sha("<html>1.6</html>"))]);
    expect(readFileSync(path.join(dir, "1.6.0", "_expo/entry.js"), "utf8")).toBe(FILES["_expo/entry.js"]);
  });

  it("applies nothing before a download is ready", async () => {
    const u = updater(release("1.5.0", FILES));
    expect(await u.apply()).toBe(false);
    mkdirSync(path.join(dir, "x"), { recursive: true });
    writeFileSync(path.join(dir, "x", "a"), "a");
    expect(relaunched).toBe(0);
  });
});
