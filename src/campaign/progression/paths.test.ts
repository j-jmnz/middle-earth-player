// The paths a progression can follow (paths.ts): the release order, and the orders the choices at its start make of it.
import { describe, expect, it } from "vitest";

import raw from "../../../data/progression.json";
import { findProgressionPath, pathFor, progressionPath, progressionPaths } from "./paths.ts";

const file = raw[0]!;
const ids = (choice: { mirkwoodFirst: boolean; nightmare: boolean }) => pathFor(choice).steps.map((step) => step.id);

describe("the paths of a progression", () => {
  it("keeps the original order for the id every saved progression has", () => {
    expect(progressionPath("original").steps).toEqual(file.steps);
    expect(progressionPaths().map((path) => path.id)).toEqual(["original"]);
    expect(pathFor({ mirkwoodFirst: false, nightmare: false })).toBe(progressionPath("original"));
  });

  it("puts The Dark of Mirkwood right after the Core Set and moves nothing else", () => {
    const original = ids({ mirkwoodFirst: false, nightmare: false });
    const moved = ids({ mirkwoodFirst: true, nightmare: false });
    expect(pathFor({ mirkwoodFirst: true, nightmare: false }).id).toBe("original-mirkwood");
    expect(moved.slice(0, 2)).toEqual(["core-set", "the-dark-of-mirkwood"]);
    expect(moved.filter((id) => id !== "the-dark-of-mirkwood")).toEqual(original.filter((id) => id !== "the-dark-of-mirkwood"));
    expect(moved).toHaveLength(original.length);
  });

  it("puts each Nightmare release at its date among the official steps, before the fan-made ones", () => {
    const { steps, id } = pathFor({ mirkwoodFirst: false, nightmare: true });
    expect(id).toBe("original-nightmare");
    expect(steps.filter((step) => step.nightmare !== true)).toEqual(file.steps);
    const official = steps.filter((step) => step.origin === undefined);
    expect(official.map((step) => step.released)).toEqual(official.map((step) => step.released).sort());
    expect(steps.slice(official.length).every((step) => step.origin !== undefined)).toBe(true);
    const before = (release: string) => steps[steps.findIndex((step) => step.id === release) - 1]?.id;
    expect(before("nightmare-core-set")).toBe("encounter-at-amon-din");
    expect(before("nightmare-shadows-of-mirkwood-1")).toBe("the-morgul-vale");
    expect(before("nightmare-dream-chaser-2")).toBe("attack-on-dol-guldur");
    expect(ids({ mirkwoodFirst: true, nightmare: true }).slice(0, 2)).toEqual(["core-set", "the-dark-of-mirkwood"]);
    expect(findProgressionPath("original-mirkwood-nightmare")?.steps).toHaveLength(steps.length);
  });

  it("gives no path for an unknown id", () => {
    expect(findProgressionPath("original-nightmare-mirkwood")).toBeUndefined();
    expect(findProgressionPath("repackaged")).toBeUndefined();
    expect(() => progressionPath("repackaged")).toThrow("no path");
  });
});
