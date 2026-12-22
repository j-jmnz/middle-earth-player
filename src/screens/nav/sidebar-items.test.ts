import { describe, expect, it } from "vitest";

import { SIDEBAR_GROUPS, hiddenEditor, showsSidebar, sidebarCurrent } from "./sidebar-items";

describe("the sidebar", () => {
  it("lights each item on its own path", () => {
    for (const item of SIDEBAR_GROUPS.flatMap((group) => group.items)) expect(sidebarCurrent(item.path), item.path).toBe(item.key);
  });

  it("draws an icon beside every word: the gear for Settings, a game icon for the rest", () => {
    expect(SIDEBAR_GROUPS.flatMap((group) => group.items).filter((item) => !item.icon).map((item) => item.key)).toEqual(["settings"]);
  });

  it("lights the item that owns a pushed screen", () => {
    expect(sidebarCurrent("/deck/abc")).toBe("decks");
    expect(sidebarCurrent("/pool")).toBe("decks");
    expect(sidebarCurrent("/rule/some-id")).toBe("rules");
    expect(sidebarCurrent("/glossary")).toBe("rules");
    expect(sidebarCurrent("/path/s1")).toBe("campaigns");
    // Progression starts from the Campaigns hub.
    expect(sidebarCurrent("/progression/new")).toBe("campaigns");
    expect(sidebarCurrent("/progression/progression-abc")).toBe("campaigns");
    expect(sidebarCurrent("/briefing/s1/passage-through-mirkwood")).toBe("campaigns");
    expect(sidebarCurrent("/standalone/briefing/passage-through-mirkwood")).toBe("scenarios");
    expect(sidebarCurrent("/standalone/briefing/passage-through-mirkwood", true)).toBe("campaigns");
    expect(sidebarCurrent("/decks", true)).toBe("decks");
    expect(sidebarCurrent("/standalone/outcome/g1")).toBe("scenarios");
    expect(sidebarCurrent("/card/01001")).toBe("cards");
    expect(sidebarCurrent("/feats/stone")).toBe("feats");
    expect(sidebarCurrent("/settings/look")).toBe("settings");
    expect(sidebarCurrent("/online/public")).toBe("online");
    expect(sidebarCurrent("/nowhere")).toBeNull();
  });

  it("leaves the tables and the fixture routes the whole window", () => {
    for (const path of ["/table/s1", "/standalone/table/g1", "/online/table/abc", "/e2e/duo", "/e2e/update"]) expect(showsSidebar(path), path).toBe(false);
    for (const path of ["/", "/online/tables", "/online/abc", "/settings", "/standalone/outcome/g1"]) expect(showsSidebar(path), path).toBe(true);
  });

  it("finds a deck editor only where it is hidden", () => {
    expect(hiddenEditor(["(tabs)", "deck/[id]"])).toBe(-1);
    expect(hiddenEditor(["(tabs)", "deck/[id]", "card/[code]"])).toBe(-1);
    expect(hiddenEditor(["(tabs)", "deck/[id]", "pool", "card/[code]"])).toBe(1);
  });
});
