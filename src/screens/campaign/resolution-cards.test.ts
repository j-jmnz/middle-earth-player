import { describe, expect, it } from "vitest";

import { settledCodes, type ResolutionTile, type ResolutionView } from "../../campaign/resolution-view.ts";
import { lineText } from "./log-facts.ts";
import { linkedSentence, tileSides } from "./resolution-cards.ts";

const nameOf = (code: string) => ({ m: "Mendor", ms: "Mendor's Support", u: "Ungoliant's Swarm", r: "Tireless Ranger", s: "Sam Gamgee" })[code] ?? code;
const tile = (fields: Partial<ResolutionTile>): ResolutionTile => ({ optionId: "o", code: "r", name: "Tireless Ranger", hero: null, label: "Tireless Ranger", ...fields });
const settled = (fields: Partial<Extract<ResolutionView, { kind: "settled" }>>): Extract<ResolutionView, { kind: "settled" }> => ({ kind: "settled", earned: [], fallen: [], captives: [], ...fields });

describe("the sides a choice tile opens (issue #358)", () => {
  it("opens a boon on a hero with the hero after it, a card alone, and nothing for a log line", () => {
    expect(tileSides(tile({ hero: "Sam Gamgee", heroCode: "s" }))).toEqual([{ code: "r", side: "A" }, { code: "s", side: "A" }]);
    expect(tileSides(tile({}))).toEqual([{ code: "r", side: "A" }]);
    expect(tileSides(tile({ code: null, wide: true }))).toBeNull();
  });
});

describe("the settled sentence's card names", () => {
  it("names each earned card and the hero it goes on once, then the other cards the sentence and its notes name", () => {
    expect(settledCodes(settled({ earned: [{ code: "r", hero: "s", seat: 0 }, { code: "ms", hero: null, seat: 0 }, { code: "ms", hero: null, seat: 1 }], fallen: ["m"] }))).toEqual(["r", "s", "ms", "m"]);
    expect(settledCodes(settled({ captives: ["s"], prisoner: "m", treasures: ["u"], poolAdded: ["x"], carried: [{ code: "y", eachPlayer: true }], notes: ["Sam Gamgee is removed from the campaign log."], noteCodes: ["s", "z"] }))).toEqual(["s", "m", "u", "x", "y", "z"]);
  });

  it("links whole names, the longest first, and keeps the words between them", () => {
    const sentence = "Confirming records 2 copies of Mendor's Support and the burden Ungoliant's Swarm in the campaign. Mendor is recorded as fallen.";
    const line = linkedSentence(sentence, ["m", "ms", "u"], nameOf);
    expect(lineText(line)).toBe(sentence);
    expect(line.filter((segment) => segment.code).map((segment) => [segment.text, segment.code])).toEqual([
      ["Mendor's Support", "ms"],
      ["Ungoliant's Swarm", "u"],
      ["Mendor", "m"],
    ]);
  });

  it("links no name inside a longer word, and none the catalog lacks", () => {
    expect(linkedSentence("Samwise and Sam Gamgee", ["s", "x"], nameOf)).toEqual([{ text: "Samwise and " }, { text: "Sam Gamgee", code: "s" }]);
    expect(linkedSentence("Mendorian, xMendor and Mendor.", ["m"], nameOf)).toEqual([{ text: "Mendorian, xMendor and " }, { text: "Mendor", code: "m" }, { text: "." }]);
    expect(linkedSentence("Nothing", [], nameOf)).toEqual([{ text: "Nothing" }]);
  });
});
