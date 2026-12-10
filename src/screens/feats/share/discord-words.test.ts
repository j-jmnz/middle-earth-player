// The words of the Discord control (discord-words.ts): each outcome's line, the first-post question's three facts, and the wait of a rate limit.
import { describe, expect, it } from "vitest";

import { FEAT, FEAT_NO_GAME, PRINTED } from "../../../campaign/feats/share/samples.ts";
import { holdsWords, nameWords, postedSaid, removeSaid, waitWords, whereWords } from "./discord-words";

describe("the first post's question", () => {
  it("says where it goes: #feats on the project's server, to everyone who reads it, with no ping", () => {
    expect(whereWords()).toBe("#feats on the Middle-Earth Player Discord server. Everyone who can read that channel sees it. It pings no one.");
  });

  it("names the linked Discord name when the session is Discord's, and the member's own name otherwise", () => {
    expect(nameWords("Frodo")).toBe("Frodo, or your nickname on the server if you set one.");
    expect(nameWords(null)).toBe("Your nickname on the server, or your Discord display name.");
  });

  it("lists what the post holds, by what is shared and the switch", () => {
    expect(holdsWords(FEAT, true)).toBe("The feat, its condition and the day it was earned, the scenario, the heroes and the game, as a picture and fields.");
    expect(holdsWords(FEAT, false)).toBe("The feat, its condition and the day it was earned, as a picture and fields.");
    expect(holdsWords(FEAT_NO_GAME, true)).toBe("The feat, its condition and the day it was earned, as a picture and fields.");
    expect(holdsWords(PRINTED, true)).toBe("The achievement, its printed line, its list and the day it was done, as a picture and fields.");
  });
});

describe("what a post says", () => {
  it("says where it was posted, and when it replaced an earlier post", () => {
    expect(postedSaid({ kind: "posted", replaced: false })).toBe("Posted in #feats.");
    expect(postedSaid({ kind: "posted", replaced: true })).toBe("Posted in #feats. It replaces your earlier post.");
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
