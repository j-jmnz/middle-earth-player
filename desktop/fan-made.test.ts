// The desktop's fan-made store (desktop/fan-made.ts) in a temporary folder, with a fake fetch: a good picture is kept, and each failure (offline, a 404, a bad hash, a body that is no picture, a server error, a full disk,
// a redirect) leaves no file and no part file. The app:// path of a kept picture is `/fan-made/<sha256>` and nothing else.
import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { FAILURES as PAGE_FAILURES } from "../src/screens/images/fan-made/keep.ts";
import { fanMadeUrl as pageUrl, FAN_MADE_PATH as PAGE_PATH, isSha256 as pageIsSha256 } from "../src/screens/images/fan-made/files.ts";
import { createFanMadeStore, FAILURES, failureOf, fanMadeHash, languageAddress, languageHash, LANGUAGE_ABSENT, mediaTypeOf, MAX_BYTES, officialAddress, officialHash, siteAddress, SITE_ABSENT, siteHash, type FetchLike } from "./fan-made.ts";
import { fanMadeUrl, isSha256, languageUrl, officialUrl, siteLanguageUrl } from "./policy.ts";
import { ITALIAN_ABSENT as PAGE_ABSENT, LANGUAGE_PICTURES_PATH as PAGE_LANGUAGE_PATH, picturesPathOf, SITE_ABSENT as PAGE_SITE_ABSENT } from "../src/screens/images/language/files.ts";

const PNG_BYTES = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);
const hashOf = (bytes: Uint8Array): string => createHash("sha256").update(bytes).digest("hex");
const streamOf = (body: Uint8Array): ReadableStream<Uint8Array> =>
  new ReadableStream({
    start(controller) {
      if (body.byteLength > 0) controller.enqueue(body);
      controller.close();
    },
  });
const answer = (status: number, body: Uint8Array = new Uint8Array()): ReturnType<FetchLike> => Promise.resolve({ status, body: streamOf(body) });

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), "fan-made-"));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

