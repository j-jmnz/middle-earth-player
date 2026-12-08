// How `pnpm webapp deploy` waits for the site to serve the build it deployed (deployed.ts).
import { describe, expect, it } from "vitest";

import { exportScripts, pageScripts, servedBuild, waitForBuild, type Fetch } from "./deployed.ts";

const page = (...scripts: string[]) => `<html><head><script id="x">1</script>${scripts.map((src) => `<script defer="" src="${src}"></script>`).join("")}</head></html>`;
const NEW = ["/_expo/static/js/web/__common-b.js", "/_expo/static/js/web/entry-new.js"];
const OLD = ["/_expo/static/js/web/__common-b.js", "/_expo/static/js/web/entry-old.js"];
// A script the app loads later, which the home page does not name.
const LAZY = "/_expo/static/js/web/cards-new.js";
const ALL = [...NEW, LAZY];

// A site whose home page is `homes[n]` on the nth ask (the last one after), and whose scripts are those of `held`.
function site(homes: string[], held: readonly string[]): { fetch: Fetch; asked: string[] } {
  const asked: string[] = [];
  let n = 0;
  const fetch: Fetch = async (url, init) => {
    asked.push(`${init?.method ?? "GET"} ${url}`);
    const { pathname } = new URL(url);
    if (pathname === "/") {
      const body = homes[Math.min(n++, homes.length - 1)] as string;
      return { status: 200, headers: new Headers({ "content-type": "text/html" }), text: async () => body };
    }
    const found = held.includes(pathname);
    return { status: found ? 200 : 404, headers: new Headers({ "content-type": found ? "text/javascript" : "text/html" }), text: async () => "" };
  };
  return { fetch, asked };
}

function clock(inARow = 1) {
  let t = 0;
  return { timeoutMs: 60_000, everyMs: 5_000, inARow, now: () => t, sleep: async (ms: number) => void (t += ms) };
}

describe("the scripts a page names", () => {
  it("reads the origin's scripts in order and leaves inline and outside ones", () => {
    expect(pageScripts(`${page(...NEW)}<script src="https://static.example/beacon.js"></script>`)).toEqual(NEW);
  });

  it("lists every script of an export as a site path", () => {
    expect(exportScripts(["_expo/static/js/web/cards-new.js", "_expo/static/css/a.css", "index.html", "sw.js"])).toEqual([LAZY]);
  });
});

describe("whether the site serves the build", () => {
  it("says yes when the home page names the build's scripts and each loads", async () => {
    expect(await servedBuild("https://app.example", NEW, ALL, site([page(...NEW)], ALL).fetch)).toBeNull();
  });

  it("asks for each script once, with HEAD", async () => {
    const { fetch, asked } = site([page(...NEW)], ALL);
    await servedBuild("https://app.example", NEW, ALL, fetch);
    expect(asked).toEqual(["GET https://app.example/", ...ALL.map((script) => `HEAD https://app.example${script}`)]);
  });

  it("says no while a script the page does not name answers with a page", async () => {
    expect(await servedBuild("https://app.example", NEW, ALL, site([page(...NEW)], NEW).fetch)).toBe(`${LAZY} answered 404 text/html`);
  });

  it("says no while the old page is still answered", async () => {
    expect(await servedBuild("https://app.example", NEW, ALL, site([page(...OLD)], ALL).fetch)).toContain("entry-old.js");
  });

  it("says no while a script answers with a page", async () => {
    expect(await servedBuild("https://app.example", NEW, ALL, site([page(...NEW)], [NEW[0] as string, LAZY]).fetch)).toBe("/_expo/static/js/web/entry-new.js answered 404 text/html");
  });
});

describe("the wait", () => {
  it("asks again until the new page is served", async () => {
    expect(await waitForBuild("https://app.example", NEW, ALL, site([page(...OLD), page(...OLD), page(...NEW)], ALL).fetch, clock())).toBe(3);
  });

  it("asks until the build is served the asked number of times in a row, and starts the count again after a miss", async () => {
    const homes = [page(...NEW), page(...OLD), page(...NEW), page(...NEW), page(...NEW)];
    expect(await waitForBuild("https://app.example", NEW, ALL, site(homes, ALL).fetch, clock(3))).toBe(5);
  });

  it("names the last miss when the time runs out on a count not yet reached", async () => {
    const homes = [page(...OLD), ...Array.from({ length: 12 }, () => page(...NEW))];
    await expect(waitForBuild("https://app.example", NEW, ALL, site(homes, ALL).fetch, clock(20))).rejects.toThrow(/within 60 s: served it 12 of 20 times in a row; it last failed with .*entry-old\.js/);
  });

  it("fails with the last reason once the time is out", async () => {
    await expect(waitForBuild("https://app.example", NEW, ALL, site([page(...OLD)], ALL).fetch, clock())).rejects.toThrow(/within 60 s: .*entry-old\.js/);
  });

  it("refuses an export whose page names no script", async () => {
    await expect(waitForBuild("https://app.example", [], [], site([page()], []).fetch, clock())).rejects.toThrow(/names no script/);
  });
});
