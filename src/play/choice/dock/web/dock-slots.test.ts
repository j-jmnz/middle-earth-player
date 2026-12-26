// The dock's buttons by key (dock-slots.ts): which button a key names.
import { describe, expect, it } from "vitest";

import { coverDocks, dockButton, dockKeys, pressDock, registerDock, spaceFits } from "./dock-slots.ts";
import type { Dock, DockButton } from "../../table-choice.ts";

const button = (testID: string): DockButton => ({ label: testID, action: { kind: "intent", intent: { type: "Pass" } }, arm: false, testID });
const dock = (primary: DockButton | null, secondary: DockButton[] = []): Dock => ({ primary, why: null, secondary, single: false }) as unknown as Dock;

describe("dockButton", () => {
  it("names the primary for Space and the answers in order for 1 to 9", () => {
    const pass = button("table-pass");
    const stop = button("table-pass-to-stop");
    const cancel = button("sheet-cancel");
    const shown = dock(pass, [stop, cancel]);
    expect(dockButton(shown, "primary")).toBe(pass);
    expect(dockButton(shown, 0)).toBe(stop);
    expect(dockButton(shown, 1)).toBe(cancel);
    expect(dockButton(shown, 2)).toBeNull();
  });

  it("names no primary when the dock has none or it waits for a pick, as a disabled button takes no click", () => {
    expect(dockButton(dock(null), "primary")).toBeNull();
    expect(dockButton({ ...dock(button("sheet-primary")), why: "Pick a card first." }, "primary")).toBeNull();
  });
});

describe("pressDock", () => {
  it("reaches the latest dock mounted, then the one under it once that one is gone", () => {
    const pressed: string[] = [];
    const unbindTable = registerDock((slot) => pressed.push(`table ${slot}`) > 0);
    const unbindAdvance = registerDock((slot) => pressed.push(`advance ${slot}`) > 0);
    expect(pressDock("primary")).toBe(true);
    unbindAdvance();
    pressDock(0);
    unbindTable();
    expect(pressDock("primary")).toBe(false);
    expect(pressed).toEqual(["advance primary", "table 0"]);
  });
});

describe("dockKeys", () => {
  it("names the dock the keys reach, so only that dock wears its key labels, and says when a screen covers it", () => {
    const table = {};
    const advance = {};
    const unbindTable = registerDock(() => true, table);
    expect(dockKeys.getState().top).toBe(table);
    const unbindAdvance = registerDock(() => true, advance);
    expect(dockKeys.getState().top).toBe(advance);
    unbindAdvance();
    expect(dockKeys.getState().top).toBe(table);
    coverDocks(true);
    expect(dockKeys.getState().covered).toBe(true);
    coverDocks(false);
    unbindTable();
    expect(dockKeys.getState().top).toBeNull();
  });
});

describe("spaceFits", () => {
  it("keeps the Space label for a short word and drops it where a word would run under it", () => {
    expect(spaceFits("Pass", 240, 1)).toBe(true);
    expect(spaceFits("Play Gather Information", 240, 1)).toBe(false);
    expect(spaceFits("Play Gather Information", 520, 1)).toBe(true);
    // The label is no narrower at Small, whose words keep the text floor.
    expect(spaceFits("Pass", 130, 0.875)).toBe(false);
  });
});
