// The dock's buttons by key (dock-slots.ts): which button a key names.
import { describe, expect, it } from "vitest";

import { dockButton, pressDock, registerDock } from "./dock-slots.ts";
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
