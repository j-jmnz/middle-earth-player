import { describe, expect, it } from "vitest";

import { CSP } from "../../desktop/serve.ts";
import { ACCOUNT_SITE } from "../../desktop/policy.ts";
import { ITALIAN_BUCKET } from "../../src/screens/images/language/files.ts";
import { palette } from "../../src/screens/kit/palette.js";
import { ASSET_FILE_LIMIT, assetsIgnore, dynamicPages, headersFile, HEADER_RULE_LIMIT, ICON_FILES, manifest, oversize, pagePatterns, SITE_HEADERS, WEBAPP_CSP, withHomeScreenTags, withViewportFit } from "./site.ts";
import { headersFor, parseHeadersFile } from "./headers-file.ts";

describe("what the web app adds to the export for Cloudflare", () => {
  it("isolates every page with require-corp, which Safari supports", () => {
    const headers = headersFile();
    expect(headers.startsWith("/*\n")).toBe(true);
    expect(headers).toContain("  Cross-Origin-Opener-Policy: same-origin\n");
    expect(headers).toContain("  Cross-Origin-Embedder-Policy: require-corp\n");
    expect(headers).not.toContain("credentialless");
    expect(headers).toContain("  Content-Security-Policy: default-src 'none'");
  });

  it("derives the CSP from the desktop's: no release address, the manifest allowed", () => {
    const directives = (policy: string) => new Map(policy.split("; ").map((each) => [each.split(" ")[0], each] as const));
    const web = directives(WEBAPP_CSP);
    const desktop = directives(CSP);
    expect(web.get("connect-src")).toBe(`connect-src 'self' https://ringsdb.com ${ACCOUNT_SITE} ${ITALIAN_BUCKET}`);
    expect(WEBAPP_CSP).not.toContain("github");
    expect(web.get("manifest-src")).toBe("manifest-src 'self'");
    expect(desktop.has("manifest-src")).toBe(false);
    for (const [name, text] of desktop) if (name !== "connect-src") expect(web.get(name)).toBe(text);
    expect(headersFile()).toContain(`  Content-Security-Policy: ${WEBAPP_CSP}\n`);
  });

  it("keeps each line under Cloudflare's 2,000 characters", () => {
    for (const line of headersFile().split("\n")) expect(line.length).toBeLessThan(2000);
  });

  it("lists the pages that have a parameter", () => {
    expect(dynamicPages(["index.html", "table/[saveId].html", "(tabs)/decks.html", "briefing/[saveId]/[scenarioId].html", "assets/[x].png", "+not-found.html"])).toEqual([
      "briefing/[saveId]/[scenarioId].html",
      "table/[saveId].html",
    ]);
  });

  it("leaves out a file over the asset limit", () => {
    const files = [
      { path: "assets/book.pdf", size: ASSET_FILE_LIMIT + 1 },
      { path: "canvaskit.wasm", size: ASSET_FILE_LIMIT },
    ];
    expect(oversize(files).map((file) => file.path)).toEqual(["assets/book.pdf"]);
    expect(assetsIgnore(files)).toBe(".inputs-stamp\n/assets/book.pdf\n");
  });

  it("adds the Home Screen tags to a page once", () => {
    const tagged = withHomeScreenTags("<html><head><title>x</title></head><body></body></html>");
    expect(tagged).toContain('<meta name="apple-mobile-web-app-capable" content="yes"/>');
    expect(tagged).toContain('<link rel="apple-touch-icon" href="/apple-touch-icon.png"/></head>');
    expect(withHomeScreenTags(tagged)).toBe(tagged);
    expect(withHomeScreenTags("no head")).toBe("no head");
  });

  it("links the manifest and sets the theme colour in each page", () => {
    const tagged = withHomeScreenTags("<html><head></head><body></body></html>");
    expect(tagged).toContain('<link rel="manifest" href="/manifest.webmanifest"/>');
    expect(tagged).toContain(`<meta name="theme-color" content="${palette.night}"/>`);
  });

  it("writes a standalone manifest with the dark ground and every icon", () => {
    const written = manifest();
    expect(written).toMatchObject({ name: "Middle-Earth Player", id: "/", start_url: "/", scope: "/", display: "standalone", theme_color: palette.night, background_color: palette.night });
    const icons = written.icons as { src: string; sizes: string; purpose: string }[];
    expect(icons.map((icon) => `${icon.sizes} ${icon.purpose}`)).toEqual(["192x192 any", "512x512 any", "192x192 maskable", "512x512 maskable"]);
    expect(icons.map((icon) => icon.src)).toEqual(ICON_FILES.map((icon) => `/${icon.file}`));
  });

  it("makes each page's viewport cover the screen, once", () => {
    const page = (content: string) => `<html><head><meta name="viewport" content="${content}"/></head><body></body></html>`;
    const covered = withViewportFit(page("width=device-width, initial-scale=1, shrink-to-fit=no"));
    expect(covered).toBe(page("width=device-width, initial-scale=1, shrink-to-fit=no, viewport-fit=cover"));
    expect(withViewportFit(covered)).toBe(covered);
    expect(withViewportFit("<html><head></head></html>")).toContain("viewport-fit=cover");
    expect(withViewportFit("no head")).toBe("no head");
  });

  it("gives the service worker the headers the network gives", () => {
    const text = headersFile();
    for (const [name, value] of SITE_HEADERS) expect(text.toLowerCase()).toContain(`  ${name}: ${value}\n`.toLowerCase());
  });
});

