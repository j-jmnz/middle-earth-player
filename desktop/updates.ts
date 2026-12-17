// The desktop app's update (docs/architecture.md, Updates for installed apps; docs/plans/online-multiplayer.md, 5): the shell asks the project's update server for the manifest of the newest
// desktop export, checks its Ed25519 signature against the key built into the shell, downloads each file it does not hold by its SHA-256, checks every file again, and keeps the export in a
// folder of the profile. The player's tap (`apply`) points the next start at that folder and restarts the shell; the installer's export stays as the fallback, and any folder that does not
// check out is ignored. Node-only and given its fetch, clock and files, so desktop/updates.test.ts runs every rule. It sends no identifier: a GET of two fixed paths and one path per file.
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";

import { laterVersion, parseManifest, safePath, verifySignature, type DesktopManifest } from "../updates/desktop-manifest.ts";
import { updateFileUrl, UPDATE_MANIFEST_URL, UPDATE_SIGNATURE_URL } from "./policy.ts";

export type UpdatePhase = "idle" | "checking" | "downloading" | "ready" | "none" | "failed";

/** What the page reads (src/ui/update/desktop-updates.ts holds the same shape). `progress` is the share of the bytes in, 0 to 1. */
export type UpdateState = {
  enabled: boolean;
  phase: UpdatePhase;
  version: string | null;
  engine: number | null;
  protocol: number | null;
  checkedAt: number | null;
  progress: number | null;
};

export type FetchBytes = (url: string, signal: AbortSignal) => Promise<{ status: number; bytes: () => Promise<Uint8Array> }>;

export type UpdaterOptions = {
  /** The update folder in the profile: `active.json`, and one folder for each downloaded version. */
  dir: string;
  /** The version of the installed app: an update must be later than it. */
  running: string;
  /** The raw Ed25519 public key (base64). Empty means no update is configured, and the updater does nothing. */
  publicKey: string;
  fetch: FetchBytes;
  now?: () => number;
  /** Called with each new state. */
  onChange?: (state: UpdateState) => void;
  /** Restarts the shell on the new folder. */
  relaunch: () => void;
};

const ACTIVE = "active.json";
const ACTIVE_SIGNATURE = "active.sig";
export const REQUEST_TIMEOUT_MS = 30_000;
const sha256 = (bytes: Uint8Array): string => createHash("sha256").update(bytes).digest("hex");

type Active = { version: string; engine: number; protocol: number; files: DesktopManifest["files"] };

function readActive(dir: string): Active | null {
  try {
    const manifest = parseManifest(readFileSync(path.join(dir, ACTIVE), "utf8"));
    return manifest;
  } catch {
    return null;
  }
}

// The pointer as the start reads it: `active.json` only when its bytes carry the update server's signature (`active.sig`, written beside it by `apply`), so a pointer swapped in the profile is never served.
function readSigned(dir: string, publicKey: string): Active | null {
  try {
    const bytes = readFileSync(path.join(dir, ACTIVE));
    const signature = readFileSync(path.join(dir, ACTIVE_SIGNATURE), "utf8");
    return verifySignature(bytes, signature, publicKey) ? parseManifest(bytes.toString("utf8")) : null;
  } catch {
    return null;
  }
}

// A version folder is whole when every file of the manifest is there with its size and its SHA-256. A folder that is not (a download cut off, a file removed or changed) is never served.
function complete(dir: string, manifest: DesktopManifest): boolean {
  return Object.entries(manifest.files).every(([file, entry]) => {
    if (!safePath(file)) return false;
    const full = path.join(dir, manifest.version, file);
    try {
      return statSync(full).isFile() && statSync(full).size === entry.size && sha256(readFileSync(full)) === entry.sha256;
    } catch {
      return false;
    }
  });
}

/**
 * The export folder this start serves: the version the player applied, when its pointer carries the update server's signature (`publicKey`), it is later than the installed app and every file is there
 * with its size and SHA-256, else null (the installer's export). Folders of other versions are removed. Runs once at start, before the window loads.
 */
export function activeRoot(dir: string, running: string, publicKey: string): string | null {
  const active = readSigned(dir, publicKey);
  if (!active || !laterVersion(active.version, running) || !complete(dir, active)) {
    prune(dir, null);
    return null;
  }
  prune(dir, active.version);
  return path.join(dir, active.version);
}

function prune(dir: string, keep: string | null): void {
  if (!existsSync(dir)) return;
  for (const name of readdirSync(dir)) {
    if (name === ACTIVE || name === ACTIVE_SIGNATURE || name === keep) continue;
    rmSync(path.join(dir, name), { recursive: true, force: true });
  }
}

export type Updater = { state: () => UpdateState; check: () => Promise<UpdateState>; apply: () => Promise<boolean> };

