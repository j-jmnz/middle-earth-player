// The words of the Discord control (discord-words.ts): each outcome's line, the first-post question's words, and the wait of a rate limit.
import { describe, expect, it } from "vitest";

import { FEAT } from "../../../campaign/feats/share/samples.ts";
import { TABLES } from "../../../ui/words/index.ts";

import { CHANNEL, SERVER_NAME, nameWords, postedSaid, previewWords, removeSaid, waitWords } from "./discord-words";
import { cardWords } from "./share-words";

const en = TABLES.en;
const italian = TABLES.it;

describe("the first post's question", () => {
  it("asks about the channel, and names who sees the post", () => {
    expect(en.ftConfirmTitle({ channel: CHANNEL })).toBe("Post to #feats?");
    expect(en.ftConfirmPost({ channel: CHANNEL })).toBe("Post to #feats");
    expect(en.ftConfirmLine({ server: SERVER_NAME })).toBe("Everyone on the Middle-Earth Player server can see it. You can remove it later.");
  });

  it("names the linked Discord name when the session is Discord's, and the member's own name otherwise", () => {
    expect(nameWords("Frodo")).toBe("Frodo");
    expect(nameWords(null)).toBe("Your server nickname");
  });

  it("reads the preview as one sentence: the name, the channel and the card, or what the box says while it draws or after it failed", () => {
    const card = cardWords(FEAT, "light", "post");
    expect(previewWords("Frodo", card, "ready")).toBe("Preview: Frodo in #feats, the light post card of The Three Hunters");
    expect(previewWords("Frodo", card, "drawing")).toBe("Preview: Frodo in #feats. Drawing the card.");
    expect(previewWords("Frodo", card, "error")).toBe("Preview: Frodo in #feats. The card could not be drawn here. The post still goes.");
  });
});

describe("what a post says", () => {
  it("says where it was posted, and when it replaced an earlier post", () => {
    expect(postedSaid({ kind: "posted", replaced: false, url: null })).toBe("Posted in #feats.");
    expect(postedSaid({ kind: "posted", replaced: true, url: null })).toBe("Posted in #feats. It replaces your earlier post.");
  });

  it("words every reason", () => {
    const why = (reason: Parameters<typeof postedSaid>[0] extends infer O ? (O extends { why: infer W } ? W : never) : never) => postedSaid({ kind: "refused", why: reason });
    expect(why("not-signed-in")).toMatch(/not signed in.*Settings, Saves/);
    expect(why("no-discord")).toMatch(/No Discord sign-in.*Settings, Saves/);
    expect(why("not-member")).toMatch(/not in the server/);
    expect(why("unavailable")).toBe("The post did not go through. Try again.");
    expect(why("offline")).toBe("No connection. Try again.");
    expect(why("channel-unset")).toMatch(/no feats channel/);
    expect(why("outdated")).toMatch(/Update the app/);
  });

  it("tells a rate-limited player when to try again, in whole minutes", () => {
    expect(postedSaid({ kind: "refused", why: "rate-limited", retryAfter: 750 })).toBe("You posted a lot in the last hour. Try again in 13 minutes.");
    expect(waitWords(30)).toBe("Try again in 1 minute.");
    expect(waitWords(undefined)).toBe("Try again later.");
  });

  it("says a failed remove left the post", () => {
    expect(removeSaid({ kind: "removed" })).toBe("Post removed.");
    expect(removeSaid({ kind: "refused", why: "unavailable" })).toBe("The post could not be removed. It is still there. Try again.");
    expect(removeSaid({ kind: "refused", why: "offline" })).toMatch(/still there/);
  });
});

describe("the words in Italian", () => {
  it("says a post's outcome and its wait in Italian, with the channel name as it is", () => {
    expect(postedSaid({ kind: "posted", replaced: false, url: null }, italian)).toBe("Pubblicato su #feats.");
    expect(postedSaid({ kind: "refused", why: "rate-limited", retryAfter: 750 }, italian)).toBe("Hai pubblicato molto nell'ultima ora. Riprova tra 13 minuti.");
    expect(waitWords(30, italian)).toBe("Riprova tra 1 minuto.");
    expect(removeSaid({ kind: "removed" }, italian)).toBe("Post rimosso.");
    expect(nameWords(null, italian)).toBe("Il tuo nickname sul server");
  });
});

describe("failureWords", () => {
  it("is the failed draw's own message on one line, cut when long, and empty for a value with no words", async () => {
    const { failureWords } = await import("./share-words.ts");
    expect(failureWords(new Error("Value is undefined,\n  expected an Object"))).toBe("Value is undefined, expected an Object");
    expect(failureWords("no surface")).toBe("no surface");
    expect(failureWords(undefined)).toBe("");
    expect(failureWords(new Error("x".repeat(400)))).toHaveLength(160);
  });
});
