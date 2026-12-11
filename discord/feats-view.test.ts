// What `/feats` shows (feats-view.ts): the families' counts and order, the latest feat, the achievements by list, the picker's limits and Discord's size limits for the longest lists.
import { describe, expect, it } from "vitest";

import { achievementsEmbed, listOf, pickerRows, summaryButtons, summaryEmbed, type AccountFeats } from "./feats-view.ts";
import { FEAT_FAMILIES, FEAT_NAMES, PRINTED_LIST_NAMES, PRINTED_NAMES } from "./share-names.generated.ts";

const T = Date.UTC(2026, 11, 1);
const ids = Object.keys(FEAT_NAMES);
const everything = (): AccountFeats => ({ feats: ids.map((id, at) => ({ id, earnedAt: T + at })), printed: Object.keys(PRINTED_NAMES).map((id, at) => ({ id, tickedAt: T + at })), lastUpload: T + 99 });
const inFamily = (family: string): string[] => ids.filter((id) => FEAT_NAMES[id]?.[2] === family);
const total = (embed: { title: string; description: string; fields: { name: string; value: string }[] }): number => embed.title.length + embed.description.length + embed.fields.reduce((sum, f) => sum + f.name.length + f.value.length, 0);

describe("the summary", () => {
  it("names the latest feat, each family with its count in the Feats screen's order, and the last upload", () => {
    const slayers = inFamily("Slayer").slice(0, 2);
    const stones = inFamily("Stone").slice(0, 3);
    const account: AccountFeats = { feats: [...slayers.map((id, at) => ({ id, earnedAt: T + at })), ...stones.map((id, at) => ({ id, earnedAt: T - 9000 + at }))], printed: [], lastUpload: T + 5000 };
    const embed = summaryEmbed(account, "Your feats");
    expect(embed.title).toBe("Your feats");
    expect(embed.fields.map((field) => field.name)).toEqual([`Stone · 3 of ${inFamily("Stone").length}`, `Slayer · 2 of ${inFamily("Slayer").length}`]);
    expect(embed.fields[0]?.value).toBe(stones.map((id) => FEAT_NAMES[id]?.[0]).join(", "));
    expect(embed.description).toContain(`Latest: **${FEAT_NAMES[slayers[1] ?? ""]?.[0]}** · Slayer · <t:${Math.floor((T + 1) / 1000)}:D>`);
    expect(embed.description).toContain(`Synced from the app: <t:${Math.floor((T + 5000) / 1000)}:D>`);
  });

  it("shows no total, no percentage and no rank", () => {
    const text = JSON.stringify(summaryEmbed(everything(), "Your feats"));
    expect(text).not.toMatch(/%|rank|percent|total/i);
    expect(summaryEmbed(everything(), "Your feats").fields.every((field) => /^[A-Za-z]+ · \d+ of \d+$/.test(field.name))).toBe(true);
    expect(FEAT_FAMILIES.length).toBeGreaterThan(1);
  });

  it("says so for an account with no feat and leaves out an id the lists do not know", () => {
    const empty = summaryEmbed({ feats: [{ id: "a-feat-of-a-newer-app", earnedAt: T }], printed: [], lastUpload: null }, "Your feats");
    expect(empty.description).toBe("No feats earned yet.\nNot synced from the app yet.");
    expect(empty.fields).toEqual([]);
  });

  it("stays inside Discord's limits with every feat earned", () => {
    const embed = summaryEmbed(everything(), "Your feats");
    expect(total(embed)).toBeLessThanOrEqual(6000);
    expect(embed.fields.length).toBeLessThanOrEqual(25);
    for (const field of embed.fields) {
      expect(field.value.length).toBeLessThanOrEqual(1024);
      expect(field.name.length).toBeLessThanOrEqual(256);
    }
    expect(embed.description.length).toBeLessThanOrEqual(4096);
  });
});

describe("the achievements", () => {
  it("counts each list and names the ticked lines, and says none for a list with none", () => {
    const first = Object.entries(PRINTED_NAMES).filter(([, name]) => name[2] === PRINTED_LIST_NAMES[0]).slice(0, 2);
    const embed = achievementsEmbed({ feats: [], printed: first.map(([id], at) => ({ id, tickedAt: T + at })), lastUpload: null }, "Your achievements");
    expect(embed.fields.map((field) => field.name)).toEqual(PRINTED_LIST_NAMES.map((list, at) => `${list} · ${at === 0 ? 2 : 0} of ${Object.values(PRINTED_NAMES).filter((name) => name[2] === list).length}`));
    expect(embed.fields[0]?.value).not.toBe("None ticked yet.");
    expect(embed.fields[1]?.value).toBe("None ticked yet.");
  });

  it("stays inside Discord's limits with every line ticked", () => {
    const embed = achievementsEmbed(everything(), "Your achievements");
    expect(total(embed)).toBeLessThanOrEqual(6000);
    for (const field of embed.fields) expect(field.value.length).toBeLessThanOrEqual(1024);
  });
});

describe("the buttons and the picker", () => {
  it("disables a button with nothing behind it", () => {
    const [row] = summaryButtons({ feats: [], printed: [], lastUpload: null });
    expect((row?.components as { label: string; disabled?: boolean }[]).map((button) => [button.label, button.disabled === true])).toEqual([["Achievements", true], ["Show one feat", true], ["Show in #feats", true]]);
    const [full] = summaryButtons(everything());
    expect((full?.components as { disabled?: boolean }[]).some((button) => button.disabled)).toBe(false);
  });

  it("makes menus of at most 25 options, newest first, and at most five of them", () => {
    const rows = pickerRows(everything());
    expect(rows.length).toBeLessThanOrEqual(5);
    const options = rows.flatMap((row) => (row.components[0] as { options: { value: string }[] }).options);
    for (const row of rows) expect((row.components[0] as { options: unknown[] }).options.length).toBeLessThanOrEqual(25);
    expect(options.length).toBe(ids.length);
    expect(options[0]?.value).toBe(ids.at(-1));
    expect(pickerRows({ feats: [], printed: [], lastUpload: null })).toEqual([]);
  });
});

describe("a long list", () => {
  it("is cut to the room there is and says how many names it left out", () => {
    const names = Array.from({ length: 30 }, (_, at) => `Feat number ${at}`);
    const cut = listOf(names, 100);
    expect(cut.length).toBeLessThanOrEqual(100);
    expect(cut).toMatch(/, and \d+ more$/);
    expect(cut.startsWith("Feat number 0, Feat number 1")).toBe(true);
    expect(listOf(names.slice(0, 2), 100)).toBe("Feat number 0, Feat number 1");
    expect(listOf(["x".repeat(200), "y"], 50)).toBe("and 2 more");
  });

  it("keeps the whole embed under 6000 characters even when every field is long", () => {
    const wide = { feats: Object.keys(FEAT_NAMES).map((id) => ({ id, earnedAt: T })), printed: [], lastUpload: null };
    expect(total(summaryEmbed(wide, "Your feats"))).toBeLessThanOrEqual(6000);
  });
});
