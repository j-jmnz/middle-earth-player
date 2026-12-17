// `pnpm updates build --version <v> --desktop <web export dir> [--phone <expo export dir> --runtime-ios <v> --runtime-android <v>] --out <dir>`: writes what the update server holds, laid out as its bucket
// (updates/answer.ts keys), signed with the release keys (docs/releasing.md, Updates for installed apps). The workflow then copies `--out` to the bucket, files before manifests. Keys come from the environment
// and never from the repository: UPDATES_DESKTOP_KEY (an Ed25519 PEM) signs the desktop manifest, UPDATES_CODE_SIGNING_KEY (an RSA PEM) signs each phone manifest. A part whose key is unset is skipped with a warning.
// `--base` is the server's address that phone assets are fetched from (default https://updates.ringsplayer.app).
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

import { flagValue, requiredFlag } from "../args.ts";
import { runScript, type Log } from "../log.ts";
import { ENGINE_VERSION } from "../../src/rules/engine/version.ts";
import { PROTOCOL_VERSION } from "../../src/campaign/online/protocol/limits.ts";
import { DIRECTIVE_KEY, DIRECTIVE_SIGNATURE_KEY, manifestKey, signatureKey } from "../../updates/answer.ts";
import { filesIn } from "../webapp/export-files.ts";
import { desktopRelease, NO_UPDATE, phoneRelease, signDesktop, signPhone, type Bytes, type PhoneAsset } from "./manifests.ts";

const TYPES: Record<string, string> = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", ttf: "font/ttf", otf: "font/otf", json: "application/json", mp3: "audio/mpeg", m4a: "audio/mp4", wav: "audio/wav", svg: "image/svg+xml", pdf: "application/pdf", db: "application/octet-stream" };

function put(out: string, key: string, bytes: Bytes | string): void {
  const file = path.join(out, key);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, bytes);
}

function putAll(out: string, prefix: string, uploads: Map<string, Bytes>): void {
  for (const [hash, bytes] of uploads) put(out, `${prefix}${hash}`, bytes);
}

type Metadata = { fileMetadata: Record<string, { bundle: string; assets: { path: string; ext: string }[] }> };

/** The phone's launch bundle and assets of one platform, from `expo export`'s metadata.json. */
function phoneParts(dir: string, platform: "ios" | "android"): { launch: PhoneAsset; assets: PhoneAsset[] } {
  const metadata = JSON.parse(readFileSync(path.join(dir, "metadata.json"), "utf8")) as Metadata;
  const entry = metadata.fileMetadata[platform];
  if (entry === undefined) throw new Error(`The export has no ${platform} bundle`);
  const read = (file: string) => new Uint8Array(readFileSync(path.join(dir, file)));
  return {
    launch: { bytes: read(entry.bundle), ext: null, contentType: "application/javascript" },
    assets: entry.assets.map((asset) => ({ bytes: read(asset.path), ext: `.${asset.ext}`, contentType: TYPES[asset.ext] ?? "application/octet-stream" })),
  };
}

function main(log: Log): void {
  const args = process.argv.slice(2);
  const version = requiredFlag(args, "--version");
  const out = path.resolve(requiredFlag(args, "--out"));
  const base = (flagValue(args, "--base") ?? "https://updates.ringsplayer.app").replace(/\/+$/, "");
  const desktopDir = flagValue(args, "--desktop");
  const phoneDir = flagValue(args, "--phone");

  const desktopKey = process.env.UPDATES_DESKTOP_KEY ?? "";
  if (desktopDir !== undefined && desktopKey !== "") {
    const root = path.resolve(desktopDir);
    const files = filesIn(root).map((file) => ({ path: file.path, bytes: new Uint8Array(readFileSync(path.join(root, file.path))) }));
    const release = desktopRelease(files, version, ENGINE_VERSION, PROTOCOL_VERSION);
    putAll(out, "desktop/files/", release.uploads);
    put(out, "desktop/latest.json", release.manifest);
    put(out, "desktop/latest.sig", signDesktop(new TextEncoder().encode(release.manifest), desktopKey));
    log.notice(`desktop update ${version}: ${files.length} files`);
  } else if (desktopDir !== undefined) log.warn("UPDATES_DESKTOP_KEY is not set: no desktop update written");

  const phoneKey = process.env.UPDATES_CODE_SIGNING_KEY ?? "";
  if (phoneDir !== undefined && phoneKey !== "") {
    for (const platform of ["ios", "android"] as const) {
      const runtime = requiredFlag(args, `--runtime-${platform}`);
      const parts = phoneParts(path.resolve(phoneDir), platform);
      const release = phoneRelease({ runtime, base, ...parts, engine: ENGINE_VERSION, protocol: PROTOCOL_VERSION });
      putAll(out, "phone/assets/", release.uploads);
      put(out, manifestKey(runtime, platform), release.manifest);
      put(out, signatureKey(runtime, platform), signPhone(new TextEncoder().encode(release.manifest), phoneKey));
      log.notice(`phone update ${platform} for runtime ${runtime}: ${parts.assets.length + 1} files`);
    }
    put(out, DIRECTIVE_KEY, NO_UPDATE);
    put(out, DIRECTIVE_SIGNATURE_KEY, signPhone(new TextEncoder().encode(NO_UPDATE), phoneKey));
  } else if (phoneDir !== undefined) log.warn("UPDATES_CODE_SIGNING_KEY is not set: no phone update written");
}

await runScript("updates:build", main);