describe("the desktop's fan-made store", () => {
  it("keeps a picture that matches its hash and asks only its address", async () => {
    const asked: string[] = [];
    const store = createFanMadeStore(path.join(dir, "fan-made"), (url, init) => {
      asked.push(`${init.method} ${init.redirect} ${url}`);
      return answer(200, PNG_BYTES);
    });
    const sha = hashOf(PNG_BYTES);
    expect(await store.fetch(sha)).toBeNull();
    expect(asked).toEqual([`GET error https://ringsplayer.app/fan-made/${sha}`]);
    expect(await store.held()).toEqual({ [sha]: PNG_BYTES.length });
    expect(await store.fileOf(sha)).toBe(path.join(dir, "fan-made", sha));
    expect(readdirSync(path.join(dir, "fan-made"))).toEqual([sha]);
  });

  const failing: [string, FetchLike, string][] = [
    ["offline", () => Promise.reject(new Error("net::ERR_INTERNET_DISCONNECTED")), "offline"],
    ["a redirect, which fetch rejects", () => Promise.reject(new Error("net::ERR_FAILED")), "offline"],
    ["a 404", () => answer(404), "missing"],
    ["a 410", () => answer(410), "missing"],
    ["a 500", () => answer(500), "failed"],
    ["a body that is not the hash's", () => answer(200, new Uint8Array([...PNG_BYTES, 9])), "damaged"],
    ["a body that is no picture", () => answer(200, new Uint8Array([1, 2, 3])), "damaged"],
    ["an empty body", () => answer(200), "damaged"],
  ];
  it.each(failing)("keeps nothing for %s", async (_name, doFetch, failure) => {
    const store = createFanMadeStore(path.join(dir, "fan-made"), doFetch);
    expect(await store.fetch(hashOf(PNG_BYTES))).toBe(failure);
    expect(await store.held()).toEqual({});
    expect(readdirSync(path.join(dir, "fan-made"))).toEqual([]);
  });

  it("refuses a request for anything but a hash", async () => {
    const doFetch = vi.fn<FetchLike>(() => answer(200, PNG_BYTES));
    const store = createFanMadeStore(path.join(dir, "fan-made"), doFetch);
    expect(await store.fetch("../../etc/passwd")).toBe("failed");
    expect(await store.fetch("A".repeat(64))).toBe("failed");
    expect(doFetch).not.toHaveBeenCalled();
  });

  it("stops reading a body once it passes the size limit, so memory and time stay bounded", async () => {
    const chunk = new Uint8Array(1024 * 1024);
    chunk.set(PNG_BYTES);
    let pulls = 0;
    let cancelled = false;
    const endless = new ReadableStream<Uint8Array>({
      pull(controller) {
        pulls += 1;
        controller.enqueue(chunk);
      },
      cancel() {
        cancelled = true;
      },
    });
    const store = createFanMadeStore(path.join(dir, "fan-made"), () => Promise.resolve({ status: 200, body: endless }));
    expect(await store.fetch(hashOf(chunk))).toBe("damaged");
    expect(cancelled).toBe(true);
    // The queue holds a chunk or two ahead of the reader; the read stopped near the limit, not at the end of an endless body.
    expect(pulls).toBeLessThanOrEqual(MAX_BYTES / chunk.byteLength + 4);
    expect(await store.held()).toEqual({});
  });

  it("ends a stalled response in a failure, and the store works after it", async () => {
    const stalled: FetchLike = (_url, init) =>
      Promise.resolve({
        status: 200,
        body: new ReadableStream<Uint8Array>({
          start(controller) {
            init.signal.addEventListener("abort", () => controller.error(init.signal.reason));
          },
        }),
      });
    const store = createFanMadeStore(path.join(dir, "fan-made"), stalled, 30);
    expect(await store.fetch(hashOf(PNG_BYTES))).toBe("offline");
    expect(await store.held()).toEqual({});
    await store.remove(hashOf(PNG_BYTES));
  });

  it("never deletes the part file of a download while the folder is read", async () => {
    const big = new Uint8Array(8 * 1024 * 1024);
    big.set(PNG_BYTES);
    const store = createFanMadeStore(path.join(dir, "fan-made"), () => answer(200, big));
    const sha = hashOf(big);
    let finished = false;
    const download = store.fetch(sha).then((failure) => {
      finished = true;
      return failure;
    });
    while (!finished) await store.held();
    expect(await download).toBeNull();
    expect(Object.keys(await store.held())).toEqual([sha]);
  });

  it("says no room for a full disk and failed for any other write error", async () => {
    expect(failureOf(Object.assign(new Error("full"), { code: "ENOSPC" }))).toBe("no-room");
    expect(failureOf(Object.assign(new Error("quota"), { code: "EDQUOT" }))).toBe("no-room");
    expect(failureOf(new Error("EACCES"))).toBe("failed");
    // A file where the folder should be makes every write fail.
    writeFileSync(path.join(dir, "fan-made"), "x");
    const store = createFanMadeStore(path.join(dir, "fan-made"), () => answer(200, PNG_BYTES));
    expect(await store.fetch(hashOf(PNG_BYTES))).toBe("failed");
  });

  it("deletes a part file and any stray entry when the folder is read, and keeps whole files", async () => {
    const store = createFanMadeStore(path.join(dir, "fan-made"), () => answer(404));
    const sha = hashOf(PNG_BYTES);
    expect(await store.held()).toEqual({});
    writeFileSync(path.join(dir, "fan-made", sha), PNG_BYTES);
    writeFileSync(path.join(dir, "fan-made", `${"b".repeat(64)}.part`), "half");
    writeFileSync(path.join(dir, "fan-made", "notes.txt"), "x");
    expect(await store.held()).toEqual({ [sha]: PNG_BYTES.length });
    expect(readdirSync(path.join(dir, "fan-made"))).toEqual([sha]);
  });

  it("removes a file and says no path for one that is gone", async () => {
    const store = createFanMadeStore(path.join(dir, "fan-made"), () => answer(200, PNG_BYTES));
    const sha = hashOf(PNG_BYTES);
    await store.fetch(sha);
    await store.remove(sha);
    await store.remove("../escape");
    expect(existsSync(path.join(dir, "fan-made", sha))).toBe(false);
    expect(await store.fileOf(sha)).toBeNull();
  });

  it("reads the free bytes of the disk", async () => {
    const free = await createFanMadeStore(path.join(dir, "fan-made"), () => answer(404)).free();
    expect(free === null || free > 0).toBe(true);
  });
});

