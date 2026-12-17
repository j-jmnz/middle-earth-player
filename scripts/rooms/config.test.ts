// What `pnpm rooms deploy` reads from the real rooms/wrangler.toml, and what it counts as the room server answering.
import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { targetPart } from "../accounts/config.ts";
import { deployArgs } from "../webapp/wrangler.ts";
import { answersAsServer, copiedFromTest, productionHost } from "./config.ts";

const TOML = readFileSync(path.join(import.meta.dirname, "..", "..", "rooms", "wrangler.toml"), "utf8");

describe("rooms/wrangler.toml", () => {
  it("serves the production target at rooms.ringsplayer.app, with its own Worker, dataset and no request log", () => {
    expect(productionHost(TOML)).toBe("rooms.ringsplayer.app");
    const production = targetPart(TOML, "production");
    expect(production).toContain("custom_domain = true");
    expect(production).toMatch(/observability\]\nenabled = false/);
    expect(production).toContain('service = "ringsplayer-accounts"');
    expect(copiedFromTest(TOML)).toEqual([]);
  });

  it("deploys the test target with no environment and production with --env production", () => {
    expect(deployArgs("test", false)).toEqual(["deploy"]);
    expect(deployArgs("production", false)).toEqual(["deploy", "--env", "production"]);
  });

  it("binds the account server's RoomDesk on both targets, and the account server binds no room Worker (docs/development.md, The room server on Cloudflare, The reverse binding)", () => {
    for (const target of ["test", "production"] as const) expect(targetPart(TOML, target)).toMatch(/binding = "DESK"\nservice = "[a-z-]+"\nentrypoint = "RoomDesk"/);
    expect(readFileSync(path.join(import.meta.dirname, "..", "..", "accounts", "wrangler.toml"), "utf8")).not.toMatch(/service = "(middle-earth|ringsplayer)-rooms"/);
  });
});

describe("answersAsServer", () => {
  it("accepts 426 and nothing else", () => {
    expect(answersAsServer(426)).toBe(true);
    for (const status of [0, 200, 401, 403, 404, 405, 500, 522]) expect(answersAsServer(status), String(status)).toBe(false);
  });
});
