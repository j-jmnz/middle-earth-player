// The language list is written in three places that may not import `src/` (webapp/ is its own build): the Worker's site languages (webapp/language.ts), the page's path form (isSitePath) and the service
// worker's folders (webapp/sw/kinds.ts). Each is held equal to the app's list (src/screens/images/language/files.ts), as desktop/policy.test.ts holds the desktop's copy.
import { describe, expect, it } from "vitest";

import { LANGUAGE_CODES, isSitePath, picturesPathOf } from "../../src/screens/images/language/files.ts";
import { PICTURE_LANGUAGE_OPTIONS } from "../../src/ui/words/languages.ts";
import { LANGUAGE_CODES as SITE_CODES } from "../../webapp/language.ts";
import { LANGUAGE_FOLDERS, isLanguageKey } from "../../webapp/sw/kinds.ts";

const HASH = "0123456789abcdef".repeat(4);

describe("the site's language list", () => {
  it("are the choices of the Card picture language setting, after English", () => {
    expect([...PICTURE_LANGUAGE_OPTIONS]).toEqual(["en", ...LANGUAGE_CODES]);
  });

  it("is the app's list without Italian, which the community's own server holds", () => {
    expect([...SITE_CODES]).toEqual(LANGUAGE_CODES.filter((code) => code !== "it"));
  });

  it("is the one the app's site path form accepts", () => {
    for (const code of LANGUAGE_CODES) expect(isSitePath(`${code}/${HASH}`), code).toBe(code !== "it");
    expect(isSitePath(`fr/${HASH}`)).toBe(false);
  });
});

describe("the service worker's language folders", () => {
  it("are one for each language of the app, named as the app names its kept files", () => {
    expect([...LANGUAGE_FOLDERS]).toEqual(LANGUAGE_CODES.map((code) => picturesPathOf(code).slice(1)));
    for (const code of LANGUAGE_CODES) expect(isLanguageKey(`pictures-${code}/${HASH}`), code).toBe(true);
    expect(isLanguageKey(`pictures-fr/${HASH}`)).toBe(false);
  });
});
