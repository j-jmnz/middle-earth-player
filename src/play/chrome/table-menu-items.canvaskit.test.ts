import { describe, expect, it } from "vitest";

import { menuItems } from "./table-menu-items.canvaskit.ts";

const nav = { backLabel: "Path", backAccessibilityLabel: "Back to the path" };

describe("table menu rows on the web and the desktop", () => {
  it("puts Keyboard shortcuts after Pauses and before Table settings", () => {
    const rows = menuItems(nav);
    expect(rows.map((row) => row.id)).toEqual(["log", "sortHand", "rules", "booklet", "setup", "stops", "keys", "settings", "debug", "restart", "resign", "leave"]);
    expect(rows[5]).toMatchObject({ testID: "stops-open", label: "Pauses", icon: null });
    expect(rows[6]).toMatchObject({ testID: "keys-open", label: "Keyboard shortcuts", accessibilityHint: "Shows the list of the table's keys", icon: null });
    expect(rows[5]?.tone).toBeUndefined();
    expect(rows[6]?.tone).toBeUndefined();
  });

  it("keeps its place when other rows are left out, and leaves it out when asked", () => {
    expect(menuItems(nav, ["booklet", "setup", "debug"], "0.5.0", 2).map((row) => row.id)).toEqual(["update", "log", "setAside", "sortHand", "rules", "stops", "keys", "settings", "restart", "resign", "leave"]);
    expect(menuItems(nav, ["settings"]).map((row) => row.id)).toEqual(["log", "sortHand", "rules", "booklet", "setup", "stops", "keys", "debug", "restart", "resign", "leave"]);
    expect(menuItems(nav, ["keys"]).some((row) => row.id === "keys")).toBe(false);
    expect(menuItems(nav, ["stops"]).map((row) => row.id)).toContain("keys");
    expect(menuItems(nav, ["stops"]).some((row) => row.id === "stops")).toBe(false);
  });
});
