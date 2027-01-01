// What the desktop app may reach and open (desktop/policy.ts): the bundle, the RingsDB deck import, the update check, the account server's API and the stats server's three calls, the project's own pages and the sign-in address in the system browser, nothing else.
import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { LATEST_RELEASE_URL as CHECKED_URL, releasePageUrl } from "../src/ui/update/offer.ts";
import { FAN_MADE_PUBLISHERS } from "../src/catalog/publishers.ts";
import { FAN_MADE_PATH as APP_FAN_MADE_PATH, FAN_MADE_SITE as APP_FAN_MADE_SITE } from "../src/screens/images/fan-made/files.ts";
import { PICTURES_PATH as APP_PICTURES_PATH } from "../src/screens/images/official/backend.canvaskit.ts";
import { isPictureName as appIsPictureName, OFFICIAL_PATH as APP_OFFICIAL_PATH, OFFICIAL_SITE as APP_OFFICIAL_SITE, officialUrl as appOfficialUrl } from "../src/screens/images/official/files.ts";
import { postLink } from "../src/campaign/feats/share/post.ts";
import { INVITE_URL } from "../src/screens/feats/share/discord-words.ts";
import { ITALIAN_BUCKET as APP_BUCKET, languageUrl as appLanguageUrl, LANGUAGE_PICTURES_PATH as APP_LANGUAGE_PICTURES_PATH, picturesPathOf, SITE as APP_SITE, SITE_PICTURES_PATH as APP_SITE_PICTURES_PATH, siteUrl as appSiteUrl } from "../src/screens/images/language/files.ts";
import { UPDATE_MANIFEST_URL, UPDATE_SIGNATURE_URL, UPDATES_SITE, updateFileUrl, ACCOUNT_API_PATHS, ACCOUNT_SITE, allowExternal, allowNavigation, allowPermission, allowRequest, DEV_ORIGIN, DISCORD_INVITE, fanMadeUrl, FAN_MADE_PATH, FAN_MADE_SITE, isLanguagePath, isPictureName, LANGUAGE_BUCKET, LANGUAGE_PICTURES_PATH, languageUrl, LATEST_RELEASE_URL, OFFICIAL_PATH, officialUrl, PICTURES_PATH, PUBLISHER_PAGES, RINGSDB_PATHS, ROOMS_SITE, SITE_LANGUAGES, SITE_PICTURES_PATH, siteLanguageUrl, sitePicturesPath, STATS_API_PATHS, STATS_SITE } from "./policy.ts";

const ROOT = path.resolve(import.meta.dirname, "..");
const APP = "app://middle-earth-player";