describe("the headers of the worker and the pages", () => {
  const FILES = ["index.html", "cards.html", "settings/index.html", "settings/[category].html", "table/[saveId].html", "(tabs)/index.html", "+not-found.html", "canvaskit.wasm"];

  it("names the URL of each page, with and without its slash, and a parameter as a splat", () => {
    expect(pagePatterns(FILES)).toEqual(["/", "/cards", "/cards/", "/settings", "/settings/*", "/table/*"]);
  });

  it("asks the browser about the worker and the pages on every load, and lets the hashed files stay", () => {
    const blocks = parseHeadersFile(headersFile(FILES));
    const cache = (path: string) => headersFor(blocks, path).get("cache-control");
    expect(cache("/sw.js")).toBe("no-cache");
    // A page is never changed on the way, so Cloudflare adds no Web Analytics beacon to it.
    for (const path of ["/", "/cards", "/settings/", "/settings/appearance", "/table/abc"]) expect(cache(path), path).toBe("no-cache, no-transform");
    for (const path of ["/_expo/static/js/web/entry-1.js", "/assets/assets/scans/00001.a.jpg"]) expect(cache(path), path).toContain("immutable");
    expect(cache("/canvaskit.wasm")).toBeNull();
  });

  it("gives every path the isolation headers", () => {
    const blocks = parseHeadersFile(headersFile(FILES));
    for (const path of ["/", "/sw.js", "/table/abc", "/assets/assets/scans/1.jpg"]) {
      const headers = headersFor(blocks, path);
      expect(headers.get("cross-origin-embedder-policy"), path).toBe("require-corp");
      expect(headers.get("cross-origin-opener-policy"), path).toBe("same-origin");
    }
  });

  it("stays under Cloudflare's rule limit for the real export's page count", () => {
    const pages = Array.from({ length: 40 }, (_, at) => `page${at}.html`);
    expect(() => headersFile(pages)).not.toThrow();
    expect(() => headersFile(Array.from({ length: HEADER_RULE_LIMIT }, (_, at) => `page${at}.html`))).toThrow("over Cloudflare's");
  });
});

describe("a _headers file's blocks", () => {
  const blocks = parseHeadersFile("/*\n  A: 1\n\n/x/*\n  A: 2\n  B: 3\n# note\n/y\n  C: 4\n");

  it("gives a path the headers of every block that matches, joined", () => {
    expect(headersFor(blocks, "/x/deep/er").get("a")).toBe("1, 2");
    expect(headersFor(blocks, "/x/deep/er").get("b")).toBe("3");
    expect(headersFor(blocks, "/other").get("a")).toBe("1");
  });

  it("matches the whole path", () => {
    expect(headersFor(blocks, "/y").get("c")).toBe("4");
    expect(headersFor(blocks, "/y/z").get("c")).toBeNull();
    expect(headersFor(blocks, "/ay").get("c")).toBeNull();
  });
});