export function createUpdater(options: UpdaterOptions): Updater {
  const now = options.now ?? Date.now;
  const enabled = options.publicKey !== "";
  let state: UpdateState = { enabled, phase: "idle", version: null, engine: null, protocol: null, checkedAt: null, progress: null };
  // The staged update, once downloaded whole: its manifest and the text that was signed (written to `active.json` by `apply`).
  let staged: { manifest: DesktopManifest; text: string; signature: string } | null = null;
  let running: Promise<UpdateState> | null = null;

  const set = (change: Partial<UpdateState>): void => {
    state = { ...state, ...change };
    options.onChange?.(state);
  };

  async function get(url: string): Promise<{ status: number; bytes: Uint8Array } | null> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const response = await options.fetch(url, controller.signal);
      return { status: response.status, bytes: response.status === 200 ? await response.bytes() : new Uint8Array() };
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  // The file a manifest names: reused from the folder of the version now active when its hash is the same, else downloaded and checked. False when anything is wrong.
  async function fetchFile(manifest: DesktopManifest, file: string, previous: Active | null, onBytes: (n: number) => void): Promise<boolean> {
    const entry = manifest.files[file];
    if (entry === undefined || !safePath(file)) return false;
    const target = path.join(options.dir, manifest.version, file);
    mkdirSync(path.dirname(target), { recursive: true });
    const before = previous?.files[file];
    if (previous && before && before.sha256 === entry.sha256) {
      const from = path.join(options.dir, previous.version, file);
      if (existsSync(from) && sha256(readFileSync(from)) === entry.sha256) {
        copyFileSync(from, target);
        onBytes(entry.size);
        return true;
      }
    }
    const answer = await get(updateFileUrl(entry.sha256));
    if (!answer || answer.status !== 200 || answer.bytes.length !== entry.size || sha256(answer.bytes) !== entry.sha256) return false;
    const partial = `${target}.part`;
    writeFileSync(partial, answer.bytes);
    renameSync(partial, target);
    onBytes(entry.size);
    return true;
  }

  async function run(): Promise<UpdateState> {
    set({ phase: "checking", progress: null });
    const [manifestAnswer, signatureAnswer] = await Promise.all([get(UPDATE_MANIFEST_URL), get(UPDATE_SIGNATURE_URL)]);
    if (!manifestAnswer || !signatureAnswer) {
      set({ phase: "failed" });
      return state;
    }
    if (manifestAnswer.status === 404) {
      set({ phase: "none", checkedAt: now() });
      return state;
    }
    if (manifestAnswer.status !== 200 || signatureAnswer.status !== 200) {
      set({ phase: "failed" });
      return state;
    }
    const signature = Buffer.from(signatureAnswer.bytes).toString("utf8");
    const text = Buffer.from(manifestAnswer.bytes).toString("utf8");
    // The signature is checked on the exact bytes before anything in them is read as a manifest.
    const manifest = verifySignature(manifestAnswer.bytes, signature, options.publicKey) ? parseManifest(text) : null;
    if (!manifest) {
      set({ phase: "failed" });
      return state;
    }
    const held = readActive(options.dir);
    // Nothing later than the installed app, or than the update already kept: the answer is none.
    if (!laterVersion(manifest.version, options.running) || (held && !laterVersion(manifest.version, held.version))) {
      set({ phase: "none", checkedAt: now(), version: null, engine: null, protocol: null });
      return state;
    }
    set({ phase: "downloading", version: manifest.version, engine: manifest.engine, protocol: manifest.protocol, checkedAt: now(), progress: 0 });
    const total = Object.values(manifest.files).reduce((sum, file) => sum + file.size, 0);
    let done = 0;
    rmSync(path.join(options.dir, manifest.version), { recursive: true, force: true });
    try {
      for (const file of Object.keys(manifest.files)) {
        const ok = await fetchFile(manifest, file, held, (n) => {
          done += n;
          set({ progress: total === 0 ? 1 : done / total });
        });
        if (!ok) throw new Error(`The update's file ${file} did not check out`);
      }
    } catch {
      rmSync(path.join(options.dir, manifest.version), { recursive: true, force: true });
      set({ phase: "failed", progress: null });
      return state;
    }
    staged = { manifest, text, signature };
    set({ phase: "ready", progress: 1 });
    return state;
  }

  return {
    state: () => state,
    check: () => {
      if (!enabled) return Promise.resolve(state);
      running ??= run().finally(() => {
        running = null;
      });
      return running;
    },
    apply: async () => {
      if (!enabled || state.phase !== "ready" || staged === null) return false;
      // The folder points to this version from the next start; the pointer is the signed text with its signature beside it, and the start checks both and every file's hash (`activeRoot`).
      const sig = path.join(options.dir, ACTIVE_SIGNATURE);
      writeFileSync(`${sig}.part`, staged.signature);
      renameSync(`${sig}.part`, sig);
      const pointer = path.join(options.dir, ACTIVE);
      writeFileSync(`${pointer}.part`, staged.text);
      renameSync(`${pointer}.part`, pointer);
      options.relaunch();
      return true;
    },
  };
}
