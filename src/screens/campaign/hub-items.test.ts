import { describe, expect, it } from "vitest";

import { hubItems, searchHub, type HubItemsInput } from "./hub-items";

const entries = (ids: string[]) => ids.map((id, index) => ({ id, number: index + 1 }));
const input = (over: Partial<HubItemsInput> = {}): HubItemsInput => ({
  boxes: [
    { box: { id: "core", name: "Core" }, playable: entries(["a", "b", "c"]) },
    { box: { id: "cycle", name: "Cycle" }, playable: entries(["d", "e"]) },
  ],
  waiting: 4,
  posters: 0,
  folded: () => false,
  ...over,
});
const shape = (items: ReturnType<typeof hubItems>) => items.map((item) => (item.type === "tiles" ? `tiles:${item.entries.map((entry) => entry.id).join("")}` : item.type));

describe("hubItems", () => {
  it("lists Collapse all, each box with one row per tile on a phone, then Coming later", () => {
    expect(shape(hubItems(input()))).toEqual(["search", "fold-all", "box", "tiles:a", "tiles:b", "tiles:c", "box", "tiles:d", "tiles:e", "coming", "locked"]);
  });

  it("adds the Source control under the search, and no panel or control by default", () => {
    expect(shape(hubItems(input({ source: true, waiting: 0 })))[1]).toBe("source");
    expect(shape(hubItems(input())).filter((word) => word === "source" || word === "publisher")).toEqual([]);
  });

  it("heads each publisher's boxes with its panel, and keeps the panel of a publisher with no playable box", () => {
    const boxes = [
      { box: { id: "a1", name: "A one", group: "cycle", publisher: "alep" }, playable: entries(["x"]) },
      { box: { id: "b1", name: "B one", group: "cycle", publisher: "other" }, playable: entries(["y"]) },
    ];
    const groups = [{ id: "cycle", title: "Cycles" }];
    expect(shape(hubItems(input({ boxes, groups, publishers: ["alep", "other", "empty"], waiting: 0 })))).toEqual(["search", "fold-all", "publisher", "group", "box", "tiles:x", "publisher", "group", "box", "tiles:y", "publisher"]);
    // A search keeps only the panels of the publishers that keep a box.
    expect(shape(hubItems(input({ boxes: boxes.slice(1), groups, publishers: ["alep", "other"], waiting: 0, searching: true })))).toEqual(["search", "publisher", "group", "box", "tiles:y"]);
  });

  it("puts `posters` tiles in each row on a tablet, the last row short", () => {
    expect(shape(hubItems(input({ posters: 2, waiting: 0 })))).toEqual(["search", "fold-all", "box", "tiles:ab", "tiles:c", "box", "tiles:de"]);
  });

  it("marks the first row of each box", () => {
    const rows = hubItems(input()).flatMap((item) => (item.type === "tiles" ? [item.first] : []));
    expect(rows).toEqual([true, false, false, true, false]);
  });

  it("keeps a folded box's header and leaves its tiles out", () => {
    const items = hubItems(input({ folded: (id) => id === "box-core" || id === "scenarios-coming" }));
    expect(shape(items)).toEqual(["search", "fold-all", "box", "box", "tiles:d", "tiles:e", "coming"]);
    expect(items[2]).toMatchObject({ id: "box-core", count: 3, folded: true });
  });

  it("gives every item its own key", () => {
    const ids = hubItems(input({ posters: 2 })).map((item) => item.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("heads each group before its first box, also when a search keeps only some of its boxes (issue #414)", () => {
    const groups = [
      { id: "cycle", title: "Cycles" },
      { id: "saga", title: "Sagas" },
    ];
    const boxes = [
      { box: { id: "core", name: "Core", group: "cycle" }, playable: entries(["a"]) },
      { box: { id: "mirkwood", name: "Mirkwood", group: "cycle" }, playable: entries(["b"]) },
      { box: { id: "hobbit", name: "Hobbit", group: "saga" }, playable: entries(["c"]) },
    ];
    const items = hubItems(input({ boxes, groups, waiting: 0 }));
    expect(shape(items)).toEqual(["search", "fold-all", "group", "box", "tiles:a", "box", "tiles:b", "group", "box", "tiles:c"]);
    expect(items.flatMap((item) => (item.type === "group" ? [`${item.id} ${item.title}`] : []))).toEqual(["group-cycle Cycles", "group-saga Sagas"]);
    expect(shape(hubItems(input({ boxes: boxes.slice(1), groups, waiting: 0, searching: true })))).toEqual(["search", "group", "box", "tiles:b", "group", "box", "tiles:c"]);
  });

  it("offers Collapse all only with two folds or more", () => {
    expect(shape(hubItems(input({ boxes: input().boxes.slice(0, 1), waiting: 0 })))).toEqual(["search", "box", "tiles:a", "tiles:b", "tiles:c"]);
  });
});

describe("searchHub", () => {
  const names: Record<string, string> = { a: "Passage Through Mirkwood", b: "Journey Along the Anduin", c: "Escape from Dol Guldur", d: "The Fate of Númenor", e: "The Hunt for Gollum" };
  const tiles = [
    { id: "x", name: "The Old Forest", caption: "Coming soon · Standalone scenarios · 3", find: "Standalone scenarios" },
    { id: "y", name: "Dream-chaser", caption: "Cycle · 9 scenarios · Coming soon" },
  ];
  const search = (text: string) => searchHub(input().boxes, tiles, text, (id) => names[id] ?? id);
  const kept = (text: string) => search(text).boxes.map(({ box, playable }) => `${box.id}:${playable.map((entry) => entry.id).join("")}`);

  it("keeps everything while the field is empty", () => {
    expect(search("  ")).toMatchObject({ searching: false, boxes: input().boxes, waiting: tiles });
  });

  it("keeps the scenarios whose names hold every word, with their book numbers", () => {
    expect(kept("mirk pass")).toEqual(["core:a"]);
    expect(search("gollum").boxes[0]?.playable).toEqual([{ id: "e", number: 2 }]);
  });

  it("ignores accents and case", () => {
    expect(kept("NUMENOR")).toEqual(["cycle:d"]);
  });

  it("forgives a one-letter slip in a word of five letters or more, also in a name half typed", () => {
    expect(kept("golum")).toEqual(["cycle:e"]);
    expect(kept("mirkwod")).toEqual(["core:a"]);
    expect(kept("anudin")).toEqual(["core:b"]);
    expect(kept("jorney")).toEqual(["core:b"]);
    expect(kept("gul")).toEqual(["core:c"]);
    expect(kept("gol")).toEqual(["cycle:e"]);
    expect(kept("nuemnor")).toEqual(["cycle:d"]);
    expect(kept("fxte")).toEqual([]);
  });

  it("finds a word typed from its middle, and one typed without its apostrophe", () => {
    expect(kept("wood")).toEqual(["core:a"]);
    const helm = (text: string) => searchHub([], [{ name: "Helm\u2019s Deep" }], text, (id) => id).waiting.length;
    expect([helm("helms"), helm("helm deep"), helm("helms dep")]).toEqual([1, 1, 0]);
  });

  it("keeps every scenario of a box whose name holds the words", () => {
    expect(kept("core")).toEqual(["core:abc"]);
  });

  it("keeps a scenario by a word of its box and a word of its name together", () => {
    expect(kept("core mirkwood")).toEqual(["core:a"]);
    expect(kept("cycle mirkwood")).toEqual([]);
  });

  it("keeps the locked tiles whose name or box holds the words, never by the caption's fixed words", () => {
    const waiting = (text: string) => search(text).waiting.map((tile) => tile.id);
    expect(waiting("forest")).toEqual(["x"]);
    expect(waiting("standalone")).toEqual(["x"]);
    expect(waiting("dream")).toEqual(["y"]);
    expect([waiting("min"), waiting("soon"), waiting("coming"), waiting("scenarios 9")]).toEqual([[], [], [], []]);
  });

  it("opens every fold, leaves Collapse all out and says when nothing matches", () => {
    const found = search("gollum");
    expect(shape(hubItems(input({ boxes: found.boxes, waiting: found.waiting.length, searching: true, folded: () => true })))).toEqual(["search", "box", "tiles:e"]);
    expect(shape(hubItems(input({ boxes: [], waiting: 0, searching: true })))).toEqual(["search", "empty"]);
    expect(shape(hubItems(input({ boxes: [], waiting: 0 })))).toEqual(["search"]);
  });
});
