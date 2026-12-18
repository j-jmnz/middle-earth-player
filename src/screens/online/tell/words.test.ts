// The words of Tell me on Discord when a public table opens: the switch's label is the one the plan names, and the detail says the limit the server keeps.
import { describe, expect, it } from "vitest";
import { wordsNow } from "../../../ui/words";


describe("Tell me on Discord's words", () => {
  it("names the setting, says the daily limit and says why an account with no Discord sign-in cannot use it", () => {
    expect(wordsNow().onTeTellSetting).toBe("Tell me on Discord when a public table opens");
    expect(wordsNow().onTeTellSettingDetail).toContain("at most 3 a day");
    expect(wordsNow().onTeTellSettingNoDiscord).toContain("signed in with Discord");
  });
});
