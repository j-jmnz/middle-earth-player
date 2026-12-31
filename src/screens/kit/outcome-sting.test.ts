// The win or loss sting plays once for one result on a screen, however often its layout changes size (docs/design-system-table.md, Sound): the
// screen calls the hook, and no piece under it, which a change of layout builds again, plays it.
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import { beforeEach, describe, expect, it, vi } from "vitest";

const react = vi.hoisted(() => ({ ref: { current: false }, deps: Symbol("none") as unknown }));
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

const { resolutionSting, useOutcomeSting } = await import("./outcome-sting");

const mount = () => {
  react.ref = { current: false };
  react.deps = Symbol("none");
};

beforeEach(() => {
  mount();
  playSound.mockClear();
});

describe("useOutcomeSting", () => {
  it("plays once, as the result is first known", () => {
    useOutcomeSting(null);
    expect(playSound).not.toHaveBeenCalled();
    useOutcomeSting("lost");
    useOutcomeSting("lost");
    useOutcomeSting("won");
    expect(playSound.mock.calls).toEqual([["dread.loss"]]);
  });

  it("plays again for a screen opened again, as for a game ended again after Undo", () => {
    useOutcomeSting("won");
    mount();
    useOutcomeSting("won");
    expect(playSound.mock.calls).toEqual([["dread.win"], ["dread.win"]]);
  });

  it("plays again on a screen that went back to no result, as when the other player takes a move back and ends the game again", () => {
    useOutcomeSting("won");
    useOutcomeSting(null);
    useOutcomeSting("won");
    expect(playSound.mock.calls).toEqual([["dread.win"], ["dread.win"]]);
  });

  it("stays silent on the way from an end that is neither back to the choice", () => {
    useOutcomeSting("won");
    useOutcomeSting("silent");
    useOutcomeSting("won");
    expect(playSound.mock.calls).toEqual([["dread.win"]]);
  });

  it("plays nothing for an end that is neither", () => {
    useOutcomeSting("silent");
    expect(playSound).not.toHaveBeenCalled();
  });
});

describe("the Resolution's sting", () => {
  it("is the win or the loss", () => {
    expect(resolutionSting({ kind: "choosing" })).toBe("won");
    expect(resolutionSting({ kind: "settled", ended: false, campaignEnd: null })).toBe("won");
    expect(resolutionSting({ kind: "settled", campaignEnd: "won" })).toBe("won");
    expect(resolutionSting({ kind: "lost" })).toBe("lost");
    expect(resolutionSting({ kind: "playing" })).toBeNull();
  });

  it("is silent for The Black Gate Opens, which ends, and for Mount Doom with the ring kept", () => {
    expect(resolutionSting({ kind: "settled", ended: true })).toBe("silent");
    expect(resolutionSting({ kind: "settled", campaignEnd: "lost" })).toBe("silent");
  });
});

const SCREENS = path.resolve(import.meta.dirname, "..");
const sources = readdirSync(SCREENS, { recursive: true, encoding: "utf8" })
  .filter((file) => file.endsWith(".tsx"))
  .map((file) => ({ file, text: readFileSync(path.join(SCREENS, file), "utf8") }));

// Whether each call of the hook stands in a component that draws the whole page (`<Screen`): a piece inside it, such as one in a pane, is built again as the layout changes.
function calledByThePage(text: string): boolean[] {
  const source = ts.createSourceFile("screen.tsx", text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const found: boolean[] = [];
  const visit = (node: ts.Node, owner: ts.Node | null): void => {
    const inside = ts.isFunctionLike(node) ? node : owner;
    if (ts.isCallExpression(node) && node.expression.getText() === "useOutcomeSting") found.push(inside != null && /<Screen[\s>]/.test(inside.getText()));
    ts.forEachChild(node, (child) => visit(child, inside));
  };
  visit(source, null);
  return found;
}

describe("the result screens", () => {
  it("each play the sting from the page, not from a piece a layout builds again", () => {
    const drawing = sources.filter(({ text }) => text.includes("<OutcomeTitle "));
    expect(drawing.length).toBeGreaterThan(0);
    for (const { file, text } of drawing) expect([file, calledByThePage(text)]).toEqual([file, [true]]);
    expect(sources.filter(({ text }) => text.includes('"dread.')).map(({ file }) => file)).toEqual([]);
  });

  it("would be caught with the hook moved into a piece of the page", () => {
    const moved = "function Title() { useOutcomeSting(end); return <Text />; }\nfunction Page() { return <Screen><TwoPane start={<Title />} /></Screen>; }";
    expect(calledByThePage(moved)).toEqual([false]);
  });
});
