import { describe, expect, it } from "vitest";

import { sha256 } from "../data/sources/fetch.ts";
import type { FanMadePicture } from "./fan-made-pictures.ts";
import { checkedBody, knownFiles, manifestBody, parseManifest, pushPlan } from "./fan-made-push.ts";

const body = new TextEncoder().encode("picture");
const picture = (key: string, sha: string): FanMadePicture => ({ key, publisher: "alep", sha256: sha, size: body.length, width: 1, height: 1, type: "image/png", file: `${key}.png` });
const pictures = [picture("a", "1".repeat(64)), picture("b", "2".repeat(64)), picture("c", "3".repeat(64))];

describe("what the push stores", () => {
  it("stores only the pictures the bucket lacks, in the plan's order", () => {
    const { store, present } = pushPlan(pictures, (sha) => sha === "2".repeat(64));
    expect(store.map((each) => each.key)).toEqual(["a", "c"]);
    expect(present.map((each) => each.key)).toEqual(["b"]);
  });

  it("lists every picture when the bucket was not asked (a dry run with no Cloudflare variables)", () => {
    expect(pushPlan(pictures, null)).toEqual({ store: pictures, present: [] });
    expect(pushPlan([], () => true)).toEqual({ store: [], present: [] });
  });
});

describe("a body checked against its pin", () => {
  it("passes the pinned file and refuses any other bytes, naming the file and the command", () => {
    expect(() => checkedBody(picture("a", sha256(body)), body)).not.toThrow();
    expect(() => checkedBody(picture("a", sha256(body)), new TextEncoder().encode("changed"))).toThrow(/a\.png \(a\) has sha256 .*pnpm data sync/);
  });
});

describe("the bucket's manifest", () => {
  it("holds a row for each picture without its cache name, and reads back as the same rows", () => {
    const rows = parseManifest(manifestBody(pictures), "bucket/files.json");
    expect(rows).toEqual(pictures.map(({ file: _file, ...row }) => row));
    expect(knownFiles(rows).get("2".repeat(64))).toEqual({ size: body.length, width: 1, height: 1, type: "image/png" });
  });

  it("refuses a body that is not a list of rows, naming the push command", () => {
    expect(() => parseManifest("not json", "bucket/files.json")).toThrow(/bucket\/files\.json is not JSON.*pnpm webapp fan-made push/);
    expect(() => parseManifest("{}", "bucket/files.json")).toThrow(/not a list of picture rows/);
    expect(() => parseManifest(JSON.stringify([{ key: "a", publisher: "alep", sha256: "short", size: 1, width: 1, height: 1, type: "image/png" }]), "m")).toThrow(/not a list of picture rows/);
    expect(() => parseManifest(JSON.stringify([{ key: "a", publisher: "alep", sha256: "1".repeat(64), size: 0, width: 1, height: 1, type: "image/png" }]), "m")).toThrow(/not a list of picture rows/);
    expect(parseManifest("[]", "m")).toEqual([]);
  });
});
