import { describe, expect, it } from "vitest";

import {
  activeFilterCount,
  filterBadge,
  noSetOn,
  applyTypeRequest,
  emptyPoolFilter,
  filterPool,
  heldCodes,
  sortPool,
  filterSheetAnimation,
  packChooserRows,
  packDetail,
  packGroups,
  packsParam,
  packsPick,
  sourceRows,
  toggleSphere,
  startSource,
  poolCountLine,
  poolDetail,
  shownCost,
  traitChooserRows,
  typeRequestWords,
  type PoolCard,
  type PoolFilter,
  type PoolPack,
} from "./filter.ts";

const packs: PoolPack[] = [
  { code: "Core", name: "Core Set", position: 1, cyclePosition: 1 },
  { code: "RevCore", name: "Revised Core", position: 2, cyclePosition: 1 },
  { code: "TBR", name: "The Black Riders", position: 1, cyclePosition: 50 },
  { code: "TRD", name: "The Road Darkens", position: 2, cyclePosition: 50 },
];

// Two collection switches (data/collection.json): one of two packs and one of a pack.
const sets = [
  { id: "core", title: "Core Set (2011)", packs: ["Core", "RevCore"] },
  { id: "lotr", title: "The Lord of the Rings", packs: ["TBR", "TRD"] },
  { id: "solo", title: "Revised", packs: ["RevCore"] },
];

function card(overrides: Partial<PoolCard> & Pick<PoolCard, "code" | "name">): PoolCard {
  return {
    typeCode: "ally",
    sphereCode: "leadership",
    packCode: "Core",
    packCodes: ["Core"],
    traits: null,
    cost: "2",
    threat: null,
    isUnique: false,
    ...overrides,
  };
}

describe("sortPool", () => {
  it("files a tagged printing under its name, after the untagged one", () => {
    const names = sortPool([
      { code: "3", name: "(MotK) Aragorn" },
      { code: "2", name: "Beorn" },
      { code: "1", name: "Aragorn" },
      { code: "4", name: "(MotK) Anborn" },
    ]).map((card) => card.name);
    expect(names).toEqual(["(MotK) Anborn", "Aragorn", "(MotK) Aragorn", "Beorn"]);
  });
});

