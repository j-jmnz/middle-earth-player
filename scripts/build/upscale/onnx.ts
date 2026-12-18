import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

import { UPSCALE_CACHE_DIR } from "../../data/paths.ts";
import { MODEL_FILE, pinnedTool, type ToolSources } from "../../data/sources/upscale.ts";
import type { Log } from "../../log.ts";
import { TILE, type TileSession } from "./tiling.ts";
import { readZip } from "./zip.ts";

// The model's session. onnxruntime-node is a build-time dependency only (never in the app bundle) and is imported when a run starts, so nothing else loads its native library. The pinned zip is unpacked once to
// `.cache/upscale/model/`, where the graph finds its external weights next to it.

/** The unpacked graph's path: the zip's two files beside each other, written once. */
export async function modelPath(log: Pick<Log, "info" | "warn" | "debug">, sources: ToolSources = {}): Promise<string> {
  const dir = path.join(sources.dir ?? UPSCALE_CACHE_DIR, "model");
  const graph = path.join(dir, "real_esrgan_x4plus.onnx");
  if (existsSync(graph) && existsSync(path.join(dir, "real_esrgan_x4plus.data"))) return graph;
  const files = readZip(new Uint8Array(readFileSync(await pinnedTool(MODEL_FILE, log, sources))));
  mkdirSync(dir, { recursive: true });
  for (const [name, body] of files) if (/real_esrgan_x4plus\.(onnx|data)$/.test(name)) writeFileSync(path.join(dir, path.basename(name)), body);
  if (!existsSync(graph)) throw new Error("the model zip holds no real_esrgan_x4plus.onnx");
  return graph;
}

/** A tile session over the graph: input `image` [1,3,128,128], output `upscaled_image`. */
export async function openSession(graph: string, threads = 0): Promise<TileSession> {
  const ort = await import("onnxruntime-node");
  const session = await ort.InferenceSession.create(graph, threads > 0 ? { intraOpNumThreads: threads } : {});
  return {
    async run(input) {
      const answer = await session.run({ image: new ort.Tensor("float32", input, [1, 3, TILE, TILE]) });
      const tensor = answer["upscaled_image"];
      if (!tensor) throw new Error("the model answered no upscaled_image");
      return tensor.data as Float32Array;
    },
  };
}
