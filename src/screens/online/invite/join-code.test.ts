// Join with a code: a link or the long code opens the table, a short code is asked of the account server, anything else is no code.
import { describe, expect, it } from "vitest";

import { reply, signedInIo } from "../../account/test-io";
import { joinWith } from "./join-code";
import { joinLimited } from "./words";
import { wordsNow } from "../../../ui/words";

const LONG = "aB3_-aB3_-aB3_-aB3_-aB";

async function ask(text: string, signedIn: boolean, answer?: { status: number; body: unknown; headers?: Record<string, string> }) {
  const calls: string[] = [];
  const io = await signedInIo({ fetch: async (url) => (calls.push(url), reply(answer?.status ?? 200, answer?.body ?? { room: LONG }, answer?.headers)) });
  return { outcome: await joinWith(text, signedIn, io), calls };
}

describe("joinWith", () => {
  it("opens a link or the long code at once, with no ask", async () => {
    for (const text of [LONG, `https://ringsplayer.app/online/${LONG}`]) {
      const { outcome, calls } = await ask(text, false);
      expect(outcome).toEqual({ kind: "open", code: LONG });
      expect(calls).toEqual([]);
    }
  });

  it("asks the account server for a short code in any form, and opens the table it names", async () => {
    for (const text of ["K7M2QD", "k7m 2qd", "K7M · 2QD"]) {
      const { outcome, calls } = await ask(text, true);
      expect(outcome).toEqual({ kind: "open", code: LONG });
      expect(calls).toHaveLength(1);
    }
  });

  it("says to sign in for a short code, and asks nothing", async () => {
    const { outcome, calls } = await ask("K7M2QD", false);
    expect(outcome).toEqual({ kind: "say", line: wordsNow().onInJoinSignIn });
    expect(calls).toEqual([]);
  });

  it("says what a wrong code, the limit and a failed ask come to", async () => {
    expect((await ask("K7M2QD", true, { status: 404, body: { error: "not_found", message: "m" } })).outcome).toEqual({ kind: "say", line: wordsNow().onInJoinNoTable });
    expect((await ask("K7M2QD", true, { status: 429, body: { error: "rate_limited", message: "m" }, headers: { "retry-after": "540" } })).outcome).toEqual({ kind: "say", line: joinLimited(540) });
    expect((await ask("K7M2QD", true, { status: 500, body: { error: "x", message: "m" } })).outcome).toEqual({ kind: "say", line: wordsNow().onInJoinFailed });
  });

  it("says that a text is no code", async () => {
    for (const text of ["hello", "K7M20D", "https://ringsplayer.app/other"]) expect((await ask(text, true)).outcome).toEqual({ kind: "say", line: wordsNow().onInJoinBad });
  });

  it("words the wait in whole minutes", () => {
    expect(joinLimited(30)).toBe("Too many wrong codes. Try again in 1 minute.");
    expect(joinLimited(540)).toBe("Too many wrong codes. Try again in 9 minutes.");
  });
});
