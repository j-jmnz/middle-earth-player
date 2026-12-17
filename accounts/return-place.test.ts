// The place a sign-in returns to (accounts/return-place.ts): each allowed shape through the web and the phone returns, the places that fall back to the Saves page, and no open redirect.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { placeRoute, readPlace } from "./return-place.ts";
import { SCENARIO_IDS } from "./share-ids.generated.ts";
import { finishBrowsing, makeKit, pkce, send, stubProviders, WEB_ORIGIN, type Kit, type Reply } from "./test-kit.ts";

let kit: Kit;
beforeEach(() => {
  kit = makeKit();
  stubProviders({ "g-1": { provider: "google", id: "google-sub-1", label: "frodo@shire.example" } });
});
afterEach(() => vi.unstubAllGlobals());

const SCENARIO = [...SCENARIO_IDS][0] ?? "";
const CODE = "AbCdEfGhIjKlMnOpQrStUv";
const SAVES_WEB = `${WEB_ORIGIN}/settings/saves`;
const SAVES_APP = "middleearthplayer://settings/saves";

/** A sign-in with `place` in its address, up to where the browser leaves: the callback's answer, and what Continue answers for the phone. */
async function returning(kind: "web" | "app", place: string | null, code = "g-1"): Promise<{ at: string; claim: string; confirm: Reply | null }> {
  const { challenge } = await pkce();
  const extra = place === null ? "" : `&place=${encodeURIComponent(place)}`;
  const start = await send(kit.env, "GET", `/sign-in/google?challenge=${challenge}&return=${kind}${extra}`);
  expect(start.status).toBe(302);
  const state = new URL(start.headers.get("location") ?? "").searchParams.get("state");
  const callback = await send(kit.env, "GET", `/callback/google?state=${state}&code=${code}`);
  const done = await finishBrowsing(kit.env, callback);
  const location = done.back.headers.get("location") ?? "";
  return { at: location.split("?")[0] ?? "", claim: new URL(location).searchParams.get("claim") ?? "", confirm: done.confirm };
}

describe("a place in the sign-in", () => {
  it("returns the web app to the standalone briefing, to a table by its room code, and to the Saves page with none", async () => {
    expect((await returning("web", `briefing:${SCENARIO}`)).at).toBe(`${WEB_ORIGIN}/standalone/briefing/${SCENARIO}`);
    expect((await returning("web", `room:${CODE}`)).at).toBe(`${WEB_ORIGIN}/online/${CODE}`);
    expect((await returning("web", "saves")).at).toBe(SAVES_WEB);
    expect((await returning("web", null)).at).toBe(SAVES_WEB);
  });

  it("returns the phone to the same places through its scheme, after the confirm page", async () => {
    const briefing = await returning("app", `briefing:${SCENARIO}`);
    expect(briefing.at).toBe(`middleearthplayer://standalone/briefing/${SCENARIO}`);
    expect(briefing.confirm?.text).toContain("app on a phone");
    expect((await returning("app", `room:${CODE}`)).at).toBe(`middleearthplayer://online/${CODE}`);
    expect((await returning("app", "saves")).at).toBe(SAVES_APP);
    expect((await returning("app", null)).at).toBe(SAVES_APP);
  });

  it("hands the claim as before, and the confirm page does not show the place", async () => {
    const flow = await returning("app", `room:${CODE}`);
    expect(flow.claim).not.toBe("");
    expect(flow.confirm?.text).not.toContain(CODE);
    expect((await returning("web", `room:${CODE}`)).claim.length).toBeGreaterThan(30);
  });

  it("returns a refused or cancelled sign-in to the place, with no claim", async () => {
    const web = await returning("web", `room:${CODE}`, "wrong-code");
    expect(web.at).toBe(`${WEB_ORIGIN}/online/${CODE}`);
    expect(web.claim).toBe("");
  });

  it("does not use a place for the desktop's code page", async () => {
    const { challenge } = await pkce();
    const start = await send(kit.env, "GET", `/sign-in/google?challenge=${challenge}&return=poll&place=room:${CODE}`);
    const state = new URL(start.headers.get("location") ?? "").searchParams.get("state");
    const done = await finishBrowsing(kit.env, await send(kit.env, "GET", `/callback/google?state=${state}&code=g-1`));
    expect(done.back.status).toBe(200);
    expect(done.claim).toMatch(/^[A-Z0-9 ]+$/);
  });

  it("carries the place in the sealed state only: nothing is stored for it", async () => {
    const { challenge } = await pkce();
    const before = kit.db.dump();
    await send(kit.env, "GET", `/sign-in/google?challenge=${challenge}&return=web&place=room:${CODE}`);
    expect(kit.db.dump()).toBe(before);
  });
});

