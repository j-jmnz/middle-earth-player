import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { APP_ORIGIN } from "../desktop/identity.ts";
import { originAllowed } from "./origins.ts";

const LIST = "https://app.example, app://middle-earth-player";
const OWN = "https://rooms.example";

describe("the Origin of an upgrade request", () => {
  it("allows the app's origins and a request with none, and refuses any other", () => {
    expect(originAllowed("https://app.example", LIST, OWN)).toBe(true);
    expect(originAllowed("app://middle-earth-player", LIST, OWN)).toBe(true);
    expect(originAllowed(null, LIST, OWN)).toBe(true);
    expect(originAllowed("https://evil.example", LIST, OWN)).toBe(false);
    expect(originAllowed("https://app.example.evil.example", LIST, OWN)).toBe(false);
    expect(originAllowed("null", LIST, OWN)).toBe(false);
    expect(originAllowed("https://app.example", "", OWN)).toBe(false);
  });

  it("allows the room server's own origin, which a phone app built on React Native sends, and no address like it", () => {
    expect(originAllowed(OWN, LIST, OWN)).toBe(true);
    expect(originAllowed(OWN, "", OWN)).toBe(true);
    expect(originAllowed("http://rooms.example", LIST, OWN)).toBe(false);
    expect(originAllowed("https://rooms.example.evil.example", LIST, OWN)).toBe(false);
    expect(originAllowed("https://rooms.example:8443", LIST, OWN)).toBe(false);
  });
});

describe("the desktop app's origin", () => {
  it("is in the allowed list of each target of rooms/wrangler.toml, so the desktop window may open a socket", () => {
    const toml = readFileSync(path.join(import.meta.dirname, "wrangler.toml"), "utf8");
    const lists = [...toml.matchAll(/^ALLOWED_ORIGINS = "([^"]*)"/gm)].map((match) => match[1] ?? "");
    expect(lists).toHaveLength(2);
    for (const list of lists) {
      expect(originAllowed(APP_ORIGIN, list, OWN), list).toBe(true);
      expect(originAllowed(`${APP_ORIGIN}.evil.example`, list, OWN)).toBe(false);
    }
  });
});
