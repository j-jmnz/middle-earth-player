// The lists the share to Discord reads (scripts/data/share-lists.ts): the account server's ids and the bot's names are the app's own, so a card the bot draws says what the app's card says.
// `pnpm data check` holds the files equal to a fresh build; this holds the build equal to the catalogues.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import { FEAT_FORMS, HERO_CODES, PRINTED_IDS, SCENARIO_IDS } from "../../accounts/share-ids.generated.ts";
import { FEAT_FAMILIES, FEAT_NAMES, PRINTED_LIST_NAMES, HERO_NAMES, PRINTED_NAMES, SCENARIO_NAMES } from "../../discord/share-names.generated.ts";
import { ACHIEVEMENTS, PRINTED_LISTS } from "../../src/campaign/achievements/catalogue.ts";
import { FEATS, TIERS } from "../../src/campaign/feats/catalogue.ts";
import { isOneGame } from "../../src/screens/feats/share/share-fields.ts";
import { spokenText } from "../../src/screens/feats/printed-words.ts";
import { TIER_WORDS } from "../../src/screens/feats/words.ts";
import { SPOKEN_GLYPHS } from "../data/share-lists.ts";

const DATA = path.resolve(import.meta.dirname, "..", "..", "data");
const heroCodes = readdirSync(path.join(DATA, "cards")).flatMap((file) => (JSON.parse(readFileSync(path.join(DATA, "cards", file), "utf8")) as { code: string; type: string }[]).filter((card) => card.type === "hero").map((card) => card.code));

describe("the share lists", () => {
  it("hold every feat with the app's tier word, condition and form", () => {
    expect(Object.keys(FEAT_FORMS).sort()).toEqual(FEATS.map((feat) => feat.id).sort());
    for (const feat of FEATS) {
      expect(FEAT_FORMS[feat.id], feat.id).toBe(isOneGame(feat) ? "game" : "many");
      expect(FEAT_NAMES[feat.id], feat.id).toEqual([feat.name, feat.description, TIER_WORDS[feat.tier], isOneGame(feat) ? "game" : "many"]);
    }
  });

  it("hold every printed achievement with its list, its seal and the line as the app speaks it", () => {
    expect([...PRINTED_IDS].sort()).toEqual(ACHIEVEMENTS.map((one) => one.id).sort());
    for (const one of ACHIEVEMENTS) {
      const list = PRINTED_LISTS.find((l) => l.id === one.list);
      const name = PRINTED_NAMES[one.id];
      expect([name?.[0], name?.[1], name?.[2], name?.[4]], one.id).toEqual([one.name, spokenText(one.text), list?.name, list?.seal]);
    }
  });

  it("hold the families in the Feats screen's order and the printed lists in the Achievements part's", () => {
    expect(FEAT_FAMILIES).toEqual(TIERS.map((tier) => TIER_WORDS[tier]));
    for (const feat of FEATS) expect(FEAT_FAMILIES, feat.id).toContain(FEAT_NAMES[feat.id]?.[2]);
    expect(PRINTED_LIST_NAMES).toEqual(PRINTED_LISTS.map((list) => list.name));
    for (const one of Object.values(PRINTED_NAMES)) expect(PRINTED_LIST_NAMES).toContain(one[2]);
  });

  it("spell the icon glyphs as the app's words", () => {
    for (const [glyph, word] of Object.entries(SPOKEN_GLYPHS)) expect(spokenText(`a${glyph}b`)).toBe(`a${word}b`);
  });

  it("hold every scenario and every hero of the data, fan-made ones marked", () => {
    expect([...SCENARIO_IDS].sort()).toEqual(readdirSync(path.join(DATA, "scenarios")).map((file) => file.replace(/\.json$/, "")).sort());
    expect([...HERO_CODES].sort()).toEqual([...heroCodes].sort());
    expect(HERO_NAMES["01001"]).toEqual(["Aragorn", false]);
    expect(SCENARIO_NAMES["the-horse-lords-ire"]?.[1]).toBe(true);
    expect(SCENARIO_NAMES["passage-through-mirkwood"]).toEqual(["Passage Through Mirkwood", false]);
    expect(Object.values(HERO_NAMES).filter(([, fanMade]) => fanMade).length).toBeGreaterThan(0);
  });
});
