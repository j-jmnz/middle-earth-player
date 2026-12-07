import { describe, expect, it } from "vitest";

import { menuItems } from "./table-menu-items.ts";

describe("table menu rows", () => {
  it("lists the rows in order with the ids the bar's controls had, the Setup card after the Booklet, Resign before Leave, Leave the table apart at the foot", () => {
    const rows = menuItems({ backLabel: "Path", backAccessibilityLabel: "Back to the path" });
    expect(rows.map((row) => row.id)).toEqual(["log", "rules", "booklet", "setup", "stops", "settings", "debug", "resign", "leave"]);
    expect(rows.map((row) => row.testID)).toEqual(["log-open", "rules-open", "booklet-open", "setup-card-open", "stops-open", "settings-open", "debug-copy", "resign-open", "table-back"]);
    expect(rows.map((row) => row.label)).toEqual(["Log", "Rules", "Booklet", "Setup card", "Pauses", "Table settings", "Copy game state", "Resign", "Leave the table"]);
    expect(rows.map((row) => row.tone)).toEqual([undefined, undefined, undefined, undefined, undefined, undefined, undefined, "danger", "danger"]);
  });

  it("leaves out the rows a game has nothing behind: no Booklet and no Setup card for a cycle's scenario on Normal", () => {
    const rows = menuItems({ backLabel: "Scenarios", backAccessibilityLabel: "Back to the scenarios" }, ["booklet", "setup"]);
    expect(rows.map((row) => row.id)).toEqual(["log", "rules", "stops", "settings", "debug", "resign", "leave"]);
    // Copy game state is left out while Bug report tools is off.
    expect(menuItems({ backLabel: "Path", backAccessibilityLabel: "" }, ["debug"]).some((row) => row.id === "debug")).toBe(false);
  });

  it("shows Leave the table with its door mark alone, and says where it goes and that the game is saved to a screen reader", () => {
    const leave = (backLabel: string, backAccessibilityLabel: string) => menuItems({ backLabel, backAccessibilityLabel }).find((row) => row.id === "leave");
    const scenarios = leave("Scenarios", "Back to the scenarios");
    expect(scenarios?.label).toBe("Leave the table");
    expect(scenarios?.glyph).toBe("leave");
    expect(scenarios?.accessibilityLabel).toContain("Back to the scenarios");
    expect(scenarios?.accessibilityHint).toBe("The game is saved");
    expect(menuItems({ backLabel: "Path", backAccessibilityLabel: "" }).filter((row) => row.id !== "leave").every((row) => row.glyph == null)).toBe(true);
  });

  it("heads the menu with the version on offer, in the accent with the One Ring, and leaves it out when there is none", () => {
    const rows = menuItems({ backLabel: "Path", backAccessibilityLabel: "Back to the path" }, undefined, "0.5.0");
    expect(rows.map((row) => row.id)).toEqual(["update", "log", "rules", "booklet", "setup", "stops", "settings", "debug", "resign", "leave"]);
    expect(rows[0]).toMatchObject({ testID: "update-open", label: "Version 0.5.0 is available", accessibilityLabel: "Download version 0.5.0", tone: "accent", icon: "oneRing" });
    expect(menuItems({ backLabel: "Path", backAccessibilityLabel: "" }, undefined, null).some((row) => row.id === "update")).toBe(false);
  });

  it("names the preset in use on the Pauses row, and says only Pauses when none is given", () => {
    const nav = { backLabel: "Path", backAccessibilityLabel: "Back to the path" };
    const row = (pauses?: string) => menuItems(nav, undefined, null, 0, pauses).find((item) => item.id === "stops");
    expect(row("Key moments")).toMatchObject({ label: "Pauses \u00B7 Key moments", accessibilityLabel: "Pauses: Key moments" });
    expect(row()).toMatchObject({ label: "Pauses", accessibilityLabel: "Pauses" });
  });

  it("puts Set aside after Log with the number of cards its list holds, and leaves it out while the list holds none", () => {
    const nav = { backLabel: "Path", backAccessibilityLabel: "Back to the path" };
    const rows = menuItems(nav, undefined, null, 3);
    expect(rows.map((row) => row.id)).toEqual(["log", "setAside", "rules", "booklet", "setup", "stops", "settings", "debug", "resign", "leave"]);
    expect(rows[1]).toMatchObject({ testID: "set-aside-open", label: "Set aside (3)", accessibilityLabel: "Set aside cards, 3", accessibilityHint: "Lists the cards that are set aside", icon: null });
    expect(rows[1]?.tone).toBeUndefined();
    expect(menuItems(nav, undefined, null, 0).some((row) => row.id === "setAside")).toBe(false);
    expect(menuItems(nav).some((row) => row.id === "setAside")).toBe(false);
    expect(menuItems(nav, ["setAside"], null, 3).some((row) => row.id === "setAside")).toBe(false);
    // After the update offer when there is one.
    expect(menuItems(nav, undefined, "0.5.0", 1).map((row) => row.id).slice(0, 3)).toEqual(["update", "log", "setAside"]);
  });
});
