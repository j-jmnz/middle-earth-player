import { describe, expect, it } from "vitest";

import { twoColumns } from "./wide";

describe("a progression screen's two columns", () => {
  it("has them in a window wider than it is tall, from 640 points", () => {
    expect(twoColumns({ width: 844, height: 390, s: 1 })).toBe(true);
    expect(twoColumns({ width: 1280, height: 800, s: 1 })).toBe(true);
    expect(twoColumns({ width: 600, height: 500, s: 1 })).toBe(false);
    expect(twoColumns({ width: 844, height: 390, s: 1.4 })).toBe(false);
  });

  it("keeps one on a phone and in a medium window on its end", () => {
    expect(twoColumns({ width: 390, height: 844, s: 1 })).toBe(false);
    expect(twoColumns({ width: 700, height: 900, s: 1 })).toBe(false);
  });

  it("has them in a tall expanded window where each column keeps its minimum", () => {
    expect(twoColumns({ width: 840, height: 1200, s: 1 })).toBe(false);
    expect(twoColumns({ width: 1024, height: 1366, s: 1 })).toBe(true);
    // Beside the sidebar, not the rail, from 1200 points.
    expect(twoColumns({ width: 1200, height: 1600, s: 1 })).toBe(true);
    expect(twoColumns({ width: 1024, height: 1366, s: 1.15 })).toBe(false);
  });
});
