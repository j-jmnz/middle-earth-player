// The words of the web app's picture screens (words.ts): the modes as the first-launch sheet and Storage say them, and the Remove question, which names what goes and the space it frees.
import { describe, expect, it } from "vitest";

import { actionLabel, ASK_SENTENCE, MODE_LABEL, MODE_SHORT, modeNote, removeAllLine, removeAsk, removeLabels } from "./words";

const MB = 1024 * 1024;

describe("the picture words", () => {
  it("points the first-launch sheet at Settings, Storage", () => {
    expect(ASK_SENTENCE).toBe("Card pictures stay on this device, so the app works with no network. How should they come? You can change this in Settings, Storage.");
  });

  it("names the modes long on the sheet and short under Download card pictures", () => {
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
    expect(removeAsk({ kind: "campaign", name: "The Two Towers" }, 61 * MB, false)).toBe("Remove the pictures of The Two Towers? This frees 61 MB. Your games and decks stay. You can download the pictures again.");
    expect(removeAsk({ kind: "decks" }, 23 * MB, false)).toBe("Remove the pictures of your deck cards? This frees 23 MB. Your games and decks stay. You can download the pictures again.");
    expect(removeAsk({ kind: "music" }, 52 * MB, false)).toBe("Remove the music? This frees 52 MB. Your games and decks stay. You can download the music again.");
    expect(removeAsk({ kind: "booklets" }, 22 * MB, false)).toBe("Remove the rules booklets? This frees 22 MB. Your games and decks stay. You can download the booklets again.");
    expect(removeAsk({ kind: "all" }, 306 * MB, false)).toBe("Remove all downloads? This frees 306 MB. Your games, decks and settings stay. You can download them again.");
  });

  it("adds that a Remove stops Download everything while that is on", () => {
    expect(removeAsk({ kind: "music" }, 52 * MB, true)).toBe("Remove the music? This frees 52 MB. Your games and decks stay. You can download the music again. This also stops Download everything.");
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
