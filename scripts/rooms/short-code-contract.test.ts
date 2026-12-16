// The account server and the app write the short code's alphabet and reading twice (accounts/short-code.ts imports nothing from `src/`; src/campaign/online/protocol/short-code.ts is the app's). This holds them equal.
import { describe, expect, it } from "vitest";

import { makeShortCode, readShortCode, SHORT_CODE_ALPHABET, SHORT_CODE_LENGTH } from "../../accounts/short-code.ts";
import { parseShortCode, SHORT_CODE_ALPHABET as APP_ALPHABET, SHORT_CODE_LENGTH as APP_LENGTH } from "../../src/campaign/online/protocol/short-code.ts";

describe("the short code of the account server and the app", () => {
  it("share the alphabet and the length", () => {
    expect(SHORT_CODE_ALPHABET).toBe(APP_ALPHABET);
    expect(SHORT_CODE_LENGTH).toBe(APP_LENGTH);
  });

  it("read the same texts the same way, and the app reads what the server makes", () => {
    const texts = ["K7M2QD", "k7m2qd", "K7M · 2QD", "k7m-2qd", " K7M.2QD ", "K7M_2QD", "K7M20D", "K7M2Q", "K7M2QDD", "", "ringsplayer", "K7M–2QD", "K7M|2QD"];
    for (const text of texts) expect(readShortCode(text), text).toBe(parseShortCode(text));
    for (let index = 0; index < 50; index += 1) {
      const made = makeShortCode();
      expect(parseShortCode(made)).toBe(made);
    }
  });
});
