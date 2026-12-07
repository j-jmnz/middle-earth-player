// The Storage page's rows (rows.ts): the state a row shows, its words, its one main button, the split of the total, and the snapshot the hook compares.
import { describe, expect, it } from "vitest";

import { barShows, DECKS_ROW, decodeCounted, encodeCounted, groupCampaigns, groupsOf, keepOf, mainAction, NOTHING_COUNTED, partWords, rowPercent, rowState, shareWidths, sizeLine, stateLabel, type RowCount } from "./rows";

const MB = 1024 * 1024;
const row = (held: number, total: number, wanted = 0): RowCount => ({ id: "x", held, total, heldBytes: held * MB, totalBytes: total * MB, wanted });
const idle = { busy: false, everything: false, keep: "none" as const };

describe("a row's state", () => {
  it("is ready when every file is here, whatever the queue does", () => {
    expect(rowState(row(156, 156), { busy: true, everything: true, keep: "stopped" })).toBe("ready");
    expect(rowState(row(0, 0), idle)).toBe("none");
    expect(rowState(row(0, 0), { busy: false, everything: true, keep: "none" })).toBe("none");
  });

  it("is downloading while the queue works on a group that still lacks files, or on everything", () => {
    expect(rowState(row(61, 156, 95), { busy: true, everything: false, keep: "kept" })).toBe("downloading");
    expect(rowState(row(0, 156), { busy: true, everything: true, keep: "none" })).toBe("downloading");
  });

  it("is not downloading for another group's work: a campaign whose first scenarios are here waits for Download", () => {
    expect(rowState(row(20, 156, 0), { busy: true, everything: false, keep: "kept" })).toBe("partly");
    expect(rowState(row(20, 156), { busy: true, everything: false, keep: "none" })).toBe("partly");
  });

  it("is partly downloaded while some files are here and nothing more is wanted, and not downloaded only when none is", () => {
    expect(rowState(row(1, 156), idle)).toBe("partly");
    expect(rowState(row(0, 156), idle)).toBe("none");
    expect(rowState(row(0, 156, 0), { busy: false, everything: false, keep: "kept" })).toBe("none");
  });

  it("is paused when the player stopped it, or when it is wanted and the queue is not working", () => {
    expect(rowState(row(61, 156, 95), { busy: true, everything: false, keep: "stopped" })).toBe("paused");
    expect(rowState(row(61, 156, 95), { busy: false, everything: false, keep: "kept" })).toBe("paused");
    expect(rowState(row(61, 156), { busy: false, everything: true, keep: "none" })).toBe("paused");
  });
});

describe("a row's words", () => {
  it("labels the five states", () => {
    expect(stateLabel("ready", 100)).toBe("Ready offline");
    expect(stateLabel("downloading", 39)).toBe("Downloading 39%");
    expect(stateLabel("paused", 39)).toBe("Paused");
    expect(stateLabel("partly", 12)).toBe("Partly downloaded");
    expect(stateLabel("none", 0)).toBe("Not downloaded");
  });

  it("counts the percent by size, and by files while the sizes are not known", () => {
    expect(rowPercent(row(61, 156))).toBe(39);
    expect(rowPercent({ ...row(1, 4), heldBytes: 0, totalBytes: 0 })).toBe(25);
    expect(rowPercent(row(0, 0))).toBe(0);
  });

  it("says the size when ready, the download when nothing is here, else the part, and nothing without sizes", () => {
    expect(sizeLine(row(148, 148), "ready")).toBe("148 MB");
    expect(sizeLine(row(0, 171), "none")).toBe("171 MB to download");
    expect(sizeLine(row(61, 156), "downloading")).toBe("61 of 156 MB");
    expect(sizeLine({ ...row(1, 4), heldBytes: 0, totalBytes: 0 }, "none")).toBe("");
    // A row with no Download says why in place of "to download", and after the part that is here.
    expect(sizeLine(row(0, 171), "none", "Not in Official. Change Which pictures to get these.")).toBe("Not in Official. Change Which pictures to get these.");
    expect(sizeLine(row(61, 156), "paused", "No fan-made set is on in the Collection")).toBe("61 of 156 MB · No fan-made set is on in the Collection");
    expect(sizeLine(row(148, 148), "ready", "No fan-made set is on in the Collection")).toBe("148 MB");
  });

  it("says a part with its unit once", () => {
    expect(partWords(61 * MB, 156 * MB)).toBe("61 of 156 MB");
    expect(partWords(400 * MB, 1228.8 * MB)).toBe("0.4 of 1.2 GB");
    expect(partWords(1000, 5000)).toBe("Under 1 MB");
  });

  it("shows a bar on a row that is started and not complete", () => {
    expect(barShows(row(61, 156), "paused")).toBe(true);
    expect(barShows(row(0, 156), "downloading")).toBe(true);
    expect(barShows(row(20, 156), "partly")).toBe(true);
    expect(barShows(row(0, 156), "none")).toBe(false);
    expect(barShows(row(156, 156), "ready")).toBe(false);
  });
});

