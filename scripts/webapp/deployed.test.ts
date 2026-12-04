// How `pnpm webapp deploy` waits for the site to serve the build it deployed (deployed.ts).
import { describe, expect, it } from "vitest";

import { pageScripts, servedBuild, waitForBuild, type Fetch } from "./deployed.ts";

const page = (...scripts: string[]) => `<html><head><script id="x">1</script>${scripts.map((src) => `<script defer="" src="${src}"></script>`).join("")}</head></html>`;
const NEW = ["/_expo/static/js/web/__common-b.js", "/_expo/static/js/web/entry-new.js"];
const OLD = ["/_expo/static/js/web/__common-b.js", "/_expo/static/js/web/entry-old.js"];

// A site whose home page is `homes[n]` on the nth ask (the last one after), and whose scripts are those of `held`.
function site(homes: string[], held: readonly string[]): { fetch: Fetch; asked: string[] } {
  const asked: string[] = [];
  let n = 0;
  const fetch: Fetch = async (url) => {
    asked.push(url);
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

function clock() {
  let t = 0;
  return { timeoutMs: 60_000, everyMs: 5_000, now: () => t, sleep: async (ms: number) => void (t += ms) };
}

describe("the scripts a page names", () => {
  it("reads the origin's scripts in order and leaves inline and outside ones", () => {
    expect(pageScripts(`${page(...NEW)}<script src="https://static.example/beacon.js"></script>`)).toEqual(NEW);
  });
});

describe("whether the site serves the build", () => {
  it("says yes when the home page names the build's scripts and each loads", async () => {
    expect(await servedBuild("https://app.example", NEW, site([page(...NEW)], NEW).fetch)).toBeNull();
  });

  it("says no while the old page is still answered", async () => {
    expect(await servedBuild("https://app.example", NEW, site([page(...OLD)], NEW).fetch)).toContain("entry-old.js");
  });

  it("says no while a script answers with a page", async () => {
    expect(await servedBuild("https://app.example", NEW, site([page(...NEW)], NEW.slice(0, 1)).fetch)).toBe("/_expo/static/js/web/entry-new.js answered 404 text/html");
  });
});

describe("the wait", () => {
  it("asks again until the new page is served", async () => {
    expect(await waitForBuild("https://app.example", NEW, site([page(...OLD), page(...OLD), page(...NEW)], NEW).fetch, clock())).toBe(3);
  });

  it("fails with the last reason once the time is out", async () => {
    await expect(waitForBuild("https://app.example", NEW, site([page(...OLD)], NEW).fetch, clock())).rejects.toThrow(/within 60 s: .*entry-old\.js/);
  });

  it("refuses an export whose page names no script", async () => {
    await expect(waitForBuild("https://app.example", [], site([page()], []).fetch, clock())).rejects.toThrow(/names no script/);
  });
});
