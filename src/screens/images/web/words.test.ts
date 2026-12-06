// The words of the web app's picture screens (words.ts): the modes as the first-launch sheet and Storage say them, and the Remove question, which names what goes and the space it frees.
import { describe, expect, it } from "vitest";

import { actionLabel, ASK_SENTENCE, MODE_LABEL, MODE_LINE, MODE_SHORT, MODE_TITLE, modeNote, removeAllLine, removeAsk, removeLabels } from "./words";

const MB = 1024 * 1024;
const held = (megabytes: number) => ({ bytes: megabytes * MB, held: true });

describe("the picture words", () => {
  it("points the first-launch sheet at Settings, Storage", () => {
    expect(ASK_SENTENCE).toBe("Card pictures stay on this device, so the app works with no network. How should they come? You can change this in Settings, Storage.");
  });

  it("names the modes long on the sheet and short under What to download, which is the music's and the booklets' row too", () => {
    expect(MODE_TITLE).toBe("What to download");
    expect(MODE_LINE).toBe("Files are stored on this device, so you can play offline.");
    expect(MODE_LABEL).toEqual({ play: "Download as I play", everything: "Download everything now", ask: "Only download when I ask" });
    expect(MODE_SHORT).toEqual({ play: "As I play", everything: "Everything now", ask: "Only when I ask" });
  });

  it("says each mode's note, with everything's size where it is known", () => {
    expect(modeNote("play", null)).toBe("Recommended. A scenario's pictures download when you open it.");
    expect(modeNote("everything", null)).toBe("All pictures, booklets and music. Uses a lot of data.");
    expect(modeNote("everything", 1126 * MB)).toBe("All pictures, booklets and music: 1.1 GB. Uses a lot of data.");
    expect(modeNote("ask", null)).toBe("Uses the least data. A card without a picture shows as text.");
  });

  it("asks before a Remove with what goes, the space it frees, what stays and that it comes back", () => {
    expect(removeAsk({ kind: "campaign", name: "The Two Towers" }, held(61), false)).toBe("Remove the pictures of The Two Towers? This frees 61 MB. Your games and decks stay. You can download the pictures again.");
    // The decks' row has no Download: its pictures come back with the decks.
    expect(removeAsk({ kind: "decks" }, held(23), false)).toBe("Remove the pictures of your deck cards? This frees 23 MB. Your games and decks stay. The pictures download again when you open or save a deck, unless you chose Only when I ask.");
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
      "Remove the pictures of The Two Towers? Other downloads use these files, so they stay and no space is freed. Remove only stops this download. Your games and decks stay.",
    );
    // A group that was started and holds nothing yet.
    expect(removeAsk({ kind: "music" }, { bytes: 0, held: false }, true)).toBe(
      "Remove the music? None of these files is on this device, so no space is freed. Remove only stops this download. Your games and decks stay. This also stops Download everything.",
    );
  });

  it("adds that a Remove stops Download everything while that is on", () => {
    expect(removeAsk({ kind: "music" }, held(52), true)).toBe("Remove the music? This frees 52 MB. Your games and decks stay. You can download the music again. This also stops Download everything.");
  });

  it("says what Remove all frees and what stays", () => {
    expect(removeAllLine(306 * MB)).toBe("Frees 306 MB. Your games, decks and settings stay.");
    expect(removeAllLine(0)).toBe("Nothing is downloaded on this device.");
  });

  it("names the thing in what a screen reader hears for each button", () => {
    expect(actionLabel("Download", { kind: "campaign", name: "The Two Towers" })).toBe("Download the pictures of The Two Towers");
    expect(actionLabel("Pause", { kind: "music" })).toBe("Pause the download of the music");
    expect(actionLabel("Resume", { kind: "booklets" })).toBe("Resume the download of the rules booklets");
    expect(removeLabels({ kind: "decks" })).toEqual({ confirm: "Remove the pictures of your deck cards from this device", keep: "Keep the pictures of your deck cards" });
  });
});
