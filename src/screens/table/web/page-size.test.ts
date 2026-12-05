// The page's root size while the table is shown (page-size.ts): the table's fitted size is the page's only while the table is the focused route, and every other moment the page has the Text size's.
// A small effect runner stands in for React: each commit runs the changed effects' cleanups and then their bodies, layout effects before passive ones (the order the DOM paints between), and the
// root layout's own layout effect (src/screens/routes/_layout.tsx: it sets the Text size's rem when the Text size changes) runs after the table's, as a parent's does.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { tableSettings } from "../../../ui/table-settings.ts";
import { REM_BASE, uiFactor } from "../../../ui/ui-scale.ts";

const root = vi.hoisted(() => ({ rem: 14, painted: [] as number[], side: null as string | null }));
vi.mock("nativewind", () => ({ rem: { set: (value: number) => (root.rem = value) } }));

type Slot = { deps: readonly unknown[]; run: () => void | (() => void); cleanup: void | (() => void); ran: boolean };
const phases = vi.hoisted(() => ({ layout: [] as Slot[], passive: [] as Slot[], queue: [] as { phase: "layout" | "passive"; index: number; run: () => void | (() => void); deps: readonly unknown[] }[], at: { layout: 0, passive: 0 } }));
vi.mock("react", async (original) => {
  const take = (phase: "layout" | "passive") => (run: () => void | (() => void), deps: readonly unknown[]) => {
    phases.queue.push({ phase, index: phases.at[phase]++, run, deps });
  };
  return { ...(await original<typeof import("react")>()), useLayoutEffect: take("layout"), useEffect: take("passive") };
});

const { usePageSize } = await import("./page-size.ts");

// The hook is called as a function by the runner above, once per commit.
const pageSizeOf = usePageSize;

const same = (a: readonly unknown[], b: readonly unknown[]) => a.length === b.length && a.every((value, i) => Object.is(value, b[i]));

// A commit of the table's hook, then what a parent's layout effect does after it.
function commit(size: number, side: number, focused: boolean, parentLayout?: () => void): void {
  phases.queue = [];
  phases.at = { layout: 0, passive: 0 };
  pageSizeOf(size, side, focused);
  const due = phases.queue.map((entry) => ({ entry, slot: phases[entry.phase][entry.index], changed: !phases[entry.phase][entry.index] || !same(phases[entry.phase][entry.index]!.deps, entry.deps) }));
  for (const phase of ["layout", "passive"] as const) {
    for (const { entry, slot, changed } of due) if (entry.phase === phase && changed && slot?.ran) slot.cleanup?.();
    for (const { entry, changed } of due) {
      if (entry.phase !== phase || !changed) continue;
      phases[phase][entry.index] = { deps: entry.deps, run: entry.run, cleanup: entry.run(), ran: true };
    }
    if (phase === "layout") {
      parentLayout?.();
      root.painted.push(root.rem);
    }
  }
}

function unmount(): void {
  for (const phase of ["layout", "passive"] as const) for (const slot of phases[phase]) slot?.cleanup?.();
  phases.layout = [];
  phases.passive = [];
  root.painted.push(root.rem);
}

const FITTED = REM_BASE * 2;
const BASE = REM_BASE;

beforeEach(() => {
  phases.layout = [];
  phases.passive = [];
  root.rem = BASE;
  root.painted = [];
  root.side = null;
  const style = { setProperty: (_name: string, value: string) => (root.side = value), removeProperty: () => (root.side = null) };
  vi.stubGlobal("document", { documentElement: { style } });
  tableSettings.getState().hydrate({ ...tableSettings.getState().settings, uiScale: "medium" });
});

// The suite shares one module graph between files (vitest.config.mts, isolate), so the stubbed page goes back after each test.
afterEach(() => {
  vi.unstubAllGlobals();
});

describe("the page's root size under the table", () => {
  it("is the fitted size and the margin while the table is the focused route", () => {
    commit(FITTED, 440, true);
    expect(root.rem).toBe(FITTED);
    expect(root.side).toBe("440px");
    expect(root.painted).toEqual([FITTED]);
  });

  it("is the Text size's, in the same commit, once a screen is pushed over the table, and the fitted size again once it is popped", () => {
    commit(FITTED, 440, true);
    root.painted = [];
    commit(FITTED, 440, false);
    expect(root.rem).toBe(BASE);
    expect(root.side).toBeNull();
    commit(FITTED, 440, true);
    expect(root.rem).toBe(FITTED);
    expect(root.side).toBe("440px");
    // No frame of the push or of the pop was drawn at the other screen's size.
    expect(root.painted).toEqual([BASE, FITTED]);
  });

  it("is the Text size's while the table is two screens down (React Activity hides it) and when the table unmounts", () => {
    commit(FITTED, 0, true);
    commit(FITTED, 0, false);
    commit(FITTED, 0, false);
    expect(root.rem).toBe(BASE);
    commit(FITTED, 0, true);
    unmount();
    expect(root.rem).toBe(BASE);
    expect(root.side).toBeNull();
  });

  it("follows a Text size changed on Settings opened from the table: the Text size's new size under Settings, the new fitted size on the way back", () => {
    commit(FITTED, 0, true);
    // Settings is pushed over the table; the player picks Extra large there. The root layout sets the Text size's rem when it changes; the table is not focused, so it does not fight it.
    commit(FITTED, 0, false);
    tableSettings.getState().hydrate({ ...tableSettings.getState().settings, uiScale: "xlarge" });
    commit(FITTED, 0, false, () => {
      root.rem = REM_BASE * uiFactor("xlarge");
    });
    expect(root.rem).toBe(REM_BASE * 1.3);
    // Back on the table, its scale is the new Text size times the fit factor.
    commit(REM_BASE * 1.3 * 2, 0, true);
    expect(root.rem).toBe(REM_BASE * 1.3 * 2);
  });

  it("wins over the root layout's own layout effect when the Text size changes while the table is the focused route", () => {
    commit(FITTED, 0, true);
    tableSettings.getState().hydrate({ ...tableSettings.getState().settings, uiScale: "large" });
    commit(REM_BASE * 1.15 * 2, 0, true, () => {
      root.rem = REM_BASE * uiFactor("large");
    });
    expect(root.rem).toBe(REM_BASE * 1.15 * 2);
  });

  it("follows a resize across a step while the table is the focused route, and gives the Text size back on a push", () => {
    commit(REM_BASE * 1.5, 0, true);
    commit(REM_BASE * 1.55, 0, true);
    expect(root.rem).toBeCloseTo(REM_BASE * 1.55, 9);
    commit(REM_BASE * 1.55, 0, false);
    expect(root.rem).toBe(BASE);
  });
});
