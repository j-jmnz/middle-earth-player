// A stand-in for the Cache API and the network, for the worker's tests (Node has neither). Not part of the worker.
import { createHash } from "node:crypto";

import type { SwConfig } from "./config.ts";
import type { CacheLike, CachesLike, WorkerDeps } from "./store.ts";

export const ORIGIN = "https://app.example";

export class FakeCache implements CacheLike {
  readonly entries = new Map<string, Response>();
  async match(request: string): Promise<Response | undefined> {
    return this.entries.get(request)?.clone();
  }
  async put(request: string, response: Response): Promise<void> {
    this.entries.set(request, response.clone());
  }
  async delete(request: string): Promise<boolean> {
    return this.entries.delete(request);
  }
  async keys(): Promise<{ url: string }[]> {
    return [...this.entries.keys()].map((url) => ({ url }));
  }
}

export class FakeCaches implements CachesLike {
  readonly stores = new Map<string, FakeCache>();
  async open(name: string): Promise<FakeCache> {
    let store = this.stores.get(name);
    if (!store) {
      store = new FakeCache();
      this.stores.set(name, store);
    }
    return store;
  }
  async keys(): Promise<string[]> {
    return [...this.stores.keys()];
  }
  async delete(name: string): Promise<boolean> {
    return this.stores.delete(name);
  }
}

export type Network = { requests: { url: string; range: string | null; cache: string | undefined }[]; files: Map<string, string>; offline: boolean };

/** A network that serves `files` by path (a `Range` header gets a 206 of the part) and records what was asked. */
export function network(files: Record<string, string> = {}): Network & { fetch: WorkerDeps["fetch"] } {
  const state: Network = { requests: [], files: new Map(Object.entries(files)), offline: false };
  const fetcher: WorkerDeps["fetch"] = async (request, init) => {
    const asked = typeof request === "string" ? new Request(request) : request;
    const range = asked.headers.get("range");
    state.requests.push({ url: asked.url, range, cache: init?.cache });
    if (state.offline) throw new TypeError("Failed to fetch");
    const body = state.files.get(new URL(asked.url).pathname);
    if (body === undefined) return new Response("missing", { status: 404 });
    const type = { "content-type": "text/plain" };
    const part = /bytes=(\d+)-(\d*)/.exec(range ?? "");
    if (part) {
      const start = Number(part[1]);
      const end = part[2] ? Number(part[2]) : body.length - 1;
      return new Response(body.slice(start, end + 1), { status: 206, headers: { ...type, "content-range": `bytes ${start}-${end}/${body.length}` } });
    }
    return new Response(body, { headers: { ...type, "content-length": String(body.length) } });
  };
  return Object.assign(state, { fetch: fetcher });
}

export const SITE_HEADERS: SwConfig["headers"] = [
  ["cross-origin-opener-policy", "same-origin"],
  ["cross-origin-embedder-policy", "require-corp"],
  ["cross-origin-resource-policy", "same-origin"],
  ["content-security-policy", "default-src 'none'"],
];

/** The first 16 hex digits of a text's SHA-256: the hash the build gives a shell file. */
export function hashText(text: string): string {
  return createHash("sha256").update(text).digest("hex").slice(0, 16);
}

/** The bodies the network serves for the config's shell files, by path. */
export const SHELL_BODIES: Record<string, string> = {
  "/index.html": "home",
  "/settings/index.html": "settings",
  "/table/%5BsaveId%5D.html": "table",
  "/%2Bnot-found.html": "lost",
  "/_expo/static/js/web/entry-1.js": "entry",
};

export function config(overrides: Partial<SwConfig> = {}): SwConfig {
  return {
    version: "v1",
    shellCache: "mep-shell-v1",
    shellPrefix: "mep-shell-",
    filesCache: "mep-files",
    skipMessage: "skip-waiting",
    shell: [
      { path: "index.html", hash: hashText("home"), size: 5 },
      { path: "settings/index.html", hash: hashText("settings"), size: 5 },
      { path: "table/[saveId].html", hash: hashText("table"), size: 5 },
      { path: "+not-found.html", hash: hashText("lost"), size: 5 },
      { path: "_expo/static/js/web/entry-1.js", hash: hashText("entry"), size: 5 },
    ],
    files: "assets/assets/scans/00001.aaa.jpg\nassets/assets/music/menu.bbb.m4a",
    pages: ["table/[saveId].html"],
    headers: SITE_HEADERS,
    ...overrides,
  };
}