describe("a row's main button", () => {
  it("is named for the state", () => {
    expect(mainAction("none", false)).toEqual({ label: "Download", does: "start" });
    expect(mainAction("downloading", false)).toEqual({ label: "Pause", does: "stop" });
    expect(mainAction("partly", false)).toEqual({ label: "Download", does: "start" });
    expect(mainAction("paused", false)).toEqual({ label: "Resume", does: "resume" });
    expect(mainAction("ready", false)).toBeNull();
  });

  it("is not there while Download everything is on: a row cannot be paused apart from it", () => {
    expect(mainAction("downloading", true)).toBeNull();
    expect(mainAction("paused", true)).toBeNull();
  });
});

describe("a row's groups", () => {
  const entries = [{ id: "deck:1", on: false }, { id: "deck:2", on: true }, { id: "music", on: false }, { id: "campaign:c", on: true }];

  it("stands for every deck's group on the decks' row, and for its own group otherwise", () => {
    expect(groupsOf(DECKS_ROW, entries)).toEqual(["deck:1", "deck:2"]);
    expect(groupsOf("music", entries)).toEqual(["music"]);
  });

  it("is kept while a group of it is wanted, stopped when none is, none without a group", () => {
    expect(keepOf(DECKS_ROW, entries)).toBe("kept");
    expect(keepOf(DECKS_ROW, [{ id: "deck:1", on: false }])).toBe("stopped");
    expect(keepOf("music", entries)).toBe("stopped");
    expect(keepOf("campaign:c", entries)).toBe("kept");
    expect(keepOf("booklets", entries)).toBe("none");
  });
});

describe("the total", () => {
  it("splits the bar in whole percents that add to 100, and never hides a kind that is here", () => {
    expect(shareWidths({ pictures: 232, music: 52, booklets: 22 })).toEqual({ pictures: 76, music: 17, booklets: 7 });
    expect(shareWidths({ pictures: 100000, music: 1, booklets: 0 })).toEqual({ pictures: 99, music: 1, booklets: 0 });
    expect(shareWidths({ pictures: 0, music: 0, booklets: 0 })).toEqual({ pictures: 0, music: 0, booklets: 0 });
    expect(shareWidths({ pictures: 0, music: 5, booklets: 0 })).toEqual({ pictures: 0, music: 100, booklets: 0 });
  });

  it("gives a tiny share its 1 and takes it from the widest kind, so the widths still add to 100", () => {
    // A few pictures beside the music: the pictures keep a point the music gives up.
    expect(shareWidths({ pictures: 1, music: 100000, booklets: 0 })).toEqual({ pictures: 1, music: 99, booklets: 0 });
    expect(shareWidths({ pictures: 1, music: 100000, booklets: 1 })).toEqual({ pictures: 1, music: 98, booklets: 1 });
    // Two halves that both round up.
    expect(shareWidths({ pictures: 0, music: 1, booklets: 199 })).toEqual({ pictures: 0, music: 1, booklets: 99 });
    expect(shareWidths({ pictures: 1, music: 1, booklets: 1 })).toEqual({ pictures: 34, music: 33, booklets: 33 });
    for (const shares of [{ pictures: 7, music: 13, booklets: 977 }, { pictures: 333, music: 333, booklets: 334 }, { pictures: 5, music: 995, booklets: 0 }]) {
      const widths = shareWidths(shares);
      expect(widths.pictures + widths.music + widths.booklets).toBe(100);
    }
  });

  it("reads back the snapshot it wrote", () => {
    const rows = [row(1, 2, 1), { ...row(3, 3), id: "decks" }];
    const shares = { pictures: 10, music: 20, booklets: 30 };
    expect(decodeCounted(encodeCounted(rows, shares))).toEqual({ rows, shares, groups: {} });
    expect(decodeCounted(NOTHING_COUNTED)).toEqual({ rows: [], shares: { pictures: 0, music: 0, booklets: 0 }, groups: {} });
    expect(decodeCounted(encodeCounted(rows, shares, { official: 5, alep: 7 })).groups).toEqual({ official: 5, alep: 7 });
  });
});

describe("the campaign groups", () => {
  const named = (id: string): RowCount => ({ ...row(1, 2), id });
  const origins: Record<string, string> = { fan1: "alep", fan2: "alep", fan3: "other" };

  it("splits official campaigns from each publisher's, keeping each group's order", () => {
    const groups = groupCampaigns([named("core"), named("fan1"), named("rd"), named("fan3"), named("fan2")], (id) => origins[id] ?? null);
    expect(groups.official.map((each) => each.id)).toEqual(["core", "rd"]);
    expect(groups.fanMade.map((each) => [each.publisher, each.rows.map((one) => one.id)])).toEqual([["alep", ["fan1", "fan2"]], ["other", ["fan3"]]]);
  });

  it("has no fan-made group while no campaign has a publisher", () => {
    expect(groupCampaigns([named("core")], () => null)).toEqual({ official: [named("core")], fanMade: [] });
  });

  it("takes a campaign's Download away while it is not offered", () => {
    expect(mainAction("none", false, false)).toBeNull();
    expect(mainAction("paused", false, false)).toBeNull();
    expect(mainAction("none", false)).toEqual({ label: "Download", does: "start" });
  });
});
