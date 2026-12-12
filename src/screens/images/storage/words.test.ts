// The words the Storage pages share (storage/words.ts): the Remove question, which names what goes and the space it frees, what a screen reader hears for each button, and a group's size line.
import { describe, expect, it } from "vitest";

import { TABLES } from "../../../ui/words";
import { actionLabel, groupName, groupRemove, groupSizeLine, publisherNames, removeAsk, removeLabels } from "./words";

const MB = 1024 * 1024;
const held = (megabytes: number) => ({ bytes: megabytes * MB, held: true });

describe("the Storage words", () => {
  it("asks before a Remove with what goes, the space it frees, what stays and that it comes back", () => {
    expect(removeAsk({ kind: "campaign", name: "The Two Towers" }, held(61), false)).toBe("Remove the pictures of The Two Towers? This frees 61 MB. Your games and decks stay. You can download the pictures again.");
    // The decks' row has no Download: its pictures come back with the decks.
    expect(removeAsk({ kind: "decks" }, held(23), false)).toBe("Remove the pictures of your deck cards? This frees 23 MB. Your games and decks stay. They come back when you open or save a deck, unless you chose Only when I ask.");
    expect(removeAsk({ kind: "music" }, held(52), false)).toBe("Remove the music? This frees 52 MB. Your games and decks stay. You can download the music again.");
    expect(removeAsk({ kind: "booklets" }, held(22), false)).toBe("Remove the rules booklets? This frees 22 MB. Your games and decks stay. You can download the booklets again.");
    expect(removeAsk({ kind: "all" }, held(306), false)).toBe("Remove all downloads? This frees 306 MB. Your games, decks and settings stay. You can download them again.");
  });

  it("says a small size inside the sentence in lower case", () => {
    expect(removeAsk({ kind: "music" }, { bytes: 1000, held: true }, false)).toBe("Remove the music? This frees under 1 MB. Your games and decks stay. You can download the music again.");
  });

  it("says why a Remove frees no space, and what it still does", () => {
    // Every file of the group is another kept download's too.
    expect(removeAsk({ kind: "campaign", name: "The Two Towers" }, { bytes: 0, held: true }, false)).toBe(
      "Remove the pictures of The Two Towers? Other downloads share these files, so they stay and nothing is freed. This only stops the download. Your games and decks stay.",
    );
    // A group that was started and holds nothing yet.
    expect(removeAsk({ kind: "music" }, { bytes: 0, held: false }, true)).toBe(
      "Remove the music? None of these files are on this device, so nothing is freed. This only stops the download. Your games and decks stay. This also stops Download everything.",
    );
  });

  it("adds that a Remove stops Download everything while that is on", () => {
    expect(removeAsk({ kind: "music" }, held(52), true)).toBe("Remove the music? This frees 52 MB. Your games and decks stay. You can download the music again. This also stops Download everything.");
  });

  it("names the thing in what a screen reader hears for each button", () => {
    expect(actionLabel("Download", { kind: "campaign", name: "The Two Towers" })).toBe("Download the pictures of The Two Towers");
    expect(actionLabel("Pause", { kind: "music" })).toBe("Pause the download of the music");
    expect(actionLabel("Resume", { kind: "booklets" })).toBe("Resume the download of the rules booklets");
    expect(removeLabels({ kind: "decks" })).toEqual({ confirm: "Remove the pictures of your deck cards from this device", keep: "Keep the pictures of your deck cards" });
  });

  it("says a group's size on this device, and names what its Remove all takes away", () => {
    expect(groupSizeLine(148 * MB)).toBe("148 MB on this device");
    expect(groupSizeLine(0)).toBe("None downloaded");
    expect([groupRemove(TABLES.en, "official"), groupRemove(TABLES.en, "fan-made"), groupName(TABLES.en, "official"), groupName(TABLES.en, "fan-made")]).toEqual(["Remove official", "Remove fan-made", "Official", "Fan-made"]);
    expect(removeAsk({ kind: "group", name: "fan-made" }, { bytes: 61 * MB, held: true }, false)).toBe("Remove the fan-made pictures? This frees 61 MB. Your games and decks stay. You can download the pictures again.");
    expect(removeLabels({ kind: "group", name: "official" }).confirm).toBe("Remove the official pictures from this device");
  });

  it("leaves out a publisher id no publisher declares", () => {
    expect(publisherNames(["alep", "nobody"])).toEqual(["A Long-extended Party"]);
  });

  it("asks in Italian with the thing, the space in Italian and what stays", () => {
    const it = TABLES.it;
    expect(removeAsk({ kind: "campaign", name: "The Two Towers" }, held(61), false, it)).toBe("Rimuovere le immagini di The Two Towers? Libera 61 MB. Le tue partite e i tuoi mazzi restano. Puoi scaricare di nuovo le immagini.");
    expect(removeAsk({ kind: "music" }, { bytes: 1000, held: true }, true, it)).toBe("Rimuovere la musica? Libera meno di 1 MB. Le tue partite e i tuoi mazzi restano. Puoi scaricare di nuovo la musica. Questo ferma anche Tutto subito.");
    expect(groupSizeLine(148 * MB, it)).toBe("148 MB su questo dispositivo");
    // The labels a screen reader hears stay English until the accessibility pass.
    expect(removeLabels({ kind: "decks" }).confirm).toBe("Remove the pictures of your deck cards from this device");
  });
});