describe("the app:// path of a picture", () => {
  it("is /fan-made/<sha256> and nothing else", () => {
    const sha = "c".repeat(64);
    expect(fanMadeHash(`/fan-made/${sha}`)).toBe(sha);
    for (const bad of ["/fan-made/", "/fan-made/x", `/fan-made/${sha}/x`, `/fan-made/${sha.toUpperCase()}`, `/other/${sha}`, `/fan-made/../${sha}`, ""]) expect(fanMadeHash(bad), bad).toBeNull();
  });

  it("sniffs the type of a PNG and a JPEG", () => {
    expect(mediaTypeOf(PNG_BYTES)).toBe("image/png");
    expect(mediaTypeOf(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe("image/jpeg");
    expect(mediaTypeOf(new Uint8Array([1, 2, 3]))).toBeNull();
  });
});

describe("the desktop's twin of the page's code", () => {
  it("names the same failures as the page", () => {
    expect([...FAILURES]).toEqual([...PAGE_FAILURES]);
  });

  it("tells a hash from anything else as the page does, and builds the same address", () => {
    const names = ["a".repeat(64), "A".repeat(64), "a".repeat(63), "a".repeat(65), `${"a".repeat(63)}g`, "../" + "a".repeat(61), `${"a".repeat(64)}.part`, ""];
    for (const name of names) expect(isSha256(name), name).toBe(pageIsSha256(name));
    expect(fanMadeUrl("a".repeat(64))).toBe(pageUrl("a".repeat(64)));
    expect(fanMadeHash(`${PAGE_PATH}${"a".repeat(64)}`)).toBe("a".repeat(64));
  });
});

// The official pictures of a build that downloads them: the same store over its own folder, asked at a picture's file name on the site.
describe("the desktop's official store", () => {
  const NAME = `01001.${"0".repeat(32)}.jpg`;

  it("asks a picture at its site name, checks it against its hash and keeps it under the hash", async () => {
    const sha = hashOf(PNG_BYTES);
    const asked: string[] = [];
    const store = createFanMadeStore(dir, (url) => (asked.push(url), answer(200, PNG_BYTES)), undefined, officialAddress);
    expect(await store.fetch(sha, NAME)).toBeNull();
    expect(asked).toEqual([officialUrl(NAME)]);
    expect(readdirSync(dir)).toEqual([sha]);
    // The body of another picture under this name is not kept.
    expect(await store.fetch("f".repeat(64), NAME)).toBe("damaged");
    expect(readdirSync(dir)).toEqual([sha]);
  });

  it("asks nothing without a file name of the site's form", async () => {
    const doFetch = vi.fn<FetchLike>(() => answer(200, PNG_BYTES));
    const store = createFanMadeStore(dir, doFetch, undefined, officialAddress);
    for (const name of [undefined, null, 7, "", "01001.jpg", `../${NAME}`, `x/${NAME}`, `${NAME}?x=1`, `https://other.test/${NAME}`]) expect(await store.fetch(hashOf(PNG_BYTES), name), String(name)).toBe("failed");
    expect(doFetch).not.toHaveBeenCalled();
    expect(readdirSync(dir)).toEqual([]);
  });

  it("names a kept picture's path /pictures/<sha256> and nothing else", () => {
    const sha = "a".repeat(64);
    expect(officialHash(`/pictures/${sha}`)).toBe(sha);
    for (const path of [`/fan-made/${sha}`, `/pictures/${sha}/x`, "/pictures/", `/pictures/${sha.toUpperCase()}`, `/x/pictures/${sha}`]) expect(officialHash(path), path).toBeNull();
    expect(fanMadeHash(`/pictures/${sha}`)).toBeNull();
  });
});

// The Italian pictures: the same store over its own folder, asked at a path on the owner's bucket, which answers 403 for a picture it lacks.
describe("the desktop's Italian store", () => {
  const PATH = "01/01001.jpg";

  it("asks a picture at its bucket path, checks it against its hash and keeps it under the hash", async () => {
    const sha = hashOf(PNG_BYTES);
    const asked: string[] = [];
    const store = createFanMadeStore(dir, (url, init) => (asked.push(`${init.redirect} ${url}`), answer(200, PNG_BYTES)), undefined, languageAddress, LANGUAGE_ABSENT);
    expect(await store.fetch(sha, PATH)).toBeNull();
    expect(asked).toEqual([`error ${languageUrl(PATH)}`]);
    expect(readdirSync(dir)).toEqual([sha]);
    // The body of another picture under this path is not kept.
    expect(await store.fetch("f".repeat(64), PATH)).toBe("damaged");
    expect(readdirSync(dir)).toEqual([sha]);
  });

  it("reads 403 and 404 as a picture the bucket lacks, and any other status as a failure", async () => {
    const sha = hashOf(PNG_BYTES);
    for (const status of [403, 404, 410]) {
      const store = createFanMadeStore(dir, () => answer(status), undefined, languageAddress, LANGUAGE_ABSENT);
      expect(await store.fetch(sha, PATH), String(status)).toBe("missing");
    }
    for (const status of [301, 500, 503]) {
      const store = createFanMadeStore(dir, () => answer(status), undefined, languageAddress, LANGUAGE_ABSENT);
      expect(await store.fetch(sha, PATH), String(status)).toBe("failed");
    }
    // The site's and the official store's 403 stays a failure.
    expect(await createFanMadeStore(dir, () => answer(403)).fetch(sha)).toBe("failed");
    expect(readdirSync(dir)).toEqual([]);
    expect([...LANGUAGE_ABSENT]).toEqual([...PAGE_ABSENT]);
  });

  it("asks nothing without a path of the permitted form", async () => {
    const doFetch = vi.fn<FetchLike>(() => answer(200, PNG_BYTES));
    const store = createFanMadeStore(dir, doFetch, undefined, languageAddress, LANGUAGE_ABSENT);
    for (const path of [undefined, null, 7, "", "01001.jpg", `../${PATH}`, `x/${PATH}`, `${PATH}?x=1`, "02/01001.jpg", `https://other.test/${PATH}`]) expect(await store.fetch(hashOf(PNG_BYTES), path), String(path)).toBe("failed");
    expect(doFetch).not.toHaveBeenCalled();
    expect(readdirSync(dir)).toEqual([]);
  });

  it("names a kept picture's path /pictures-it/<sha256> and nothing else, equal to the page's", () => {
    const sha = "a".repeat(64);
    expect(PAGE_LANGUAGE_PATH).toBe("/pictures-it/");
    expect(languageHash(`/pictures-it/${sha}`)).toBe(sha);
    for (const path of [`/pictures/${sha}`, `/fan-made/${sha}`, `/pictures-it/${sha}/x`, "/pictures-it/", `/pictures-it/${sha.toUpperCase()}`, `/x/pictures-it/${sha}`]) expect(languageHash(path), path).toBeNull();
    expect(officialHash(`/pictures-it/${sha}`)).toBeNull();
    expect(fanMadeHash(`/pictures-it/${sha}`)).toBeNull();
  });
});

// The Spanish and German pictures: the same store over a folder for each language, asked at the site, which answers 404 for a picture it lacks.
describe("the desktop's Spanish and German stores", () => {
  it("asks a picture at /pictures/<language>/<sha256> of the site and keeps it under the hash", async () => {
    const sha = hashOf(PNG_BYTES);
    for (const language of ["es", "de"] as const) {
      const asked: string[] = [];
      const store = createFanMadeStore(dir, (url, init) => (asked.push(`${init.redirect} ${url}`), answer(200, PNG_BYTES)), undefined, siteAddress(language), SITE_ABSENT);
      expect(await store.fetch(sha), language).toBeNull();
      expect(asked).toEqual([`error ${siteLanguageUrl(language, sha)}`]);
      expect(readdirSync(dir)).toEqual([sha]);
      expect(await store.fetch("f".repeat(64))).toBe("damaged");
      await store.remove(sha);
    }
  });

  it("reads 404 as a picture the site lacks, 403 as a failure, and holds the page's own status list", async () => {
    const sha = hashOf(PNG_BYTES);
    for (const status of [404, 410]) expect(await createFanMadeStore(dir, () => answer(status), undefined, siteAddress("es"), SITE_ABSENT).fetch(sha), String(status)).toBe("missing");
    for (const status of [301, 403, 500]) expect(await createFanMadeStore(dir, () => answer(status), undefined, siteAddress("es"), SITE_ABSENT).fetch(sha), String(status)).toBe("failed");
    expect([...SITE_ABSENT]).toEqual([...PAGE_SITE_ABSENT]);
    expect(readdirSync(dir)).toEqual([]);
  });

  it("asks nothing for a name that is no hash", async () => {
    const doFetch = vi.fn<FetchLike>(() => answer(200, PNG_BYTES));
    const store = createFanMadeStore(dir, doFetch, undefined, siteAddress("de"), SITE_ABSENT);
    for (const name of ["", "x", "../a", "A".repeat(64), "a".repeat(63)]) expect(await store.fetch(name), name).toBe("failed");
    expect(doFetch).not.toHaveBeenCalled();
  });

  it("names a kept picture's path /pictures-<language>/<sha256> and nothing else, equal to the page's", () => {
    const sha = "a".repeat(64);
    expect(siteHash(`/pictures-es/${sha}`)).toEqual({ language: "es", sha256: sha });
    expect(siteHash(`/pictures-de/${sha}`)).toEqual({ language: "de", sha256: sha });
    expect(picturesPathOf("es")).toBe("/pictures-es/");
    for (const path of [`/pictures-it/${sha}`, `/pictures-fr/${sha}`, `/pictures/es/${sha}`, `/pictures-es/${sha}/x`, "/pictures-es/", `/pictures-es/${sha.toUpperCase()}`, `/x/pictures-es/${sha}`]) expect(siteHash(path), path).toBeNull();
    expect(languageHash(`/pictures-es/${sha}`)).toBeNull();
    expect(officialHash(`/pictures-es/${sha}`)).toBeNull();
  });
});
