// The words of Tell me on Discord when a public table opens: the switch's label is the one the plan names, and the detail says the limit the server keeps.
import { describe, expect, it } from "vitest";

import { TELL_SETTING, TELL_SETTING_DETAIL, TELL_SETTING_NO_DISCORD } from "./words";

describe("Tell me on Discord's words", () => {
  it("names the setting, says the daily limit and says why an account with no Discord sign-in cannot use it", () => {
    expect(TELL_SETTING).toBe("Tell me on Discord when a public table opens");
    expect(TELL_SETTING_DETAIL).toContain("at most 3 a day");
    expect(TELL_SETTING_NO_DISCORD).toContain("signed in with Discord");
  });
});
