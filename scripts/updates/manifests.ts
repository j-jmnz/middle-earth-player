// The files the release publishes for installed apps (docs/releasing.md, Updates for installed apps): pure builders over bytes, so a test checks them without a build. The phone's manifest follows
// the Expo Updates protocol v1; the desktop's is updates/desktop-manifest.ts. The signatures are made with keys the workflow holds (UPDATES_CODE_SIGNING_KEY, UPDATES_DESKTOP_KEY): the keys are an argument here,
// never read from a file or the environment, and never written.
import { createHash, createPrivateKey, randomUUID, sign } from "node:crypto";

import { MAX_BYTES, MAX_FILES, safePath, type DesktopManifest } from "../../updates/desktop-manifest.ts";

export type Bytes = Uint8Array;
export type Named = { path: string; bytes: Bytes };

export const sha256Hex = (bytes: Bytes): string => createHash("sha256").update(bytes).digest("hex");
const base64url = (bytes: Bytes): string => Buffer.from(bytes).toString("base64url");

/** The desktop manifest of an export's files and the files to upload by hash. Throws on a file the shell would refuse. */
export function desktopRelease(files: readonly Named[], version: string, engine: number, protocol: number): { manifest: string; uploads: Map<string, Bytes> } {
  if (files.length === 0 || files.length > MAX_FILES) throw new Error(`The export has ${files.length} files; the limit is ${MAX_FILES}`);
  const listed: Record<string, { sha256: string; size: number }> = {};
  const uploads = new Map<string, Bytes>();
  let total = 0;
  for (const file of [...files].sort((a, b) => (a.path < b.path ? -1 : 1))) {
    if (!safePath(file.path)) throw new Error(`Unsafe path in the export: ${file.path}`);
    const hash = sha256Hex(file.bytes);
    listed[file.path] = { sha256: hash, size: file.bytes.length };
    uploads.set(hash, file.bytes);
    total += file.bytes.length;
  }
  if (!files.some((file) => file.path === "index.html")) throw new Error("The export has no index.html");
  if (total > MAX_BYTES) throw new Error(`The export is ${total} bytes; the limit is ${MAX_BYTES}`);
  const manifest: DesktopManifest = { version, engine, protocol, files: listed };
  return { manifest: JSON.stringify(manifest), uploads };
}

/** An Ed25519 signature over the bytes, base64, from a PEM private key. */
export const signDesktop = (bytes: Bytes, privatePem: string): string => sign(null, bytes, createPrivateKey(privatePem)).toString("base64");

/** An RSA-SHA256 signature over the bytes, base64: the code signing of the Expo Updates protocol. */
export const signPhone = (bytes: Bytes, privatePem: string): string => sign("sha256", bytes, createPrivateKey(privatePem)).toString("base64");

export type PhoneAsset = { bytes: Bytes; ext: string | null; contentType: string };

const phoneAsset = (asset: PhoneAsset, base: string) => ({
  hash: base64url(createHash("sha256").update(asset.bytes).digest()),
  key: createHash("md5").update(asset.bytes).digest("hex"),
  fileExtension: asset.ext,
  contentType: asset.contentType,
  url: `${base}/assets/${sha256Hex(asset.bytes)}`,
});

/** One platform's manifest and the assets to upload by hash. The engine and protocol go in `extra.versions`, where the app reads what an update needs before it downloads (src/screens/update/ota-run.ts). */
export function phoneRelease(args: { runtime: string; base: string; launch: PhoneAsset; assets: readonly PhoneAsset[]; engine: number; protocol: number; id?: string; createdAt?: string }): { manifest: string; uploads: Map<string, Bytes> } {
  const uploads = new Map<string, Bytes>();
  for (const asset of [args.launch, ...args.assets]) uploads.set(sha256Hex(asset.bytes), asset.bytes);
  const manifest = {
    id: args.id ?? randomUUID(),
    createdAt: args.createdAt ?? new Date().toISOString(),
    runtimeVersion: args.runtime,
    launchAsset: phoneAsset(args.launch, args.base),
    assets: args.assets.map((asset) => phoneAsset(asset, args.base)),
    metadata: {},
    extra: { versions: { engine: args.engine, protocol: args.protocol } },
  };
  return { manifest: JSON.stringify(manifest), uploads };
}

/** The directive that says no update is available. */
export const NO_UPDATE = JSON.stringify({ type: "noUpdateAvailable" });
