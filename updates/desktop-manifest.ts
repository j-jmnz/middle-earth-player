// The desktop update's manifest and its signature (docs/architecture.md, Updates for installed apps): what the release workflow publishes (scripts/updates/build.ts) and what the desktop shell
// checks (desktop/updates.ts). Pure Node, no Electron and no src/: the update server's folder holds the format, and both sides import it. The manifest lists every file of the web export
// by its SHA-256; its signature is an Ed25519 signature over the manifest's exact bytes, made with a release key the workflow holds. The shell holds the public key and refuses anything else.
import { createPublicKey, verify } from "node:crypto";

/** The most files and the most bytes one update may name: a bound on what a (signed) manifest can ask the shell to download. */
export const MAX_FILES = 5000;
export const MAX_BYTES = 600 * 1024 * 1024;
export const MAX_PATH = 300;

export type ManifestFile = { sha256: string; size: number };

export type DesktopManifest = {
  version: string;
  engine: number;
  protocol: number;
  /** Path under the export's root, without a leading slash, to the file's hash and size. */
  files: Readonly<Record<string, ManifestFile>>;
};

const SHA256 = /^[0-9a-f]{64}$/;
const SEMVER = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;

/** Whether a path is one the shell may write under its update folder: relative, no climbing, no backslash, no control character, not empty. */
export function safePath(path: string): boolean {
  if (path.length === 0 || path.length > MAX_PATH || path.startsWith("/") || path.includes("\\") || path.includes("\0")) return false;
  for (let i = 0; i < path.length; i += 1) if (path.charCodeAt(i) < 32) return false;
  return path.split("/").every((part) => part !== "" && part !== "." && part !== "..");
}

/** The manifest read from its text, or null when it is not JSON, names too much, or holds an unsafe path, a bad hash or a bad version. */
export function parseManifest(text: string): DesktopManifest | null {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return null;
  }
  if (value == null || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const { version, engine, protocol, files } = record;
  if (typeof version !== "string" || !SEMVER.test(version)) return null;
  if (!Number.isInteger(engine) || !Number.isInteger(protocol) || (engine as number) < 0 || (protocol as number) < 0) return null;
  if (files == null || typeof files !== "object" || Array.isArray(files)) return null;
  const entries = Object.entries(files as Record<string, unknown>);
  if (entries.length === 0 || entries.length > MAX_FILES) return null;
  let total = 0;
  const out: Record<string, ManifestFile> = {};
  for (const [path, file] of entries) {
    if (!safePath(path) || file == null || typeof file !== "object") return null;
    const { sha256, size } = file as Record<string, unknown>;
    if (typeof sha256 !== "string" || !SHA256.test(sha256) || typeof size !== "number" || !Number.isInteger(size) || size < 0) return null;
    total += size;
    if (total > MAX_BYTES) return null;
    out[path] = { sha256, size };
  }
  if (!("index.html" in out)) return null;
  return { version, engine: engine as number, protocol: protocol as number, files: out };
}

// The DER prefix of an Ed25519 public key in SubjectPublicKeyInfo form; the key itself is the 32 bytes after it.
const SPKI_PREFIX = Buffer.from("302a300506032b6570032100", "hex");

/** Whether `signature` (base64) is the Ed25519 signature of `bytes` by the raw public key `publicKey` (base64, 32 bytes). Never throws: a malformed key or signature is false. */
export function verifySignature(bytes: Uint8Array, signature: string, publicKey: string): boolean {
  try {
    const raw = Buffer.from(publicKey, "base64");
    if (raw.length !== 32) return false;
    const key = createPublicKey({ key: Buffer.concat([SPKI_PREFIX, raw]), format: "der", type: "spki" });
    return verify(null, bytes, key, Buffer.from(signature.trim(), "base64"));
  } catch {
    return false;
  }
}

/** Whether version `a` is later than `b`; a text that is not plain semver is never later. */
export function laterVersion(a: string, b: string): boolean {
  const x = SEMVER.exec(a);
  const y = SEMVER.exec(b);
  if (!x || !y) return false;
  for (let i = 1; i <= 3; i += 1) if (Number(x[i]) !== Number(y[i])) return Number(x[i]) > Number(y[i]);
  return false;
}
