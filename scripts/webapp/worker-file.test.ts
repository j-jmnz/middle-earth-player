import { describe, expect, it } from "vitest";

import { contentHash } from "../../webapp/sw/lifecycle.ts";
import { TRACE_CHANNEL } from "./diagnostic-worker-channel.ts";
import { diagnosticWorker } from "./diagnostic-worker.ts";
import { bundleWorker, configOf, hashOf, planFiles, versionOf, workerSource } from "./worker-file.ts";

const FILES = [
  { path: "index.html", size: 10 },
  { path: "_headers", size: 5 },
  { path: ".assetsignore", size: 5 },
  { path: "sw.js", size: 5 },
  { path: "canvaskit.wasm", size: 8_000_000 },
  { path: "assets/assets/scans/00001.aaa.jpg", size: 100 },
  { path: "assets/assets/booklets/dream-chaser.x.pdf", size: 31_000_000 },
  { path: "assets/assets/music/menu.b.m4a", size: 900 },
];

describe("what the worker holds", () => {
  it("splits the export into the shell and the large files and leaves out the worker, Cloudflare's files and what the site does not serve", () => {
    const plan = planFiles(FILES, (file) => `hash:${file}`);
    expect(plan.shell).toEqual([
      { path: "canvaskit.wasm", hash: "hash:canvaskit.wasm", size: 8_000_000 },
      { path: "index.html", hash: "hash:index.html", size: 10 },
    ]);
    // The booklet over the asset limit is a large file like the others: the site serves it from R2, so the worker keeps it too.
    expect(plan.files).toEqual(["assets/assets/booklets/dream-chaser.x.pdf", "assets/assets/music/menu.b.m4a", "assets/assets/scans/00001.aaa.jpg"]);
  });

  it("hashes a shell file and no large file", () => {
    const hashed: string[] = [];
    planFiles(FILES, (file) => {
      hashed.push(file);
      return "h";
    });
    expect(hashed.sort()).toEqual(["canvaskit.wasm", "index.html"]);
  });

  it("hashes a file's content to 16 hex digits", () => {
    expect(hashOf(new TextEncoder().encode("a"))).toBe("ca978112ca1bbdca");
  });

  it("is the hash the worker checks each fetched shell file against", async () => {
    for (const text of ["a", "", "<html>\u00e9</html>"]) expect(await contentHash(new Blob([text]))).toBe(hashOf(new TextEncoder().encode(text)));
  });
});

describe("the worker's version", () => {
  const shell = [{ path: "index.html", hash: "a", size: 1 }];
  it("changes with the code, a shell file's hash, the large files, the pages", () => {
    const base = versionOf("code", shell, ["f"], ["p"]);
    expect(versionOf("code", shell, ["f"], ["p"])).toBe(base);
    expect(versionOf("code2", shell, ["f"], ["p"])).not.toBe(base);
    expect(versionOf("code", [{ path: "index.html", hash: "b", size: 1 }], ["f"], ["p"])).not.toBe(base);
    expect(versionOf("code", shell, ["f", "g"], ["p"])).not.toBe(base);
    expect(versionOf("code", shell, ["f"], ["q"])).not.toBe(base);
  });

  it("names the shell cache and carries the site's headers into the config", () => {
    const config = configOf("code", { shell, files: ["f1", "f2"] }, ["table/[saveId].html"]);
    expect(config.shellCache).toBe(`mep-shell-${config.version}`);
    expect(config.files).toBe("f1\nf2");
    expect(config.headers.map(([name]) => name)).toContain("cross-origin-embedder-policy");
    expect(workerSource("run();", config).startsWith("const SW_CONFIG={")).toBe(true);
  });

  it("is made of a bundle that holds the worker and needs no import", async () => {
    const code = await bundleWorker();
    expect(code).toContain("skipWaiting");
    expect(code).not.toMatch(/\bimport\s*[{(]/);
  });
});

describe("the smoke's diagnostic worker", () => {
  it("is the real worker's code with a trace, and the real worker holds no trace of it", async () => {
    const real = await bundleWorker();
    expect(real).not.toContain(TRACE_CHANNEL);
    expect(real).not.toContain("BroadcastChannel");
    const config = configOf(real, { shell: [], files: [] }, []);
    const diagnostic = await diagnosticWorker(config);
    expect(diagnostic.startsWith("const SW_CONFIG=")).toBe(true);
    expect(diagnostic).toContain(TRACE_CHANNEL);
    expect(diagnostic).toContain(config.skipMessage);
  });
});
