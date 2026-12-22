import { describe, expect, it } from "vitest";

import { hubItems, picturesPlace, searchHub, type HubItemsInput } from "./hub-items";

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

  it("heads the list with the Online tables section only where online play is live", () => {
    expect(shape(hubItems(input({ online: true })))[0]).toBe("online");
    expect(shape(hubItems(input({ online: true })))[1]).toBe("search");
    expect(shape(hubItems(input())).includes("online")).toBe(false);
  });

  it("puts the search first on a small phone, and Collapse all on the first group heading's line", () => {
    const boxes = input().boxes.map(({ box, playable }) => ({ box: { ...box, group: "cycle" }, playable }));
    const small = (over: Partial<HubItemsInput> = {}) => hubItems(input({ boxes, groups: [{ id: "cycle", title: "Cycles" }], small: true, online: true, ...over }));
    expect(shape(small()).slice(0, 4)).toEqual(["search", "online", "group", "box"]);
    expect(small()[2]).toMatchObject({ type: "group", foldAll: true });
    // With no heading to share, Collapse all keeps its own line; a search and a list of one fold have none.
    expect(shape(small({ groups: [] })).slice(0, 3)).toEqual(["search", "online", "fold-all"]);
    expect(shape(small({ searching: true })).slice(0, 3)).toEqual(["search", "group", "box"]);
    expect(small({ searching: true })[1]).not.toHaveProperty("foldAll");
    expect(small({ boxes: boxes.slice(0, 1), waiting: 0 })[2]).not.toHaveProperty("foldAll");
  });

  it("leaves the search out where the head row holds it", () => {
    expect(shape(hubItems(input({ search: false, source: true, waiting: 0 })))[0]).toBe("source");
    expect(shape(hubItems(input({ search: false, online: true }))).includes("search")).toBe(false);
  });

  it("adds the Source control under the search, and no panel or control by default", () => {
    expect(shape(hubItems(input({ source: true, waiting: 0 })))[1]).toBe("source");
    expect(shape(hubItems(input())).filter((word) => word === "source" || word === "publisher")).toEqual([]);
  });

  describe("the Fan-made side", () => {
    const boxes = [
      { box: { id: "a1", name: "A one", group: "cycle", publisher: "alep" }, playable: entries(["x"]) },
      { box: { id: "a2", name: "A two", group: "cycle", publisher: "alep" }, playable: entries(["y", "z"]) },
      { box: { id: "b1", name: "B one", group: "cycle", publisher: "other" }, playable: entries(["w"]) },
    ];
    const groups = [{ id: "cycle", title: "Cycles" }];
    const sources = (...ids: string[]) => ids.map((id) => ({ id, waiting: 0 }));
    const open = (over: Partial<HubItemsInput> = {}) => hubItems(input({ boxes, groups, publishers: sources("alep", "other", "empty"), waiting: 0, folded: () => false, ...over }));

    it("is one fold for each source, with its line, its pictures' two places and its boxes inside, and no group heading or Collapse all", () => {
      expect(shape(open())).toEqual(["search", "publisher", "notice", "pictures", "box", "tiles:x", "box", "tiles:y", "tiles:z", "pictures", "publisher", "notice", "pictures", "box", "tiles:w", "pictures", "publisher", "notice", "pictures", "pictures"]);
      expect(open().flatMap((item) => (item.type === "pictures" ? [`${item.publisher}:${item.place}`] : [])).slice(0, 2)).toEqual(["alep:top", "alep:bottom"]);
      expect(open()[1]).toMatchObject({ id: "publisher-alep", count: 3, folded: false });
    });

    it("starts the first source open and the others folded, and a folded source is its header alone", () => {
      const items = open({ folded: (_id, defaultFolded = false) => defaultFolded });
      expect(shape(items)).toEqual(["search", "publisher", "notice", "pictures", "box", "tiles:x", "box", "tiles:y", "tiles:z", "pictures", "publisher", "publisher"]);
      expect(items.flatMap((item) => (item.type === "publisher" ? [item.defaultFolded] : []))).toEqual([false, true, true]);
    });

    it("folds a box only when its source has several", () => {
      const plain = open().flatMap((item) => (item.type === "box" ? [`${item.boxId}:${item.plain}`] : []));
      expect(plain).toEqual(["a1:false", "a2:false", "b1:true"]);
      // The only box of a source shows its tiles whatever its stored fold says.
      expect(shape(open({ publishers: sources("other"), folded: (id) => id === "box-b1" }))).toEqual(["search", "publisher", "notice", "pictures", "box", "tiles:w", "pictures"]);
    });

    it("puts a source's Coming later inside its fold, folded until the viewer opens it", () => {
      const publishers = [{ id: "alep", waiting: 2 }, { id: "other", waiting: 0 }];
      const folded = open({ publishers, folded: (id, defaultFolded = false) => (id === "publisher-other" ? false : defaultFolded) });
      expect(shape(folded).slice(8, 11)).toEqual(["tiles:z", "coming", "pictures"]);
      expect(folded[9]).toMatchObject({ id: "scenarios-coming-alep", publisher: "alep", count: 2, folded: true, defaultFolded: true });
      expect(shape(open({ publishers })).slice(9, 12)).toEqual(["coming", "locked", "pictures"]);
    });

    it("keeps, under a search, only the sources that keep a box or a waiting scenario, open and without their pictures", () => {
      const kept = open({ boxes: boxes.slice(2), publishers: [{ id: "alep", waiting: 1 }, { id: "other", waiting: 0 }, { id: "empty", waiting: 0 }], searching: true, folded: () => true });
      expect(shape(kept)).toEqual(["search", "publisher", "notice", "coming", "locked", "publisher", "notice", "box", "tiles:w"]);
      // A source that keeps only waiting scenarios says no count of playable ones.
      expect(kept[1]).toMatchObject({ publisher: "alep" });
      expect(kept[1]).not.toHaveProperty("count", 0);
      expect(kept[1]).toHaveProperty("count", undefined);
      expect(shape(open({ boxes: [], searching: true }))).toEqual(["search", "empty"]);
    });

    it("gives every item its own key", () => {
      const ids = open({ publishers: [{ id: "alep", waiting: 2 }, { id: "other", waiting: 1 }] }).map((item) => item.id);
      expect(new Set(ids).size).toBe(ids.length);
    });

    it("places the Card pictures row over the boxes while pictures are to come or a download runs, else under them", () => {
      expect([picturesPlace(3, false), picturesPlace(0, true), picturesPlace(0, false)]).toEqual(["top", "top", "bottom"]);
    });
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

  it("finds a box by its source's names (`find`), alone or with a word of a scenario", () => {
    const boxes = [{ box: { id: "oaths", name: "Oaths", find: "ALeP A Long-extended Party" }, playable: entries(["a", "e"]) }];
    const by = (text: string) => searchHub(boxes, [], text, (id) => names[id] ?? id).boxes.map(({ playable }) => playable.map((entry) => entry.id).join(""));
    expect([by("alep"), by("party gollum"), by("core")]).toEqual([["ae"], ["e"], []]);
  });

  it("opens every fold, leaves Collapse all out and says when nothing matches", () => {
    const found = search("gollum");
    expect(shape(hubItems(input({ boxes: found.boxes, waiting: found.waiting.length, searching: true, folded: () => true })))).toEqual(["search", "box", "tiles:e"]);
    expect(shape(hubItems(input({ boxes: [], waiting: 0, searching: true })))).toEqual(["search", "empty"]);
    expect(shape(hubItems(input({ boxes: [], waiting: 0 })))).toEqual(["search"]);
  });
});
