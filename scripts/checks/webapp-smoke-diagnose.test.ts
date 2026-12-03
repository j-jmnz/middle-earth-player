// The web app smoke's diagnosis of a kept file offline (webapp-smoke-diagnose.ts) and its report of a click that did not happen (webapp-smoke-click.ts): the pure parts.
import { describe, expect, it } from "vitest";

import type { TraceStep } from "../webapp/diagnostic-worker-channel.ts";
import { formatClickFacts, settledAfter } from "./webapp-smoke-click.ts";
import { freshOnes, pickFiles, summarize, type Battery } from "./webapp-smoke-diagnose.ts";

const step = (at: number, op: string, outcome: string): TraceStep => ({ at, instance: "abc", op, url: "http://h/pdfjs/iccs/x.icc", outcome, ms: 3 });

describe("summarize", () => {
  const battery: Battery = {
    label: "icc plain",
    offlineAt: 1000,
    attempts: [
      { i: 0, start: 1010, ms: 20, ok: true, status: 200, bytes: 8 },
      { i: 1, start: 1130, ms: 25, ok: false, error: "TypeError: Load failed" },
    ],
  };
  const steps = [step(1011, "match", "hit"), step(1133, "match", "hit"), step(1140, "blob", "threw NotReadableError: x"), step(1150, "respondWith", "rejected TypeError: Load failed"), step(5000, "net", "200")];

  it("counts the failures, says when they came, and lists the worker's steps for each", () => {
    const lines = summarize([battery], steps);
    expect(lines[0]).toBe("icc plain: 1 of 2 failed at +130ms (25ms): TypeError: Load failed");
    expect(lines).toContain("the worker's steps for failures:");
    const traced = lines.find((line) => line.startsWith("  icc plain at +130ms"));
    expect(traced).toContain("3ms match x.icc hit");
    expect(traced).toContain("blob x.icc threw NotReadableError: x");
    expect(traced).not.toContain("net x.icc 200");
  });

  it("tallies the steps by kind and names the worker instances", () => {
    const last = summarize([battery], steps).at(-1);
    expect(last).toBe("worker steps seen: blob threw 1, match hit 2, net ok 1, respondWith rejected 1; worker instances: abc");
  });

  it("says so when the worker reported nothing for a failure", () => {
    expect(summarize([battery], []).find((line) => line.startsWith("  icc plain"))).toContain("the worker reported no step");
  });
});

describe("pickFiles", () => {
  it("takes a colour profile, a picture and a music loop, whichever are listed", () => {
    expect(pickFiles(["pdfjs/iccs/a.icc", "assets/assets/scans/1.jpg", "assets/assets/music/m.m4a", "pdfjs/wasm/x.wasm"]).map((entry) => entry.label)).toEqual(["icc", "picture", "music"]);
    expect(pickFiles(["pdfjs/wasm/x.wasm"])).toEqual([]);
  });
});

describe("freshOnes", () => {
  it("takes files the cache lacks: pictures, pdf.js's small files and loops, never a WebAssembly file", () => {
    const files = ["assets/assets/scans/1.jpg", "assets/assets/scans/2.jpg", "pdfjs/cmaps/a.bcmap", "pdfjs/wasm/x.wasm", "assets/assets/music/m.m4a", "assets/assets/booklets/b.pdf"];
    expect(freshOnes(files, new Set(["/assets/assets/scans/1.jpg"]))).toEqual(["/assets/assets/scans/2.jpg", "/pdfjs/cmaps/a.bcmap", "/assets/assets/music/m.m4a"]);
  });
});

describe("formatClickFacts", () => {
  it("names the element, what covers it and the page's speed", () => {
    const text = formatClickFacts({
      label: "Continue",
      candidates: [{ tag: "div", testId: null, rect: [10, 20, 100, 40], visible: true, disabled: false, opacity: "1", pointerEvents: "auto", top: 'div[sheet] "Settings"', covered: true }],
      layers: ["sheet-menu"],
      rafMs: 16,
      evaluateMs: 4,
    });
    expect(text).toContain('div at 10,20,100,40 visible, enabled, opacity 1, pointer-events auto, covered by div[sheet] "Settings"');
    expect(text).toContain("layers on the page: sheet-menu; next frame in 16 ms, an empty evaluate in 4 ms");
  });

  it("says when no element holds the text", () => {
    expect(formatClickFacts({ label: "Continue", candidates: [], layers: [], rafMs: 1, evaluateMs: 1 })).toContain('no element holds "Continue"');
  });
});

describe("settledAfter", () => {
  it("is true when the last three frames came promptly", () => {
    expect(settledAfter([1700, 16, 20, 18])).toBe(true);
    expect(settledAfter([16, 20, 1700])).toBe(false);
    expect(settledAfter([16, 20])).toBe(false);
  });
});
