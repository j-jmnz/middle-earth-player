// The ban sentence and the chat words (docs/online-chat-duties.md, a statement of reasons): what is closed, until when, why, the moderator's words and the contact address.
import { describe, expect, it } from "vitest";

import { CONTACT_ADDRESS } from "../../account/contact";
import { blockedWords } from "../words";
import { banBlock, banSentence, bannedSentence, reportReasons, rulesLines, unreadBadge, unreadWords } from "./words";
import { wordsNow } from "../../../ui/words";

describe("banSentence", () => {
  it("names the scope, the end, the reason, the moderator's words and the contact", () => {
    const text = banSentence({ scope: "chat", reason: "abuse", text: "Insults at a second table.", until: Date.UTC(2027, 0, 5) });
    expect(text).toBe(`A moderator closed your chat for insults until 5 January 2027 (UTC). Their note: "Insults at a second table." A person made this decision. To ask for a review, write to ${CONTACT_ADDRESS}.`);
  });

  it("says no end for a ban with none, and online play for a play ban", () => {
    const text = banSentence({ scope: "play", reason: "hate", text: "", until: null }, "help@example.test");
    expect(text).toBe("A moderator closed your online play for hateful speech. A person made this decision. To ask for a review, write to help@example.test.");
  });
});

describe("banSentence reads as sentences", () => {
  it("has a subject for every part: what the moderator closed, why, until when, then the note under its own label", () => {
    const text = banSentence({ scope: "play", reason: "abuse", text: "Insults at a table.", until: Date.UTC(2026, 11, 16) });
    expect(text.startsWith("A moderator closed your online play for insults until 16 December 2026 (UTC). Their note: \"Insults at a table.\" ")).toBe(true);
    expect(text).not.toMatch(/\bit\b/i);
  });

  it("leaves the note out when the moderator wrote none", () => {
    expect(banSentence({ scope: "chat", reason: "spam", text: "  ", until: null })).not.toContain("Their note");
  });
});

describe("the chat words", () => {
  it("has a word for each report reason and three lines of rules", () => {
    expect(Object.keys(reportReasons()).sort()).toEqual(["abuse", "hate", "minor", "other", "privacy", "spam", "threat"]);
    expect(rulesLines()).toHaveLength(3);
  });
});

describe("a ban at the ticket", () => {
  it("carries its sentence to the waiting room, and a plain reason keeps the account server's words", () => {
    const ban = { scope: "play", reason: "spam", text: "", until: null } as const;
    expect(bannedSentence(banBlock(ban))).toBe(banSentence(ban));
    expect(blockedWords(banBlock(ban))).toBe(banSentence(ban));
    expect(bannedSentence("no_name")).toBeNull();
    expect(blockedWords("banned")).toMatch(/You cannot play online/);
  });
});

describe("the unread count", () => {
  it("counts up to 9 on the badge, then shows 9+", () => {
    expect(unreadBadge(1, wordsNow())).toBe("1");
    expect(unreadBadge(9, wordsNow())).toBe("9");
    expect(unreadBadge(10, wordsNow())).toBe("9+");
  });

  it("names one message and many", () => {
    expect(unreadWords(1, wordsNow())).toBe("1 new message");
    expect(unreadWords(3, wordsNow())).toBe("3 new messages");
  });
});

describe("the fixed phrases and the free text switch", () => {
  it("say the plan's words, and a phrase line reads as its words", async () => {
    const { chatPhraseWords, lineWords, phrasesOlder, phraseHint, freeWaiting, freeAsked } = await import("./words");
    expect(Object.values(chatPhraseWords())).toEqual(["Good plan", "Wait", "I keep one to defend", "Your call", "Well played", "Thanks"]);
    expect(lineWords({ id: 1, seat: 0, at: 1, say: "wait" })).toBe("Wait");
    expect(lineWords({ id: 2, seat: 0, at: 1, text: "Hello" })).toBe("Hello");
    expect(phraseHint("Gimli", "Wait")).toBe("Gimli said: Wait");
    expect(phrasesOlder("Gimli")).toBe("Gimli's app is out of date, so it cannot show phrases.");
    expect(wordsNow().onChFreeText).toBe("Free text at this table");
    expect(freeWaiting("Gimli")).toContain("Gimli");
    expect(freeAsked("Gimli")).toContain("Gimli");
  });
});
