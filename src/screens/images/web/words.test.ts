// The words of the web app's picture screens (words.ts): the modes as the first-launch sheet and Storage say them, and the Remove question, which names what goes and the space it frees.
import { describe, expect, it } from "vitest";

import { namesWords } from "../../data/fan-made.ts";
import { TABLES } from "../../../ui/words";
import { publisherNames } from "../storage/words";

import {
  ASK_QUESTION,
  ASK_SENTENCE,
  MODE_LABEL,
  modeShort,
  modeNote,
  needsSetOn,
  noDownloadLine,
  removeAllLine,
  whichShort,
  whichNote,
} from "./words";

const MB = 1024 * 1024;

describe("the picture words", () => {
  it("points the first-launch sheet at Settings, Storage", () => {
    expect(ASK_SENTENCE).toBe("Card pictures are saved on this device so you can play offline. You can change this in Settings, Storage.");
    expect(ASK_QUESTION).toBe("How should they come?");
  });

  it("names the modes long on the sheet and short under What to download, which is the music's and the booklets' row too", () => {
    expect(TABLES.en.modeTitle).toBe("What to download");
    expect(TABLES.en.modeLine).toBe("Files are stored on this device, so you can play offline.");
    expect(MODE_LABEL).toEqual({ play: "Download as I play", everything: "Download everything now", ask: "Only download when I ask" });
    expect(modeShort(TABLES.en)).toEqual({ play: "As I play", everything: "Everything now", ask: "Only when I ask" });
  });

  it("says each mode's note, with everything's size where it is known", () => {
    expect(modeNote("play", null)).toBe("Recommended. A scenario's pictures download when you open it.");
    expect(modeNote("everything", null)).toBe("All pictures, booklets and music. Uses a lot of data.");
    expect(modeNote("everything", 1126 * MB)).toBe("All pictures, booklets and music: 1.1 GB. Uses a lot of data.");
    expect(modeNote("ask", null)).toBe("Uses the least data. A card without a picture shows as text.");
  });

  it("says what Remove all frees and what stays", () => {
    expect(removeAllLine(306 * MB)).toBe("Frees 306 MB. Your games, decks and settings stay.");
    expect(removeAllLine(0)).toBe("Nothing is downloaded on this device.");
  });

});

describe("Which pictures", () => {
  it("names the three answers the same on the sheet and under Which pictures", () => {
    expect(whichShort(TABLES.en)).toEqual({ official: "Official", both: "Both", "fan-made": "Fan-made" });
    expect(whichShort(TABLES.it)).toEqual({ official: "Ufficiali", both: "Entrambe", "fan-made": "Fan-made" });
  });

  it("says each answer's note, with the publisher's name and the size from the data", () => {
    const names = publisherNames(["alep"]);
    expect(names).toEqual(["A Long-extended Party"]);
    expect(whichNote("official", names, 0)).toBe("Official campaigns, cycles and player cards. No fan-made pictures.");
    expect(whichNote("both", names, 40 * MB)).toBe("Official pictures and those of A Long-extended Party: 40 MB more.");
    expect(whichNote("both", names, 0)).toBe("Official pictures and those of A Long-extended Party.");
    expect(whichNote("both", ["A", "B"], 0)).toBe("Official pictures and those of A and B.");
    expect(whichNote("fan-made", names, 0)).toBe("Fan-made pictures, plus the official cards a fan-made scenario or your deck uses.");
  });

  it("offers Open Collection only when no set of the row's publisher is on", () => {
    const on = new Set(["alep"]);
    expect(needsSetOn("alep", "both", new Set())).toBe(true);
    expect(needsSetOn("alep", "fan-made", new Set())).toBe(true);
    expect(needsSetOn("alep", "official", new Set())).toBe(false);
    expect(needsSetOn("alep", "both", on)).toBe(false);
    expect(needsSetOn(null, "both", new Set())).toBe(false);
  });

  it("says why a campaign row has no Download, and nothing while it has one", () => {
    const on = new Set(["alep"]);
    expect(noDownloadLine("alep", "official", on)).toBe("Not in Official. Change Which pictures to get these.");
    expect(noDownloadLine(null, "fan-made", on)).toBe("Only the cards a fan-made scenario or your deck uses.");
    expect(noDownloadLine("alep", "both", new Set())).toBe("No fan-made set is on. Turn one on in the Collection to download these.");
    expect(noDownloadLine("alep", "both", on)).toBeNull();
    expect(noDownloadLine("alep", "fan-made", on)).toBeNull();
    expect(noDownloadLine(null, "official", on)).toBeNull();
  });

  it("joins several names, and leaves out an id no publisher declares", () => {
    expect(namesWords(["A", "B", "C"])).toBe("A, B and C");
    expect(namesWords(["A", "B"])).toBe("A and B");
    expect(publisherNames(["alep", "nobody"])).toEqual(["A Long-extended Party"]);
  });

});
