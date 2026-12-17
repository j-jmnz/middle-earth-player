// The address an invite link opens (invite-origin.ts): the site of the web app, from every build but the web app's own.
import { describe, expect, it } from "vitest";

import { inviteLink } from "../../campaign/online";
import { inviteOrigin, WEB_APP_ORIGIN } from "./invite-origin";

describe("inviteOrigin", () => {
  it("names the site the web app is served from outside the web app's build, and makes a link of the room's code", () => {
    expect(inviteOrigin()).toBe(WEB_APP_ORIGIN);
    expect(inviteLink(inviteOrigin(), "A".repeat(22))).toBe(`https://ringsplayer.app/online/${"A".repeat(22)}`);
  });
});
