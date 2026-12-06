import { describe, expect, it } from "vitest";

import { alepCards } from "./alep-cards.ts";

const row = (extra: Record<string, string>): Record<string, string> => ({ packName: "ALeP - Children of Eorl", numberInPack: "5", name: "Thruk", type: "Enemy", encounterSet: "Set", unique: "1", threat: "3", keywords: "Surge. Immune.", ...extra });
const raw = (rows: [string, Record<string, string>][]): Parameters<typeof alepCards>[0] => ({ dragnSides: new Map(rows.map(([id, a]) => [id, { a }])), scenarios: [] });

describe("alepCards", () => {
  it("makes a Hall of Beorn card from a DragnCards row: uuid as OctgnGuid, no picture address, stats and keywords", () => {
    const [card] = alepCards(raw([["u-1", row({})]]));
    expect(card).toMatchObject({ Title: "Thruk", CardType: "Enemy", CardSet: "Children of Eorl", Number: 5, IsUnique: true, OctgnGuid: "u-1", EncounterInfo: { EncounterSet: "Set" } });
    expect(card?.Front).toMatchObject({ Stats: { Threat: "3" }, Keywords: ["Surge.", "Immune."], ImagePath: null });
  });

  it("reads the Restricted an attachment prints in its attach line as a keyword, once", () => {
    const attach = row({ type: "Attachment", encounterSet: "", keywords: "", text: "Attach to a Rohan hero. Restricted. Response: After a character leaves play, ready attached hero." });
    expect(alepCards(raw([["u-1", attach]]))[0]?.Front.Keywords).toEqual(["Restricted."]);
    expect(alepCards(raw([["u-1", { ...attach, keywords: "Restricted." }]]))[0]?.Front.Keywords).toEqual(["Restricted."]);
    expect(alepCards(raw([["u-1", { ...attach, text: "Attached hero gets +1 Attack. Restricted." }]]))[0]?.Front.Keywords).toEqual([]);
  });

  it("skips rules cards and rows of another pack", () => {
    expect(alepCards(raw([["a", row({ type: "Rules" })], ["b", row({ packName: "Other" })]]))).toEqual([]);
  });

  it("stops on an unknown type, a missing collector number and a quest card no scenario lists", () => {
    expect(() => alepCards(raw([["a", row({ type: "Cave" })]]))).toThrow("no Hall of Beorn type");
    expect(() => alepCards(raw([["a", row({ numberInPack: "" })]]))).toThrow("collector number");
    expect(() => alepCards(raw([["a", row({ type: "Quest" })]]))).toThrow("no scenario file");
  });
});
