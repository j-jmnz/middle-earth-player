// The words of the invite section and the card a pasted link shows: one sentence with the host, the scenario and the difficulty, then the link.
import { describe, expect, it } from "vitest";

import { CODE_NOTE, INVITE_CARD_TEXT, INVITE_CARD_TITLE, JOIN_TITLE, inviteMessage, inviteSentence, satBody, satTitle } from "./words";

describe("the invite's message", () => {
  it("is one sentence with the host, the scenario and the difficulty, then the link on its own line", () => {
    const sentence = inviteSentence("Frodo", "Passage Through Mirkwood", "Normal");
    expect(sentence).toBe("Frodo invites you to play Passage Through Mirkwood on Normal difficulty in Middle-Earth Player.");
    expect(sentence.match(/\./g)).toHaveLength(1);
    expect(inviteMessage("Frodo", "Passage Through Mirkwood", "Normal", "https://ringsplayer.app/online/abc")).toBe(`${sentence}\nhttps://ringsplayer.app/online/abc`);
  });

  it("gives the card of a pasted link a title and a description that name no table", () => {
    expect(INVITE_CARD_TITLE).toBe("You are invited to a table");
    expect(INVITE_CARD_TEXT.length).toBeGreaterThan(0);
  });
});

describe("the sat-down notice's words", () => {
  it("names the player and the scenario", () => {
    expect(satTitle("Sam")).toBe("Sam sat down");
    expect(satBody("Sam", "Passage Through Mirkwood")).toBe("Sam sat down at your Passage Through Mirkwood table.");
  });
});

describe("the table code's words", () => {
  it("name the control the other player types the code in by its own title", () => {
    expect(CODE_NOTE).toContain(JOIN_TITLE);
  });
});
