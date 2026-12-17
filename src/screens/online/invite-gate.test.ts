// Which browsers see the invite page before the waiting room (docs/plans/online-multiplayer.md, 9, Invite link).
import { describe, expect, it } from "vitest";

import { showsInvitePage } from "./invite-gate";

const PHONE_BROWSER = { webApp: true, finger: true, compact: true, claimed: false };

describe("the invite page's gate", () => {
  it("shows in a phone's browser: the web build, a finger, the compact width, no sign-in claim", () => {
    expect(showsInvitePage(PHONE_BROWSER)).toBe(true);
  });

  it("is skipped on a desktop browser (a fine pointer), a tablet-wide window, the apps (not the web build) and a sign-in's return", () => {
    expect(showsInvitePage({ ...PHONE_BROWSER, finger: false })).toBe(false);
    expect(showsInvitePage({ ...PHONE_BROWSER, compact: false })).toBe(false);
    expect(showsInvitePage({ ...PHONE_BROWSER, webApp: false })).toBe(false);
    expect(showsInvitePage({ ...PHONE_BROWSER, claimed: true })).toBe(false);
  });
});
