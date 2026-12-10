// Rules: emce.achievement-list, emce.achievements-campaign-only, dcce.achievement-list, dcce.achievements-campaign-only (data/rules/entries.json). The Printed lists part's model and words: the printed order, the
// Campaign-only lines apart, a count with no total, a late line left out until its scenario is reached, the lines to tick, and the icons of the booklet's text. No game is played.
import { describe, expect, it } from "vitest";

import { ACHIEVEMENT_BY_ID, achievementsOf } from "../../campaign/achievements/catalogue";
import { BY_HAND_WORDS, doneLine, printedSheet, printedSheets, rowLabel, spokenText, textParts } from "./printed-words";

const none = new Set<string>();

describe("a booklet's sheet", () => {
  it("lists the printed lines in order, the Campaign-only lines apart, and counts what is done with no total", () => {
    const [emce, dcce] = printedSheets(new Set(["ered-mithrin.three-armies", "ered-mithrin.loyal-to-the-end"]), none);
    expect(emce?.list.id).toBe("emce");
    expect(emce?.done).toBe(2);
    expect(dcce?.done).toBe(0);
    expect(doneLine(2)).toBe("As printed in the campaign booklet · 2 done");
    expect(doneLine(0)).not.toMatch(/of|\//);
    const order = achievementsOf("emce").map((one) => one.id);
    const shown = [...(emce?.rows ?? []), ...(emce?.campaignRows ?? [])].map((row) => order.indexOf(row.id));
    expect(shown).toEqual([...shown].sort((a, b) => a - b));
    expect(shown.every((at) => at >= 0)).toBe(true);
    expect(emce?.campaignRows[0]?.name).toBe("Loyal to the End");
    expect(emce?.rows[0]?.name).toBe("See No Evil");
  });

  it("leaves a line that names a late card out until its scenario is reached or the line is held", () => {
    const ids = (held: string[], reached: string[]) => printedSheet({ id: "emce", campaignId: "ered-mithrin", name: "x", seal: "s" }, new Set(held), new Set(reached)).rows.map((row) => row.id);
    expect(ids([], [])).not.toContain("ered-mithrin.slain-by-greed");
    expect(ids([], ["the-kings-quest"])).toContain("ered-mithrin.slain-by-greed");
    expect(ids(["ered-mithrin.slain-by-greed"], [])).toContain("ered-mithrin.slain-by-greed");
    expect(ids([], [])).toContain("ered-mithrin.see-no-evil");
  });

  it("marks the lines the player ticks, and says so in what a screen reader hears", () => {
    const [emce] = printedSheets(none, none);
    const byHand = emce?.rows.find((row) => row.id === "ered-mithrin.the-biggest-loser");
    const auto = emce?.rows.find((row) => row.id === "ered-mithrin.back-to-the-beginning");
    expect(byHand?.byHand).toBe(true);
    expect(auto?.byHand).toBe(false);
    expect(rowLabel(byHand as never)).toContain(BY_HAND_WORDS);
    expect(rowLabel(auto as never)).not.toContain(BY_HAND_WORDS);
    expect(rowLabel({ ...auto!, done: true })).toContain("Done");
  });
});

describe("the icons in the booklet's text", () => {
  it("cuts the text at each icon glyph and speaks it as a word", () => {
    const text = ACHIEVEMENT_BY_ID.get("dream-chaser.come-sail-away")?.text ?? "";
    expect(textParts(text).map((part) => part.kind)).toEqual(["text", "icon", "text"]);
    expect(spokenText(text)).toBe("Find 12 or more Sailing success symbol during a single Sailing test.");
    expect(textParts(ACHIEVEMENT_BY_ID.get("dream-chaser.stay-the-course")?.text ?? "").some((part) => part.kind === "icon" && part.name === "headingRain")).toBe(true);
    expect(textParts("plain")).toEqual([{ kind: "text", text: "plain" }]);
  });
});
