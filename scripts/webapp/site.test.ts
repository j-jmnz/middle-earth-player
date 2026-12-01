import { describe, expect, it } from "vitest";

import { CSP } from "../../desktop/serve.ts";
import { palette } from "../../src/screens/kit/palette.js";
import { ASSET_FILE_LIMIT, assetsIgnore, dynamicPages, headersFile, earlyScript, ICON_FILES, manifest, oversize, WEBAPP_CSP, withEarlyMeter, withHomeScreenTags, withViewportFit } from "./site.ts";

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
    expect(web.get("connect-src")).toBe("connect-src 'self' https://ringsdb.com");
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

  it("puts the early script first in a page's head, once", () => {
    const page = withEarlyMeter("<html><head><title>x</title></head><body></body></html>");
    expect(page).toBe('<html><head><script src="/meter-early.js"></script><title>x</title></head><body></body></html>');
    expect(withEarlyMeter(page)).toBe(page);
    expect(withEarlyMeter("no head")).toBe("no head");
  });

  it("names the build in the early script, and the script parses", () => {
    const script = earlyScript('abc1234 2026-11-26T01:30"; alert(1); "');
    expect(script).toContain('build: "abc1234 2026-11-26T01:30 alert1 "');
    expect(() => new Function(script)).not.toThrow();
  });
});