describe("a place that is not on the list falls back to the Saves page, and never into the address", () => {
  const hostile = [
    "https://evil.example",
    "https://evil.example/online/x",
    "//evil.example",
    "/\\evil.example",
    "javascript:alert(1)",
    "data:text/html,x",
    "middleearthplayer://settings/saves",
    "settings/saves",
    "/settings/saves",
    "../../settings",
    "briefing:../../x",
    "briefing:no-such-scenario-at-all",
    `briefing:${SCENARIO}/../x`,
    `briefing:${SCENARIO}?x=1`,
    `briefing:${SCENARIO.toUpperCase()}`,
    `room:${CODE}x`,
    `room:${CODE.slice(1)}`,
    `room:${CODE.slice(0, 21)}!`,
    `room:${CODE.slice(0, 21)}/`,
    `room:${CODE.slice(0, 21)}.`,
    `room:${CODE}/../x`,
    `room:${CODE}\r\nSet-Cookie: a=b`,
    `room:${CODE}\n`,
    "room:",
    "room:ünïcödé".padEnd(22, "a"),
    "room:%2e%2e%2f%2e%2e%2f%2e%2e%2f%2e%2e%2f",
    `room:${"A".repeat(5000)}`,
    `briefing:${"a".repeat(5000)}`,
    "ROOM:AbCdEfGhIjKlMnOpQrStUv",
    " room:AbCdEfGhIjKlMnOpQrStUv",
  ];

  it("returns every hostile value to the Saves page on both returns", async () => {
    for (const place of hostile) {
      for (const [kind, saves] of [["web", SAVES_WEB], ["app", SAVES_APP]] as const) {
        const answer = await returning(kind, place);
        expect(answer.at, `${kind} ${place}`).toBe(saves);
      }
    }
  });

  it("never lets the raw value reach the address, in any form", async () => {
    for (const place of hostile) {
      const web = await returning("web", place);
      expect(web.at.startsWith(`${WEB_ORIGIN}/`)).toBe(true);
      expect(new URL(web.at).origin).toBe(WEB_ORIGIN);
      expect(web.at).not.toContain("evil");
      expect(web.at).not.toContain("..");
    }
  });

  it("does not take a place twice or in an array: the first is the one read, and a repeated name reads as one value", async () => {
    const { challenge } = await pkce();
    const start = await send(kit.env, "GET", `/sign-in/google?challenge=${challenge}&return=web&place=https://evil.example&place=room:${CODE}`);
    const state = new URL(start.headers.get("location") ?? "").searchParams.get("state");
    const done = await send(kit.env, "GET", `/callback/google?state=${state}&code=g-1`);
    expect(done.headers.get("location")?.startsWith(SAVES_WEB)).toBe(true);
  });
});

describe("readPlace and placeRoute", () => {
  it("rebuild a place from its validated parts and turn it into a route of the app", () => {
    expect(readPlace(`briefing:${SCENARIO}`)).toBe(`briefing:${SCENARIO}`);
    expect(readPlace(`room:${CODE}`)).toBe(`room:${CODE}`);
    expect(readPlace("lobby")).toBe("lobby");
    expect(readPlace("lobby:x")).toBeNull();
    expect(placeRoute("lobby")).toBe("online/public");
    for (const none of [null, undefined, 5, {}, "saves", "", "room", "briefing:"]) expect(readPlace(none)).toBeNull();
    expect(placeRoute(null)).toBe("settings/saves");
    expect(placeRoute(`briefing:${SCENARIO}`)).toBe(`standalone/briefing/${SCENARIO}`);
    expect(placeRoute(`room:${CODE}`)).toBe(`online/${CODE}`);
    expect(placeRoute("room:evil/../x")).toBe("settings/saves");
  });
});