describe("filterPool", () => {
  const groups = packGroups(sets, packs);
  const rows = [
    card({ code: "01073", name: "Gandalf", sphereCode: "neutral", traits: "Istari.", isUnique: true, packCodes: ["Core", "RevCore"] }),
    card({ code: "141002", name: "Sam Gamgee", typeCode: "hero", packCode: "TBR", packCodes: ["TBR"], traits: "Hobbit." }),
    card({ code: "01057", name: "Unexpected Courage", typeCode: "attachment", sphereCode: "spirit", cost: "5" }),
    card({
      code: "04101",
      name: "Glorfindel",
      typeCode: "hero",
      cost: null,
      threat: 5,
      packCode: "SOM",
      packCodes: ["SOM"],
    }),
    card({ code: "priced", name: "Priced", cost: "3", threat: 5, packCode: "SOM", packCodes: ["SOM"] }),
  ];

  it("filters the loaded rows in memory", () => {
    expect(groups[0]?.label).toBe("Core Set (2011)");
    expect(filterPool(rows, "courage", emptyPoolFilter, groups, new Set(), new Set()).map((row) => row.code)).toEqual(["01057"]);
    expect(
      filterPool(rows, "", { ...emptyPoolFilter, trait: "Hobbit" }, groups, new Set(), new Set()).map((row) => row.code),
    ).toEqual(["141002"]);
    expect(
      filterPool(rows, "", { ...emptyPoolFilter, trait: "Hob" }, groups, new Set(), new Set()),
    ).toEqual([]);
    expect(
      filterPool(rows, "", { ...emptyPoolFilter, pack: { kind: "set", id: "core" } }, groups, new Set(), new Set()).map(
        (row) => row.code,
      ),
    ).toEqual(["01073", "01057"]);
    expect(
      filterPool(rows, "", { ...emptyPoolFilter, unique: true }, groups, new Set(), new Set()).map((row) => row.code),
    ).toEqual(["01073"]);
    expect(
      filterPool(rows, "", { ...emptyPoolFilter, activeText: true }, groups, new Set(["01073", "141002", "04101", "priced"]), new Set()).map((row) => row.code),
    ).toEqual(["01057"]);
  });

  it("keeps a card in any sphere that is on, and every card while none is", () => {
    const codes = (spheres: string[]) => filterPool(rows, "", { ...emptyPoolFilter, spheres }, groups, new Set(), new Set()).map((row) => row.code);
    expect(codes([])).toHaveLength(rows.length);
    expect(codes(["spirit"])).toEqual(["01057"]);
    expect(codes(["spirit", "neutral"])).toEqual(["01073", "01057"]);
    expect(codes(["fellowship"])).toEqual([]);
  });

  it("turns one sphere on or off and leaves the others", () => {
    expect(toggleSphere([], "lore")).toEqual(["lore"]);
    expect(toggleSphere(["lore"], "spirit")).toEqual(["lore", "spirit"]);
    expect(toggleSphere(["lore", "spirit"], "lore")).toEqual(["spirit"]);
  });

  it("shows the cost on the row, or a hero's threat when cost is empty", () => {
    expect(shownCost({ cost: null, threat: 5 })).toBe("5");
    expect(shownCost({ cost: "3", threat: 5 })).toBe("3");
  });

  it("leaves the cost part out of a row for a type that has no cost or threat", () => {
    expect(poolDetail({ typeName: "Contract", sphereName: null, cost: null, threat: null })).not.toMatch(/—/);
    expect(poolDetail({ typeName: "Hero", sphereName: "Tactics", cost: null, threat: 9 })).toMatch(/· 9$/);
  });

  it("keeps the cards inside each stat range, and none without the stat", () => {
    const codes = (stats: PoolFilter["stats"]) => filterPool(rows, "", { ...emptyPoolFilter, stats }, groups, new Set(), new Set()).map((row) => row.code);
    expect(codes({ cost: { min: 3, max: null } })).toEqual(["01057", "priced"]);
    expect(codes({ cost: { min: null, max: 2 } })).toEqual(["01073", "141002"]);
    expect(codes({ threat: { min: 5, max: 5 } })).toEqual(["04101", "priced"]);
    expect(codes({ cost: { min: 3, max: null }, threat: { min: 5, max: null } })).toEqual(["priced"]);
    expect(codes({ cost: { min: null, max: null } })).toHaveLength(rows.length);
  });
});

describe("filter choosers", () => {
  it("lists every switch and its packs (a switch of one pack is that pack), and every trait, without a sticky header", () => {
    const groups = packGroups(sets, packs);
    expect(packChooserRows(groups, null).map((row) => row.key)).toEqual(["any", "set-core", "pack-Core", "pack-RevCore", "set-lotr", "pack-TBR", "pack-TRD", "pack-RevCore"]);
    expect(packDetail({ ...emptyPoolFilter, pack: { kind: "set", id: "lotr" } }, groups)).toBe("The Lord of the Rings");
    expect(packDetail({ ...emptyPoolFilter, pack: { kind: "pack", code: "TRD" } }, groups)).toBe("The Road Darkens");
    expect(traitChooserRows(["Hobbit", "Istari"]).map((row) => row.label)).toEqual(["Any", "Hobbit", "Istari"]);
  });

  it("lists only the packs owned while My collection is on, and no switch with none of them", () => {
    const groups = packGroups(sets, packs);
    expect(packChooserRows(groups, new Set(["TBR", "TRD", "Core"])).map((row) => row.key)).toEqual(["any", "set-core", "pack-RevCore", "pack-RevCore"]);
  });

  it("opens the filter sheet with no animation when reduced motion is on", () => {
    expect(filterSheetAnimation(true)).toBe("none");
    expect(filterSheetAnimation(false)).toBe("fade");
  });
});

