// The invite link and the code a pasted text holds (docs/brief.md, Screens).
import { describe, expect, it } from "vitest";

import { APP_SCHEME, codeOfInvite, inviteAppLink, inviteLink, joinTargetOf } from "./invite.ts";

const CODE = "aB3_-aB3_-aB3_-aB3_-aB";

describe("the invite link", () => {
  it("is the web app's address with the code, and reads back", () => {
    expect(inviteLink("https://ringsplayer.app/", CODE)).toBe(`https://ringsplayer.app/online/${CODE}`);
    expect(codeOfInvite(inviteLink("https://ringsplayer.app", CODE))).toBe(CODE);
  });

  it("is read from a link of any origin, the app's own scheme, a local address, with a query or spaces around it, and from the bare code", () => {
    for (const text of [`https://ringsplayer.app/online/${CODE}?claim=x`, `  middleearthplayer://online/${CODE}  `, `http://localhost:8081/online/${CODE}/`, `/online/${CODE}`, CODE, `https://x.test/online/${CODE}#top`]) expect(codeOfInvite(text)).toBe(CODE);
  });

  it("is not read from a text that is no link or code", () => {
    for (const text of ["", "hello", `https://ringsplayer.app/other/${CODE}`, `https://ringsplayer.app/online/${CODE}x`, "https://ringsplayer.app/online/short", `${CODE} and more`, "a".repeat(400)]) expect(codeOfInvite(text)).toBeNull();
  });

  it("has an app address with the same route as the web link, which the parser reads back", () => {
    expect(APP_SCHEME).toBe("middleearthplayer://");
    expect(inviteAppLink(CODE)).toBe(`middleearthplayer://online/${CODE}`);
    expect(codeOfInvite(inviteAppLink(CODE))).toBe(CODE);
    expect(inviteAppLink(CODE).replace(APP_SCHEME, "https://ringsplayer.app/")).toBe(inviteLink("https://ringsplayer.app", CODE));
  });
});

describe("Join with a code", () => {
  it("takes a link or the long code as a room, and a short code in any form as a short code", () => {
    expect(joinTargetOf(inviteLink("https://ringsplayer.app", CODE))).toEqual({ kind: "room", code: CODE });
    expect(joinTargetOf(CODE)).toEqual({ kind: "room", code: CODE });
    for (const text of ["K7M2QD", "k7m 2qd", "K7M \u00B7 2QD", "k7m-2qd"]) expect(joinTargetOf(text)).toEqual({ kind: "short", code: "K7M2QD" });
  });

  it("takes nothing else", () => {
    for (const text of ["", "hello", "K7M20D", "a".repeat(400), `${CODE} and more`]) expect(joinTargetOf(text)).toBeNull();
  });
});