describe("allowRequest", () => {
  it("lets the bundle and in-memory URLs through", () => {
    for (const url of [`${APP}/`, `${APP}/assets/scans/x.jpg`, `${APP}/_expo/static/js/web/entry.js`, "data:image/png;base64,AAAA", "blob:app://middle-earth-player/1234"]) expect(allowRequest(url, false)).toBe(true);
  });

  it("lets the RingsDB deck import through and no other path of RingsDB", () => {
    for (const url of ["https://ringsdb.com/api/public/decklist/68989.json", "https://ringsdb.com/api/public/card/01001.json", "https://ringsdb.com/api/oauth2/deck/load/4821"]) expect(allowRequest(url, false)).toBe(true);
    for (const url of ["https://ringsdb.com/", "https://ringsdb.com/api/oauth2/token", "http://ringsdb.com/api/public/card/1.json", "https://www.ringsdb.com/api/public/card/1.json", "https://ringsdb.com.evil.test/api/public/x", "https://user@ringsdb.com/api/public/x", "https://ringsdb.com:8443/api/public/x"]) expect(allowRequest(url, false)).toBe(false);
  });

  it("lets the update check's one request through and no other GitHub API path", () => {
    expect(LATEST_RELEASE_URL).toBe(CHECKED_URL);
    expect(allowRequest(LATEST_RELEASE_URL, false)).toBe(true);
    for (const url of ["https://api.github.com/repos/j-jmnz/middle-earth-player/releases", "https://api.github.com/repos/j-jmnz/middle-earth-player/releases/latest/assets", "https://api.github.com/repos/someone-else/repo/releases/latest", "https://api.github.com/user", "http://api.github.com/repos/j-jmnz/middle-earth-player/releases/latest", "https://user@api.github.com/repos/j-jmnz/middle-earth-player/releases/latest", "https://api.github.com/repos/j-jmnz/middle-earth-player/releases/latest?x=1"]) expect(allowRequest(url, false), url).toBe(false);
  });

  // The fan-made pictures' one address (docs/architecture.md, Desktop, Policy): the site's origin, /fan-made/ and a SHA-256, equal to the one the phone asks (src/screens/images/fan-made/files.ts).
  it("lets the update server's manifest, signature and one file by hash through, and nothing wider", () => {
    const hash = "b".repeat(64);
    for (const url of [UPDATE_MANIFEST_URL, UPDATE_SIGNATURE_URL, updateFileUrl(hash)]) expect(allowRequest(url, false)).toBe(true);
    for (const url of [
      `${UPDATES_SITE}/desktop/latest.json?x=1`,
      `${UPDATES_SITE}/desktop/latest.json#a`,
      `${UPDATES_SITE}/desktop/files/${hash.slice(1)}`,
      `${UPDATES_SITE}/desktop/files/${hash}/x`,
      `${UPDATES_SITE}/desktop/files/${hash.toUpperCase()}`,
      `${UPDATES_SITE}/manifest`,
      `${UPDATES_SITE}:8443/desktop/latest.json`,
      "http://updates.ringsplayer.app/desktop/latest.json",
      "https://user@updates.ringsplayer.app/desktop/latest.json",
      "https://updates.ringsplayer.app.evil.example/desktop/latest.json",
    ])
      expect(allowRequest(url, false), url).toBe(false);
  });

  it("lets one fan-made picture's address through and nothing wider on the site", () => {
    expect([FAN_MADE_SITE, FAN_MADE_PATH]).toEqual([APP_FAN_MADE_SITE, APP_FAN_MADE_PATH]);
    const sha = "a".repeat(64);
    expect(allowRequest(fanMadeUrl(sha), false)).toBe(true);
    expect(fanMadeUrl(sha)).toBe(`https://ringsplayer.app/fan-made/${sha}`);
    const wider = [
      "https://ringsplayer.app/",
      "https://ringsplayer.app/fan-made/",
      "https://ringsplayer.app/fan-made",
      `https://ringsplayer.app/fan-made/${"A".repeat(64)}`,
      `https://ringsplayer.app/fan-made/${"a".repeat(63)}`,
      `https://ringsplayer.app/fan-made/${"a".repeat(65)}`,
      `https://ringsplayer.app/fan-made/${sha}/x`,
      `https://ringsplayer.app/fan-made/${sha}?x=1`,
      `https://ringsplayer.app/fan-made/${sha}#x`,
      `https://ringsplayer.app/fan-made/../${sha}`,
      `https://ringsplayer.app/sw.js`,
      `https://ringsplayer.app/assets/${sha}`,
      `http://ringsplayer.app/fan-made/${sha}`,
      `https://www.ringsplayer.app/fan-made/${sha}`,
      `https://ringsplayer.app.evil.test/fan-made/${sha}`,
      `https://user@ringsplayer.app/fan-made/${sha}`,
      `https://ringsplayer.app:8443/fan-made/${sha}`,
      `https://other.test/fan-made/${sha}`,
    ];
    for (const url of wider) expect(allowRequest(url, false), url).toBe(false);
  });

  // The account server (docs/architecture.md, Accounts): the host and the routes are read from the client module's source, since desktop/ imports nothing from src/.
  it("lets the account server's API calls through, on its exact paths", () => {
    expect(readFileSync(path.join(ROOT, "src/screens/account/host.ts"), "utf8")).toContain(`"${ACCOUNT_SITE}"`);
    const routes = [...readFileSync(path.join(ROOT, "src/screens/account/api.ts"), "utf8").matchAll(/route: [`"](\/[a-z/]+)/g)].map((match) => (match[1] ?? "").replace(/\/$/, ""));
    expect(routes.length).toBeGreaterThanOrEqual(8);
    for (const route of routes) expect(ACCOUNT_API_PATHS, route).toContain(route);
    for (const route of ACCOUNT_API_PATHS) expect(allowRequest(`${ACCOUNT_SITE}${route}`, false), route).toBe(true);
    expect(allowRequest(`${ACCOUNT_SITE}/save?base=none&changedAt=1&client=desktop&appVersion=1.0.0`, false)).toBe(true);
  });

  it("refuses every other path and host near the account server", () => {
    const refused = [
      `${ACCOUNT_SITE}/`,
      `${ACCOUNT_SITE}/sign-in/google?challenge=x&return=poll`,
      `${ACCOUNT_SITE}/callback/google`,
      `${ACCOUNT_SITE}/save/other`,
      `${ACCOUNT_SITE}/session/`,
      `${ACCOUNT_SITE}/Save`,
      `${ACCOUNT_SITE}/save#x`,
      `${ACCOUNT_SITE}/x/../x`,
      "http://account.ringsplayer.app/save",
      "https://user@account.ringsplayer.app/save",
      "https://user:pw@account.ringsplayer.app/save",
      "https://account.ringsplayer.app:8443/save",
      "https://www.account.ringsplayer.app/save",
      "https://account.ringsplayer.app.evil.test/save",
      "https://evilaccount.ringsplayer.app/save",
      "https://ringsplayer.app/save",
      "https://account.ringsplayer.app@evil.test/save",
    ];
    for (const url of refused) expect(allowRequest(url, false), url).toBe(false);
  });

  it("holds the account paths equal to the room and profile calls of the client module, and sends no return place from the desktop", () => {
    for (const route of ["/profile", "/profile/name", "/rooms/ticket", "/rooms"]) expect(ACCOUNT_API_PATHS, route).toContain(route);
    expect(allowRequest(`${ACCOUNT_SITE}/rooms/ticket`, false)).toBe(true);
    expect(allowRequest(`${ACCOUNT_SITE}/rooms/other`, false)).toBe(false);
    expect(allowRequest(`${ACCOUNT_SITE}/profile/name/x`, false)).toBe(false);
    // The desktop's sign-in is `return=poll`, so a `place` is no part of what the system browser may open.
    const challenge = "a".repeat(43);
    expect(allowExternal(`${ACCOUNT_SITE}/sign-in/google?challenge=${challenge}&return=poll&place=briefing:the-hunt-for-gollum`)).toBe(false);
  });

  // The room server (docs/architecture.md, Room server): the host is read from the app's host file and the opener, since desktop/ imports nothing from src/.
  it("lets one socket of the room server through, on /open or /room/<code> with one ticket", () => {
    expect(readFileSync(path.join(ROOT, "src/screens/account/host.ts"), "utf8")).toContain(`"${ROOMS_SITE}"`);
    const opener = readFileSync(path.join(ROOT, "src/screens/online/socket.ts"), "utf8");
    expect(opener).toContain('"/open"');
    expect(opener).toContain("/room/");
    expect(opener).toContain("?ticket=");
    const code = "C".repeat(22);
    for (const url of [`${ROOMS_SITE}/open?ticket=abc_DEF-123`, `${ROOMS_SITE}/room/${code}?ticket=abc_DEF-123`]) expect(allowRequest(url, false), url).toBe(true);
  });

  it("refuses every other path, query and host near the room server", () => {
    const code = "C".repeat(22);
    const refused = [
      `${ROOMS_SITE}/`,
      `${ROOMS_SITE}/open`,
      `${ROOMS_SITE}/open?ticket=`,
      `${ROOMS_SITE}/open?ticket=a&other=b`,
      `${ROOMS_SITE}/open?other=a`,
      `${ROOMS_SITE}/open?ticket=a&ticket=b`,
      `${ROOMS_SITE}/open/?ticket=a`,
      `${ROOMS_SITE}/open?ticket=a#x`,
      `${ROOMS_SITE}/room/short?ticket=a`,
      `${ROOMS_SITE}/room/${code}/x?ticket=a`,
      `${ROOMS_SITE}/room/${code}x?ticket=a`,
      `${ROOMS_SITE}/open?ticket=${"a".repeat(201)}`,
      `${ROOMS_SITE}/open?ticket=a b`,
      "ws://rooms.ringsplayer.app/open?ticket=a",
      "https://rooms.ringsplayer.app/open?ticket=a",
      "wss://user@rooms.ringsplayer.app/open?ticket=a",
      "wss://rooms.ringsplayer.app:8443/open?ticket=a",
      "wss://www.rooms.ringsplayer.app/open?ticket=a",
      "wss://rooms.ringsplayer.app.evil.test/open?ticket=a",
      "wss://evil.test/open?ticket=a",
      "wss://account.ringsplayer.app/open?ticket=a",
    ];
    for (const url of refused) expect(allowRequest(url, false), url).toBe(false);
  });

  // The stats server (docs/architecture.md, Statistics): the host and the routes are read from the client module's source, since desktop/ imports nothing from src/.
  it("lets the stats server's three calls through, on their exact paths", () => {
    expect(readFileSync(path.join(ROOT, "src/screens/stats/host.ts"), "utf8")).toContain(`"${STATS_SITE}"`);
    const routes = [...readFileSync(path.join(ROOT, "src/screens/stats/api.ts"), "utf8").matchAll(/route: [`"](\/[a-z/]+)/g)].map((match) => match[1]);
    // The client calls the signal, the report and the totals: each is allowed, and each allowed path is called.
    for (const route of routes) expect(STATS_API_PATHS, route ?? "").toContain(route);
    for (const route of STATS_API_PATHS) expect(routes, route).toContain(route);
    expect([...STATS_API_PATHS]).toEqual(["/signal", "/report", "/totals"]);
    for (const route of STATS_API_PATHS) expect(allowRequest(`${STATS_SITE}${route}`, false), route).toBe(true);
  });

  it("refuses every other path and host near the stats server", () => {
    const refused = [
      `${STATS_SITE}/`,
      `${STATS_SITE}/signal/`,
      `${STATS_SITE}/Signal`,
      `${STATS_SITE}/totals?x=1`,
      `${STATS_SITE}/report#x`,
      `${STATS_SITE}/ingest`,
      `${STATS_SITE}/signal/x`,
      "http://stats.ringsplayer.app/signal",
      "https://user@stats.ringsplayer.app/signal",
      "https://user:pw@stats.ringsplayer.app/signal",
      "https://stats.ringsplayer.app:8443/signal",
      "https://www.stats.ringsplayer.app/signal",
      "https://stats.ringsplayer.app.evil.test/signal",
      "https://evilstats.ringsplayer.app/signal",
      "https://ringsplayer.app/signal",
      "https://stats.ringsplayer.app@evil.test/signal",
    ];
    for (const url of refused) expect(allowRequest(url, false), url).toBe(false);
  });

  it("cancels everything else: other hosts, other apps' schemes, files, devtools, a bad URL", () => {
    for (const url of ["https://example.com/", "http://localhost:8081/", "ws://localhost:8081/hot", "file:///etc/passwd", "app://other-host/", "chrome://gpu", "devtools://devtools/bundled/x.html", "ftp://ringsdb.com/api/public/", "not a url", ""]) expect(allowRequest(url, false)).toBe(false);
  });

  it("allows the Metro server in development only", () => {
    expect(allowRequest(`${DEV_ORIGIN}/index.bundle`, true)).toBe(true);
    expect(allowRequest("ws://localhost:8081/hot", true)).toBe(true);
    expect(allowRequest("http://localhost:9999/", true)).toBe(false);
    expect(allowRequest(`${DEV_ORIGIN}/index.bundle`, false)).toBe(false);
  });
});

describe("allowNavigation", () => {
  it("stays inside the app's origin", () => {
    expect(allowNavigation(`${APP}/table/x`, false)).toBe(true);
    expect(allowNavigation("https://example.com/", false)).toBe(false);
    expect(allowNavigation("https://ringsdb.com/api/public/x", false)).toBe(false);
    expect(allowNavigation("file:///etc/passwd", false)).toBe(false);
    expect(allowNavigation(`${DEV_ORIGIN}/`, false)).toBe(false);
    expect(allowNavigation(`${DEV_ORIGIN}/`, true)).toBe(true);
  });
});

describe("allowExternal", () => {
  it("opens the pages Settings links to, read from links.ts", () => {
    const links = [...readFileSync(path.join(ROOT, "src/screens/settings/links.ts"), "utf8").matchAll(/= "(https:\/\/[^"]+)"/g)].map((match) => match[1] ?? "");
    expect(links.length).toBe(2);
    for (const link of links) expect(allowExternal(link), link).toBe(true);
  });

  // The Italian pictures' one address (docs/architecture.md, Language pictures on every platform): the owner's bucket and one object path, equal to the one the phone asks.
  it("lets one Italian picture's address through and nothing wider on the bucket", () => {
    expect([LANGUAGE_BUCKET, LANGUAGE_PICTURES_PATH]).toEqual([APP_BUCKET, APP_LANGUAGE_PICTURES_PATH]);
    for (const path of ["01/01001.jpg", "01/01119A.jpg", "01/01119B.jpg", "900/900101.jpg", "1000/1000001.jpg"]) {
      expect(languageUrl(path), path).toBe(appLanguageUrl(path));
      expect(languageUrl(path)).not.toBeNull();
      expect(allowRequest(languageUrl(path) ?? "", false), path).toBe(true);
    }
    for (const path of ["", "01001.jpg", "/01/01001.jpg", "01/01001.png", "02/01001.jpg", "01/01001C.jpg", "01/01001.jpg/x", "01/../01001.jpg", "01/0100.jpg", "01/01001.JPG"]) {
      expect(languageUrl(path), path).toBeNull();
      expect(appLanguageUrl(path), path).toBeNull();
      expect(isLanguagePath(path), path).toBe(false);
    }
    for (const url of [
      `${LANGUAGE_BUCKET}/`,
      `${LANGUAGE_BUCKET}/?list-type=2`,
      `${LANGUAGE_BUCKET}/01/01001.jpg?x=1`,
      `${LANGUAGE_BUCKET}/01/01001.jpg#x`,
      `${LANGUAGE_BUCKET}/01/01001.png`,
      `${LANGUAGE_BUCKET}/01/../01/01001.jpg/x`,
      `${LANGUAGE_BUCKET}/02/01001.jpg`,
      `${LANGUAGE_BUCKET.replace("https:", "http:")}/01/01001.jpg`,
      `${LANGUAGE_BUCKET.replace("https://", "https://user:pw@")}/01/01001.jpg`,
      `${LANGUAGE_BUCKET.replace("amazonaws.com", "amazonaws.com:8443")}/01/01001.jpg`,
      "https://other-bucket.s3.eu-north-1.amazonaws.com/01/01001.jpg",
      "https://s3.eu-north-1.amazonaws.com/il-signore-degli-anelli-lcg/01/01001.jpg",
    ]) {
      expect(allowRequest(url, false), url).toBe(false);
    }
  });

  // The Spanish and German pictures' one address (docs/architecture.md, Language pictures on every platform): the site and /pictures/<language>/<sha256>, equal to the one the phone asks.
  it("lets one Spanish or German picture's address through and nothing wider on the site", () => {
    const sha = "0123456789abcdef".repeat(4);
    expect([FAN_MADE_SITE, SITE_PICTURES_PATH]).toEqual([APP_SITE, APP_SITE_PICTURES_PATH]);
    for (const language of SITE_LANGUAGES) {
      expect(siteLanguageUrl(language, sha)).toBe(appSiteUrl(`${language}/${sha}`));
      expect(sitePicturesPath(language)).toBe(picturesPathOf(language));
      expect(allowRequest(siteLanguageUrl(language, sha), false), language).toBe(true);
    }
    for (const url of [
      `${FAN_MADE_SITE}/pictures/it/${sha}`,
      `${FAN_MADE_SITE}/pictures/fr/${sha}`,
      `${FAN_MADE_SITE}/pictures/es/`,
      `${FAN_MADE_SITE}/pictures/es`,
      `${FAN_MADE_SITE}/pictures/${sha}`,
      `${FAN_MADE_SITE}/pictures/es/${sha}/x`,
      `${FAN_MADE_SITE}/pictures/es/${sha}.jpg`,
      `${FAN_MADE_SITE}/pictures/es/${sha}?x=1`,
      `${FAN_MADE_SITE}/pictures/es/${sha}#x`,
      `${FAN_MADE_SITE}/pictures/es/${sha.toUpperCase()}`,
      `${FAN_MADE_SITE}/pictures/es/${sha.slice(1)}`,
      `${FAN_MADE_SITE}/pictures/es/%2e%2e/${sha}`,
      `${FAN_MADE_SITE.replace("https:", "http:")}/pictures/es/${sha}`,
      `${FAN_MADE_SITE.replace("https://", "https://user:pw@")}/pictures/es/${sha}`,
      `${FAN_MADE_SITE}:8443/pictures/es/${sha}`,
      `https://other.example/pictures/es/${sha}`,
    ]) {
      expect(allowRequest(url, false), url).toBe(false);
    }
  });

  // The official pictures' one address (docs/architecture.md, Official pictures on the phone and the desktop): the site's origin, the folder of its packed pictures and one file name, equal to the one the phone asks.
  it("lets one official picture's address through and nothing wider on the site", () => {
    const md5 = "0123456789abcdef0123456789abcdef";
    const name = `01001.B.${md5}.jpg`;
    expect([FAN_MADE_SITE, OFFICIAL_PATH, PICTURES_PATH]).toEqual([APP_OFFICIAL_SITE, APP_OFFICIAL_PATH, APP_PICTURES_PATH]);
    expect(officialUrl(name)).toBe(appOfficialUrl(name));
    expect(allowRequest(officialUrl(name), false)).toBe(true);
    for (const url of [
      "https://ringsplayer.app/assets/assets/scans/",
      "https://ringsplayer.app/assets/assets/scans/01001.jpg",
      `https://ringsplayer.app/assets/assets/scans/01001.${md5}.gif`,
      `https://ringsplayer.app/assets/assets/scans/x/${name}`,
      `https://ringsplayer.app/assets/assets/scans/${name}?x=1`,
      `https://ringsplayer.app/assets/assets/scans/${name}#x`,
      `https://ringsplayer.app/assets/assets/scans/../${name}`,
      `https://ringsplayer.app/assets/assets/music/${name}`,
      `https://ringsplayer.app/assets/${name}`,
      "https://ringsplayer.app/offline-files.json",
      `http://ringsplayer.app/assets/assets/scans/${name}`,
      `https://www.ringsplayer.app/assets/assets/scans/${name}`,
      `https://user@ringsplayer.app/assets/assets/scans/${name}`,
      `https://ringsplayer.app:8443/assets/assets/scans/${name}`,
      `https://other.test/assets/assets/scans/${name}`,
    ])
      expect(allowRequest(url, false), url).toBe(false);
    for (const each of [name, "01001.jpg", `../x.${md5}.jpg`, `a/b.${md5}.jpg`, `01001.${md5.toUpperCase()}.jpg`, ""]) expect(isPictureName(each), each).toBe(appIsPictureName(each));
  });

  it("opens the fan-made publishers' site and support page, and no other page of theirs", () => {
    const pages = Object.values(FAN_MADE_PUBLISHERS).flatMap((publisher) => [new URL(publisher.site).href, new URL(publisher.supportUrl).href]);
    expect([...PUBLISHER_PAGES].sort()).toEqual([...pages].sort());
    for (const page of pages) expect(allowExternal(page), page).toBe(true);
    for (const url of ["https://alongextendedparty.com/other/", "http://alongextendedparty.com/", "https://alongextendedparty.com.evil.test/", "https://user@alongextendedparty.com/", "https://alongextendedparty.com:8443/"]) expect(allowExternal(url), url).toBe(false);
  });

  it("opens the project's Discord invite in the browser, and no other invite", () => {
    expect(DISCORD_INVITE).toBe(INVITE_URL);
    expect(allowExternal(DISCORD_INVITE)).toBe(true);
    // A post in the server, as the app's own check takes it (postLink), and nothing else on discord.com.
    const posted = "https://discord.com/channels/1234567890123/2234567890123/3234567890123";
    expect(postLink(posted)).toBe(posted);
    expect(allowExternal(posted)).toBe(true);
    for (const url of ["https://discord.com/", "https://discord.com/channels/@me", `${posted}/x`, `${posted}?a=1`, "https://discord.com/api/v10/channels/1234567890123/2234567890123/3234567890123", "https://discord.com.evil.test/channels/1234567890123/2234567890123/3234567890123"]) {
      expect(allowExternal(url), url).toBe(false);
      expect(postLink(url), url).toBeNull();
    }
    for (const url of ["https://discord.gg/other", "http://discord.gg/d3jWHRd8ZE", "https://discord.gg/d3jWHRd8ZE/x", "https://discord.com/invite/d3jWHRd8ZE", "https://discord.gg.evil.test/d3jWHRd8ZE"]) expect(allowExternal(url), url).toBe(false);
  });

  // The sign-in is the one address on the account host that opens in the system browser (src/screens/account/sign-in-run.ts): its path and its query keys are exact.
  it("opens the account server's sign-in address and nothing else on that host", () => {
    const challenge = "a".repeat(43);
    for (const url of [`${ACCOUNT_SITE}/sign-in/google?challenge=${challenge}&return=poll`, `${ACCOUNT_SITE}/sign-in/discord?challenge=${challenge}&return=poll`, `${ACCOUNT_SITE}/sign-in/discord?challenge=${challenge}&return=poll&link=abc_DEF-123`]) expect(allowExternal(url), url).toBe(true);
    const refused = [
      `${ACCOUNT_SITE}/sign-in/google`,
      `${ACCOUNT_SITE}/sign-in/google?return=poll`,
      `${ACCOUNT_SITE}/sign-in/github?challenge=${challenge}&return=poll`,
      `${ACCOUNT_SITE}/sign-in/google/?challenge=${challenge}&return=poll`,
      `${ACCOUNT_SITE}/sign-in/google?challenge=${challenge}&return=poll&next=https://evil.test`,
      `${ACCOUNT_SITE}/sign-in/google?challenge=${challenge}&challenge=${challenge}&return=poll`,
      `${ACCOUNT_SITE}/sign-in/google?challenge=${challenge}&return=poll#x`,
      `${ACCOUNT_SITE}/callback/google?challenge=${challenge}&return=poll`,
      `${ACCOUNT_SITE}/save`,
      `${ACCOUNT_SITE}/`,
      `http://account.ringsplayer.app/sign-in/google?challenge=${challenge}&return=poll`,
      `https://user@account.ringsplayer.app/sign-in/google?challenge=${challenge}&return=poll`,
      `https://account.ringsplayer.app:8443/sign-in/google?challenge=${challenge}&return=poll`,
      `https://account.ringsplayer.app.evil.test/sign-in/google?challenge=${challenge}&return=poll`,
      `https://www.account.ringsplayer.app/sign-in/google?challenge=${challenge}&return=poll`,
      `https://ringsplayer.app/sign-in/google?challenge=${challenge}&return=poll`,
    ];
    for (const url of refused) expect(allowExternal(url), url).toBe(false);
    expect(allowRequest(`${ACCOUNT_SITE}/sign-in/google?challenge=${challenge}&return=poll`, false)).toBe(false);
  });

  it("refuses every other link", () => {
    for (const url of ["https://github.com/", "https://github.com/someone-else/repo", "https://github.com/j-jmnz/middle-earth-player-evil", "http://github.com/j-jmnz/middle-earth-player", "https://evil.test/j-jmnz/middle-earth-player", "https://github.com.evil.test/j-jmnz/middle-earth-player", "https://user@github.com/j-jmnz/middle-earth-player", "javascript:alert(1)", "file:///etc/passwd", "mailto:x@y.z", "nope"]) expect(allowExternal(url), url).toBe(false);
    expect(allowExternal("https://github.com/j-jmnz/middle-earth-player/issues")).toBe(true);
    expect(allowExternal(releasePageUrl("0.5.0"))).toBe(true);
  });
});

describe("allowPermission", () => {
  it("denies every request but notifications and writing text to the clipboard", () => {
    expect(allowPermission()).toBe(false);
    for (const permission of ["clipboard-read", "media", "geolocation", "fullscreen", "openExternal", "unknown"]) expect(allowPermission(permission)).toBe(false);
    expect(allowPermission("clipboard-sanitized-write")).toBe(true);
    expect(allowPermission("notifications")).toBe(true);
  });
});

describe("the deck import's endpoints", () => {
  it("are all allowed, read from the import's own code", () => {
    const source = readFileSync(path.join(ROOT, "src/screens/deck/import.ts"), "utf8");
    const urls = [...source.matchAll(/`(https:\/\/ringsdb\.com\/api\/[^`$]*)\$\{/g)].map((match) => `${match[1]}1`);
    expect(urls.length).toBeGreaterThanOrEqual(3);
    for (const url of urls) expect(allowRequest(url, false), url).toBe(true);
    expect(RINGSDB_PATHS.length).toBe(2);
  });
});
