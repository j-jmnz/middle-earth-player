// The words of the invite section and the card a pasted link shows: one sentence with the host, the scenario and the difficulty, then the link.
import { describe, expect, it } from "vitest";

import { inviteCard, inviteMessage, inviteSentence, satBody, satTitle } from "./words";
import { wordsNow } from "../../../ui/words";

describe("the invite's message", () => {
  it("is one sentence with the host, the scenario and the difficulty, then the link on its own line", () => {
    const sentence = inviteSentence("Frodo", "Passage Through Mirkwood", "Normal", wordsNow());
    expect(sentence).toBe("Frodo invites you to play Passage Through Mirkwood on Normal difficulty in Middle-Earth Player.");
    expect(sentence.match(/\./g)).toHaveLength(1);
    expect(inviteMessage("Frodo", "Passage Through Mirkwood", "Normal", "https://ringsplayer.app/online/abc", wordsNow())).toBe(`${sentence}\nhttps://ringsplayer.app/online/abc`);
  });

  it("gives the card of a pasted link a title and a description that name no table", () => {
    expect(inviteCard().title).toBe("You are invited to a table");
    expect(inviteCard().text.length).toBeGreaterThan(0);
  });
});

describe("the sat-down notice's words", () => {
  it("names the player and the scenario", () => {
    expect(satTitle("Sam", wordsNow())).toBe("Sam sat down");
    expect(satBody("Sam", "Passage Through Mirkwood", wordsNow())).toBe("Sam sat down at your Passage Through Mirkwood table.");
  });
});

describe("the line under the sat-down switch", () => {
  it("says that Back leaves the table open, and whether the app tells the host", () => {
    for (const line of [wordsNow().onInSatBackOn, wordsNow().onInSatBackOff]) expect(line.startsWith("Back leaves the table open.")).toBe(true);
    expect(wordsNow().onInSatBackOn).toContain("tells you when a player sits down");
    expect(wordsNow().onInSatBackOff).toContain("does not tell you");
  });
});

describe("the table code's words", () => {
  it("name the control the other player types the code in by its own title", () => {
    expect(wordsNow().onInCodeNote).toContain(wordsNow().onInJoinTitle);
  });
});