describe("My collection", () => {
  const groups = packGroups(sets, packs);
  const rows = [card({ code: "a", name: "Owned" }), card({ code: "b", name: "Not owned" })];

  it("hides the cards outside the collection while on, and none while off", () => {
    expect(filterPool(rows, "", emptyPoolFilter, groups, new Set(), new Set(["b"])).map((row) => row.code)).toEqual(["a"]);
    expect(filterPool(rows, "", { ...emptyPoolFilter, owned: false }, groups, new Set(), new Set(["b"])).map((row) => row.code)).toEqual(["a", "b"]);
  });

  it("is not counted on the Filter button, like the type chips", () => {
    expect(activeFilterCount({ ...emptyPoolFilter, owned: false })).toBe(0);
  });

  it("says whose cards the count is", () => {
    expect(poolCountLine(1048, true, false, 0)).toBe("1,048 cards");
    expect(poolCountLine(642, true, true, 0)).toBe("642 cards in your collection");
    expect(poolCountLine(1048, false, true, 406)).toBe("1,048 cards · 406 you don't own");
    expect(poolCountLine(1, false, true, 0)).toBe("1 card");
  });
});

describe("In deck", () => {
  const groups = packGroups(sets, packs);
  const rows = [card({ code: "a", name: "In the deck" }), card({ code: "b", name: "Not in the deck" }), card({ code: "h", name: "Hero", typeCode: "hero" }), card({ code: "c", name: "Not owned, in the deck" })];
  const held = heldCodes({ heroes: ["h"], cards: [{ code: "a" }, { code: "c" }] });

  it("keeps only the pile's heroes and cards, owned or not", () => {
    expect(filterPool(rows, "", emptyPoolFilter, groups, new Set(), new Set(["c"]), held).map((row) => row.code)).toEqual(["a", "h", "c"]);
  });

  it("still applies the other filters", () => {
    expect(filterPool(rows, "", { ...emptyPoolFilter, typeCode: "hero" }, groups, new Set(), new Set(), held).map((row) => row.code)).toEqual(["h"]);
  });
});

describe("applyTypeRequest", () => {
  it("applies the type, clears the search and the Applied only switch, and keeps the sheet's fields", () => {
    const start = { ...emptyPoolFilter, typeCode: "ally", activeText: true, unique: true };
    expect(applyTypeRequest(start, "hero")).toEqual({ filter: { ...emptyPoolFilter, typeCode: "hero", unique: true }, search: "" });
  });

  it("treats null as All", () => {
    expect(applyTypeRequest({ ...emptyPoolFilter, typeCode: "hero" }, null).filter.typeCode).toBeNull();
  });

  it("says the type", () => {
    const types = [{ code: "hero", name: "Hero" }];
    expect(typeRequestWords(types, "hero")).toBe("Showing hero cards");
    expect(typeRequestWords(types, null)).toBe("Showing all cards");
  });
});

describe("activeFilterCount", () => {
  it("counts each field the sheet sets, not the type the chips show", () => {
    expect(activeFilterCount(emptyPoolFilter)).toBe(0);
    expect(activeFilterCount({ ...emptyPoolFilter, typeCode: "hero" })).toBe(0);
    expect(activeFilterCount({ ...emptyPoolFilter, typeCode: "hero", unique: true, pack: { kind: "pack", code: "Core" } })).toBe(2);
    expect(activeFilterCount({ ...emptyPoolFilter, stats: { attack: { min: 2, max: null }, cost: { min: null, max: null } } })).toBe(1);
    expect(activeFilterCount({ ...emptyPoolFilter, spheres: ["lore", "spirit", "tactics"] })).toBe(1);
  });
  it("counts the type too where the sheet holds it, as on a short window", () => {
    const allies = { ...emptyPoolFilter, typeCode: "ally", unique: true };
    expect(filterBadge(allies, "Official", false)).toBe(1);
    expect(filterBadge(allies, "Official", false, true)).toBe(2);
    expect(filterBadge({ ...emptyPoolFilter, typeCode: null }, "Official", false, true)).toBe(0);
  });
});

