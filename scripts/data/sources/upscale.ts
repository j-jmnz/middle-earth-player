import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

import { type Log } from "../../log.ts";
import { UPSCALE_CACHE_DIR } from "../paths.ts";
import { combinedPin, fetchAtPin, fetchBytesRetrying, sha256, type SourceFile, type SourceRecord } from "./fetch.ts";

// The two tools of the Spanish pictures' upscale (docs/development.md, Fan-made pictures in a build), pinned by SHA-256 like a picture and kept in `.cache/upscale`, never committed:
// the Real-ESRGAN x4plus model as the Qualcomm AI Hub ONNX build (BSD-3; one zip holding the graph and its external weights) and Tesseract's best Spanish data (Apache-2.0) at a release tag,
// which the title check reads. `pnpm data sync upscale` records the pins; the upscale step asks `pinnedTool`, which reads the cache, then the asset mirror, then the URL, and checks the pin each time.

export const UPSCALE_SITE = "https://aihub.qualcomm.com and https://github.com/tesseract-ocr/tessdata_best";

export const MODEL_FILE: SourceFile = {
  path: "upscale/real_esrgan_x4plus-onnx-float.zip",
  url: "https://qaihub-public-assets.s3.us-west-2.amazonaws.com/qai-hub-models/models/real_esrgan_x4plus/releases/v0.69.0/real_esrgan_x4plus-onnx-float.zip",
  sha256: "c3fa2805b924272fc881de98cfbbeb343e9d1192fa93f2b1dfe8753b9ab65018",
  bytes: 62_176_233,
};

export const SPANISH_DATA_FILE: SourceFile = {
  path: "upscale/spa.traineddata",
  url: "https://raw.githubusercontent.com/tesseract-ocr/tessdata_best/4.1.0/spa.traineddata",
  sha256: "e2c1ffdad8b30f26c45d4017a9183d3a7f9aa69e59918be4f88b126fac99ab2c",
  bytes: 13_570_187,
};

export const UPSCALE_FILES: readonly SourceFile[] = [MODEL_FILE, SPANISH_DATA_FILE];

/** Where a pinned tool is cached: `.cache/upscale/<file name>`. */
export const toolCachePath = (file: SourceFile, dir: string = UPSCALE_CACHE_DIR): string => path.join(dir, path.basename(file.path));

export type ToolSources = { mirror?: (hash: string) => Promise<Uint8Array | null>; get?: (url: string) => Promise<Uint8Array>; dir?: string; waits?: readonly number[] };

/** The cached path of a pinned tool: the cache when it holds the pin, else the asset mirror, else the URL, each body checked against the pin and kept in the cache. */
export async function pinnedTool(file: SourceFile, log: Pick<Log, "info" | "warn" | "debug">, sources: ToolSources = {}): Promise<string> {
  const cached = toolCachePath(file, sources.dir);
  if (existsSync(cached) && sha256(new Uint8Array(readFileSync(cached))) === file.sha256) return cached;
  let body = (await sources.mirror?.(file.sha256)) ?? null;
  if (body && sha256(body) !== file.sha256) body = null;
  if (!body) {
    log.info(`fetching ${file.url}`);
    const fetched = await fetchAtPin(file.url, file.sha256, sources.get ?? ((url) => fetchBytesRetrying(url, 600_000, log as Log)), log as Log, sources.waits);
    if (fetched.hash !== file.sha256) throw new Error(`${file.url} has sha256 ${fetched.hash}, pinned ${file.sha256}; pnpm data sync upscale moves the pin after a check of the change`);
    body = fetched.body;
  }
  mkdirSync(path.dirname(cached), { recursive: true });
  writeFileSync(cached, body);
  return cached;
}

/** `pnpm data sync upscale`: fetches each tool into the cache at its pin and records the pins. */
export async function syncUpscale(log: Log): Promise<SourceRecord> {
  for (const file of UPSCALE_FILES) await pinnedTool(file, log);
  return { id: "upscale", site: UPSCALE_SITE, pin: { kind: "sha256", value: combinedPin(UPSCALE_FILES) }, fetchedAt: new Date().toISOString(), files: [...UPSCALE_FILES] };
}
