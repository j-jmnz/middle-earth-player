// The win or loss sting plays once for one result screen, however often its layout changes size (docs/design-system-table.md, Sound): the
// screen calls the hook, and no piece under it, which a change of layout builds again, plays it.
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

const react = vi.hoisted(() => ({ ref: { current: false }, deps: null as unknown }));
// The two hooks useOutcomeSting reads, for one mounted screen: the ref is kept, and the effect runs when its dependency changes.
vi.mock("react", () => ({
  useRef: () => react.ref,
  useEffect: (effect: () => void, [dep]: unknown[]) => {
    if (dep !== react.deps) effect();
    react.deps = dep;
  },
}));
const playSound = vi.hoisted(() => vi.fn());
vi.mock("../../ui/sound/sound", () => ({ playSound }));
vi.mock("../../ui/sound/music", () => ({ quietMusic: vi.fn() }));

const { useOutcomeSting } = await import("./outcome-sting");

const SCREENS = path.resolve(import.meta.dirname, "..");
const sources = readdirSync(SCREENS, { recursive: true, encoding: "utf8" })
  .filter((file) => file.endsWith(".tsx"))
  .map((file) => ({ file, text: readFileSync(path.join(SCREENS, file), "utf8") }));

beforeEach(() => {
  react.ref = { current: false };
  react.deps = null;
  playSound.mockClear();
});

describe("useOutcomeSting", () => {
  it("plays once, as the result is first known", () => {
    useOutcomeSting(null);
    expect(playSound).not.toHaveBeenCalled();
    useOutcomeSting("lost");
    useOutcomeSting("lost");
    useOutcomeSting(null);
    useOutcomeSting("won");
    expect(playSound.mock.calls).toEqual([["dread.loss"]]);
  });

  it("plays again for a screen opened again, as for a game ended again after Undo", () => {
    useOutcomeSting("won");
    react.ref = { current: false };
    react.deps = null;
    useOutcomeSting("won");
    expect(playSound.mock.calls).toEqual([["dread.win"], ["dread.win"]]);
  });
});

describe("the result screens", () => {
  it("each play the sting from the screen, not from the title a layout builds again", () => {
    const drawing = sources.filter(({ text }) => text.includes("<OutcomeTitle "));
    expect(drawing.length).toBeGreaterThan(0);
    expect(drawing.filter(({ text }) => !text.includes("useOutcomeSting(")).map(({ file }) => file)).toEqual([]);
    expect(sources.filter(({ text }) => text.includes('"dread.')).map(({ file }) => file)).toEqual([]);
  });
});