describe("the packs a step of a progression opens", () => {
  const groups = packGroups(sets, packs);

  it("go through the route parameter as one pack or as several, and an empty one asks for none", () => {
    expect(packsPick(packsParam(["TRD"]))).toEqual({ kind: "pack", code: "TRD" });
    expect(packsPick(packsParam(["TBR", "TRD"]))).toEqual({ kind: "packs", codes: ["TBR", "TRD"] });
    expect(packsPick(packsParam([]))).toBeNull();
  });

  it("keep the cards any of them prints, and read by the switch that holds them all, else as Cycle", () => {
    const rows = [card({ code: "01001", name: "Aragorn" }), card({ code: "141002", name: "Sam Gamgee", packCode: "TBR", packCodes: ["TBR"] }), card({ code: "142002", name: "Frodo", packCode: "TRD", packCodes: ["TRD"] })];
    const several: PoolFilter = { ...emptyPoolFilter, pack: packsPick("TBR,TRD") };
    expect(filterPool(rows, "", several, groups, new Set(), new Set()).map((row) => row.code).sort()).toEqual(["141002", "142002"]);
    expect(packDetail(several, groups)).toBe("The Lord of the Rings");
    expect(packDetail({ ...emptyPoolFilter, pack: packsPick("CoE,TAP") }, groups)).toBe("Cycle");
  });
});

describe("the Source filter", () => {
  const official = [{ code: "1", name: "Beorn" }, { code: "3", name: "Gimli" }];
  const fan = [{ code: "2", name: "Eorl" }];

  it("opens on Official, and on Both while a fan-made set is on, in the Cards tab and the deck builder alike", () => {
    expect(startSource(false)).toBe("Official");
    expect(startSource(true)).toBe("Both");
  });

  it("lets in each side, or both merged in name order", () => {
    expect(sourceRows("Official", official, fan)).toBe(official);
    expect(sourceRows("Fan-made", official, fan)).toBe(fan);
    // Fan-made lists no official card when no fan-made card is on offer (the deck builder with every set off).
    expect(sourceRows("Fan-made", official, [])).toEqual([]);
    expect(sourceRows("Both", official, fan).map((row) => row.code)).toEqual(["1", "2", "3"]);
    expect(sourceRows("Both", official, [])).toBe(official);
  });

  it("counts a source other than the one the pool opened on", () => {
    expect(activeFilterCount(emptyPoolFilter)).toBe(0);
    expect(activeFilterCount({ ...emptyPoolFilter, source: "Both" })).toBe(1);
    expect(activeFilterCount({ ...emptyPoolFilter, source: "Both" }, "Both")).toBe(0);
  });

  it("leaves the source out of the badge while the Messenger heroes are picked, since the sheet hides it", () => {
    const picked = { ...emptyPoolFilter, source: "Fan-made" as const, spheres: ["tactics"] };
    expect(filterBadge(picked, "Official", false)).toBe(2);
    expect(filterBadge(picked, "Official", true)).toBe(1);
    expect(filterBadge({ ...picked, source: "Both" }, "Both", true)).toBe(1);
  });

  it("lists nothing, with a line and a way to the Collection, in the deck builder on Fan-made with every set off", () => {
    expect(noSetOn(true, "Fan-made", true, new Set())).toBe(true);
    expect(noSetOn(true, "Fan-made", true, new Set(["CoE"]))).toBe(false);
    expect(noSetOn(false, "Fan-made", true, new Set())).toBe(false);
    expect(noSetOn(true, "Both", true, new Set())).toBe(false);
    expect(noSetOn(true, "Fan-made", false, new Set())).toBe(false);
  });

  it("lists a fan-made set as a pack group of its own after the official ones", () => {
    const groups = packGroups([], [], [{ code: "CoE", name: "Children of Eorl", position: 1, cyclePosition: 1 }]);
    expect(groups.map((group) => group.id)).toEqual(["fan-made-CoE"]);
  });
});
