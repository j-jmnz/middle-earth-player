// The web app's Italian backend (web-backend.ts): a picture is fetched in CORS mode from the owner's bucket, checked against its size and SHA-256, and kept under /pictures-it/<sha256> in the file cache; a refusal keeps
// nothing, only that folder of the shared cache is read or deleted, and Remove deletes the one picture.
import { createHash } from "node:crypto";

import { describe, expect, it } from "vitest";

import { ITALIAN_BUCKET, type ItalianFile } from "./files";
import { hashOf, webBackend, type CacheLike, type WebDeps } from "./web-backend";

const ORIGIN = "https://app.example";
const sha = (text: string): string => createHash("sha256").update(text).digest("hex");
const row = (key: string, text: string, size = text.length): ItalianFile => ({ key, path: `01/${key}.jpg`, sha256: sha(text), size, width: 546, height: 781 });
const A = row("01001", "alpha");
const B = row("01002", "bravo");

class Cache implements CacheLike {
  readonly entries = new Map<string, Response>();
  quota = false;
  async keys() {
    return [...this.entries.keys()].map((url) => ({ url }));
  }
  async put(url: string, response: Response) {
    if (this.quota) throw new DOMException("full", "QuotaExceededError");
    this.entries.set(url, response);
  }
  async delete(url: string) {
    return this.entries.delete(url);
  }
}

function setup(answers: Record<string, () => Response | Error>, cache: Cache | null = new Cache()) {
  const asked: { url: string; init: RequestInit }[] = [];
  const deps: WebDeps = {
    cache: async () => cache,
    fetch: async (url, init) => {
      asked.push({ url, init });
      const answer = answers[url]?.() ?? new Response("no", { status: 403 });
      if (answer instanceof Error) throw answer;
      return answer;
    },
    digest: async (data) => createHash("sha256").update(Buffer.from(data)).digest("hex"),
    origin: ORIGIN,
    free: async () => null,
  };
  return { backend: webBackend([A, B], deps), cache, asked };
}

const url = (file: ItalianFile) => `${ITALIAN_BUCKET}/${file.path}`;

describe("the web app's Italian backend", () => {
  it("fetches the listed address in CORS mode with no cookie, checks it and keeps it under the site's own path", async () => {
    const { backend, cache, asked } = setup({ [url(A)]: () => new Response("alpha", { status: 200 }) });
    expect(await backend.fetch(A.sha256, A.size)).toBeNull();
    expect(asked).toHaveLength(1);
    expect(asked[0]?.url).toBe(`${ITALIAN_BUCKET}/01/01001.jpg`);
    expect(asked[0]?.init).toMatchObject({ mode: "cors", credentials: "omit", redirect: "error" });
    const kept = cache?.entries.get(`${ORIGIN}/pictures-it/${A.sha256}`);
    expect(await kept?.text()).toBe("alpha");
    expect(kept?.headers.get("content-type")).toBe("image/jpeg");
    expect(backend.uri(A.sha256)).toBe(`${ORIGIN}/pictures-it/${A.sha256}`);
  });

  it("keeps nothing for a refused file: 403, 404 and 410 are a picture the server lacks", async () => {
    for (const status of [403, 404, 410]) {
      const { backend, cache } = setup({ [url(A)]: () => new Response("x", { status }) });
      expect(await backend.fetch(A.sha256, A.size)).toBe("missing");
      expect(cache?.entries.size).toBe(0);
    }
    const server = setup({ [url(A)]: () => new Response("x", { status: 500 }) });
    expect(await server.backend.fetch(A.sha256, A.size)).toBe("failed");
  });

  it("refuses bytes that are not the row's: another hash, or a body larger than the list says", async () => {
    const changed = setup({ [url(A)]: () => new Response("alpHA", { status: 200 }) });
    expect(await changed.backend.fetch(A.sha256, A.size)).toBe("damaged");
    const large = setup({ [url(A)]: () => new Response("alpha and more", { status: 200 }) });
    expect(await large.backend.fetch(A.sha256, A.size)).toBe("damaged");
    expect(changed.cache?.entries.size).toBe(0);
    expect(large.cache?.entries.size).toBe(0);
  });

  it("says offline for a network error, no room for a full cache and failed for a hash the list does not name", async () => {
    expect(await setup({ [url(A)]: () => new TypeError("Failed to fetch") }).backend.fetch(A.sha256, A.size)).toBe("offline");
    const full = setup({ [url(A)]: () => new Response("alpha") });
    if (full.cache) full.cache.quota = true;
    expect(await full.backend.fetch(A.sha256, A.size)).toBe("no-room");
    const other = setup({});
    expect(await other.backend.fetch(sha("unknown"), 10)).toBe("failed");
    expect(other.asked).toEqual([]);
    expect(await setup({}, null).backend.fetch(A.sha256, A.size)).toBe("failed");
  });

  it("reads and deletes only its own folder of the shared cache", async () => {
    const { backend, cache } = setup({});
    const own = `${ORIGIN}/pictures-it/${A.sha256}`;
    for (const key of [own, `${ORIGIN}/pictures-it/junk`, `${ORIGIN}/assets/assets/scans/00001.jpg`, `${ORIGIN}/fan-made/${B.sha256}`]) await cache?.put(key, new Response("x"));
    expect([...(await backend.held())]).toEqual([[A.sha256, A.size]]);
    expect([...(cache?.entries.keys() ?? [])].sort()).toEqual([`${ORIGIN}/assets/assets/scans/00001.jpg`, `${ORIGIN}/fan-made/${B.sha256}`, own].sort());
    await backend.remove(A.sha256);
    await backend.remove("not-a-hash");
    expect([...(cache?.entries.keys() ?? [])].sort()).toEqual([`${ORIGIN}/assets/assets/scans/00001.jpg`, `${ORIGIN}/fan-made/${B.sha256}`].sort());
    expect([...(await setup({}, null).backend.held())]).toEqual([]);
  });

  it("names a cache entry's hash only under the folder of its own origin", () => {
    expect(hashOf(`${ORIGIN}/pictures-it/${A.sha256}`, ORIGIN)).toBe(A.sha256);
    expect(hashOf(`https://other.example/pictures-it/${A.sha256}`, ORIGIN)).toBeNull();
    expect(hashOf(`${ORIGIN}/pictures-it/${A.sha256}.jpg`, ORIGIN)).toBeNull();
  });
});
