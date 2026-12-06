import { describe, expect, it } from "vitest";

import { alepKey, englishPictures, englishRules, setOfFolder, slugOfSet } from "./alep.ts";

const uuid = "c2411ac7-6958-4fa5-9713-02db5792c387";
const file = (path: string) => ({ path, id: path });

describe("A Long-extended Party's Drive", () => {
  it("reads a set from its English folder and no other language's", () => {
    expect(setOfFolder("ALeP - Children of Eorl.English")).toBe("Children of Eorl");
    expect(setOfFolder("ALeP - The Mirror of Galadriel 2.English")).toBe("The Mirror of Galadriel 2");
    expect(setOfFolder("ALeP - Children of Eorl.French")).toBeNull();
    expect(setOfFolder("Rules")).toBeNull();
  });

  it("takes the files of the English folders by their uuid and side, and leaves the other languages and the stray nested folder out", () => {
    const listing = [
      file(`ALeP - Children of Eorl.English/001-Ingold----${uuid}.png`),
      file(`ALeP - Children of Eorl.English/0.3-Blood in the Isen 1----be9efa00-c748-45e7-8d81-b5a02e12a909-2.png`),
      file(`ALeP - Children of Eorl.French/001-Ingold----${uuid}.png`),
      file(`ALeP - Blood in the Isen.German/ALeP - The Hobbit.Italian/0.1-Lo Hobbit----0706d315-a313-46e1-bd7a-9c1e16a1db0e-2.png`),
    ];
    const { pictures, unmatched } = englishPictures(listing);
    expect(unmatched).toEqual([]);
    expect(pictures.map((picture) => [alepKey(picture), picture.set, picture.number, picture.name])).toEqual([
      [`be9efa00-c748-45e7-8d81-b5a02e12a909.B`, "Children of Eorl", "0.3", "Blood in the Isen 1"],
      [`${uuid}.A`, "Children of Eorl", "001", "Ingold"],
    ]);
  });

  it("reports an English file with no uuid, and refuses two files for one card side", () => {
    expect(englishPictures([file("ALeP - Children of Eorl.English/notes.txt")]).unmatched).toEqual(["ALeP - Children of Eorl.English/notes.txt"]);
    expect(() => englishPictures([file(`ALeP - A.English/1-X----${uuid}.png`), file(`ALeP - B.English/2-X----${uuid}.png`)])).toThrow("Two English files");
  });

  it("finds each set's English rules PDF and gives it a document id", () => {
    expect(slugOfSet("The Shire s Reckoning")).toBe("the-shire-s-reckoning");
    const rules = englishRules([
      file("ALeP - Children of Eorl.English/Rules.ALeP - Children of Eorl.English.pdf"),
      file("ALeP - Children of Eorl.French/Rules.ALeP - Children of Eorl.French.pdf"),
      file("ALeP - Children of Eorl.English/Other.pdf"),
    ]);
    expect(rules.map((item) => [item.set, item.doc, item.file])).toEqual([["Children of Eorl", "alep-children-of-eorl", "alep-children-of-eorl.pdf"]]);
  });
});
