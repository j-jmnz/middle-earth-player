// The list of big files a build writes (big-files.ts) and the stand-in bucket over it (stand-in-bucket.ts).
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { bigKey, parseBigFileList } from "../../webapp/big-files.ts";
import { bigFileList, bigFilesText, sha256Of } from "./big-files.ts";
import { SITE_HEADERS } from "./site.ts";
import { standInBucket } from "./stand-in-bucket.ts";

let dir: string;
const BYTES = new TextEncoder().encode("%PDF-a booklet");
const SHA = createHash("sha256").update(BYTES).digest("hex");

beforeAll(() => {
  dir = mkdtempSync(path.join(tmpdir(), "webapp-big-"));
  mkdirSync(path.join(dir, "assets"), { recursive: true });
  writeFileSync(path.join(dir, "assets", "b.pdf"), BYTES);
  writeFileSync(path.join(dir, "assets", "a.bin"), "x");
});

afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe("the list a build writes", () => {
  it("hashes a file's bytes", async () => {
    expect(await sha256Of(path.join(dir, "assets", "b.pdf"))).toBe(SHA);
  });

  it("lists each file with its hash and type, by path, with the headers the site gives every response", async () => {
    const list = await bigFileList(dir, [{ path: "assets/b.pdf", size: BYTES.length }, { path: "assets/a.bin", size: 1 }]);
    expect(list.files.map((file) => file.path)).toEqual(["assets/a.bin", "assets/b.pdf"]);
    expect(list.files[1]).toEqual({ path: "assets/b.pdf", size: BYTES.length, sha256: SHA, type: "application/pdf" });
    expect(list.files[0]?.type).toBe("application/octet-stream");
    // The Worker's answer carries what `_headers` and the service worker carry: one definition.
    expect(list.headers).toEqual(SITE_HEADERS.map(([name, value]) => [name, value]));
    expect(parseBigFileList(JSON.parse(bigFilesText(list)))).toEqual(list);
  });

  it("writes an empty list for an export with no big file", async () => {
    expect((await bigFileList(dir, [])).files).toEqual([]);
  });
});

describe("the stand-in bucket", () => {
  const read = (file: string) => (file === "assets/b.pdf" ? BYTES : null);
  const list = { version: 1 as const, headers: [], files: [{ path: "assets/b.pdf", size: BYTES.length, sha256: SHA, type: "application/pdf" }] };

  it("finds an object by the hash of its bytes, whole or a range of it", async () => {
    const bucket = standInBucket(read, list);
    const whole = await bucket.get(bigKey({ sha256: SHA }));
    expect(new TextDecoder().decode(await new Response(whole?.body).arrayBuffer())).toBe("%PDF-a booklet");
    const part = await bucket.get(SHA, { range: { offset: 1, length: 3 } });
    expect(new TextDecoder().decode(await new Response(part?.body).arrayBuffer())).toBe("PDF");
  });

  it("finds none for a key that is not a stored hash, and none when the list's hash is wrong", async () => {
    expect(await standInBucket(read, list).get("c".repeat(64))).toBeNull();
    const wrong = { ...list, files: [{ ...list.files[0]!, sha256: "d".repeat(64) }] };
    expect(await standInBucket(read, wrong).get("d".repeat(64))).toBeNull();
  });
});
