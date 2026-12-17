// The sign-in's return to a briefing or a room (return.ts) against the real account server: the choices wait through the sign-in and come back once, on every return kind, and nothing runs while online play is not live.
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { claimFromAddress } from "../account/claim";
import { memoryStorage, NOW, testIo } from "../account/test-io";
import { browser, kinds, serverIo, startServer, stopServer, type Server } from "../account/test-server";
import { PENDING_MS } from "../account/pending";
import { briefingPlace, choicesKeeper, finishBriefingReturn, finishInviteReturn, roomPlace, signInFromBriefing, signInFromInvite } from "./return";

let server: Server;
beforeEach(() => {
  server = startServer();
});
afterEach(stopServer);

const SCENARIO = "the-hunt-for-gollum";
const CODE = "C".repeat(22);
const choices = { seats: "online", difficulty: "Hard", deckId: "deck-1", isPublic: false };

describe("the places", () => {
  it("names a briefing and a room as the account server reads them", () => {
    expect(briefingPlace(SCENARIO)).toBe(`briefing:${SCENARIO}`);
    expect(roomPlace(CODE)).toBe(`room:${CODE}`);
  });
});

describe("the choices", () => {
  it("keeps them for their scenario once, and not for another", () => {
    const keeper = choicesKeeper(() => null);
    keeper.keep(SCENARIO, choices);
    expect(keeper.peek("other")).toBeNull();
    expect(keeper.peek(SCENARIO)).toEqual(choices);
    expect(keeper.take(SCENARIO)).toEqual(choices);
    expect(keeper.take(SCENARIO)).toBeNull();
  });

  it("keeps them in the tab's session storage, so a page that reloads still has them", () => {
    const storage = memoryStorage();
    choicesKeeper(() => storage).keep(SCENARIO, choices);
    expect(storage.items.size).toBe(1);
    expect(choicesKeeper(() => storage).take(SCENARIO)).toEqual(choices);
    expect(storage.items.size).toBe(0);
  });

  it("drops them after the sign-in's own wait, and falls back to memory when the storage refuses", () => {
    const clock = { at: NOW };
    const keeper = choicesKeeper(() => null, () => clock.at);
    keeper.keep(SCENARIO, choices);
    clock.at += PENDING_MS + 1;
    expect(keeper.peek(SCENARIO)).toBeNull();
    const blocked = {
      getItem: (): string | null => {
        throw new Error("blocked");
      },
      setItem: (): void => {
        throw new Error("blocked");
      },
      removeItem: (): void => {
        throw new Error("blocked");
      },
    };
    const held = choicesKeeper(() => blocked);
    held.keep(SCENARIO, choices);
    expect(held.take(SCENARIO)).toEqual(choices);
  });
});

describe("the return", () => {
  it("returns to the briefing with every choice kept, for the web and the phone", async () => {
    for (const returnKind of ["web", "app"] as const) {
      const keeper = choicesKeeper(() => null);
      const io = serverIo(server, { returnKind });
      expect(await signInFromBriefing(io, "google", SCENARIO, choices, keeper, true)).toBeNull();
      const opened = new URL(io.opened[0] ?? "");
      expect(opened.searchParams.get("place")).toBe(`briefing:${SCENARIO}`);
      const claim = await browser(server, io.opened[0] ?? "", "g-1");
      expect(claimFromAddress(`?claim=${claim}`)).toBe(claim);
      const back = await finishBriefingReturn(io, claim, SCENARIO, keeper, true);
      expect(back).toEqual({ say: null, choices });
      expect(await finishBriefingReturn(io, claim, SCENARIO, keeper, true)).toMatchObject({ choices: null });
      expect(io.session.getState().state.kind).toBe("signed-in");
    }
  });

  it("keeps the choices in memory on the desktop, whose sign-in sends no place", async () => {
    const keeper = choicesKeeper(() => null);
    const io = serverIo(server, { returnKind: "poll" });
    await signInFromBriefing(io, "discord", SCENARIO, choices, keeper, true);
    expect(new URL(io.opened[0] ?? "").searchParams.has("place")).toBe(false);
    const code = await browser(server, io.opened[0] ?? "", "d-1");
    expect(await finishBriefingReturn(io, code, SCENARIO, keeper, true)).toEqual({ say: null, choices });
  });

  it("leaves the choices for another try when the sign-in does not finish", async () => {
    const keeper = choicesKeeper(() => null);
    const io = serverIo(server, { returnKind: "poll" });
    await signInFromBriefing(io, "google", SCENARIO, choices, keeper, true);
    const back = await finishBriefingReturn(io, "AAAA BBBB", SCENARIO, keeper, true);
    expect(back.say?.failed).toBe(true);
    expect(back.choices).toEqual(choices);
    expect(keeper.peek(SCENARIO)).toEqual(choices);
  });

  it("returns to the room of an invite link", async () => {
    const io = serverIo(server, { returnKind: "app" });
    await signInFromInvite(io, "google", CODE, true);
    expect(new URL(io.opened[0] ?? "").searchParams.get("place")).toBe(`room:${CODE}`);
    const claim = await browser(server, io.opened[0] ?? "", "g-1");
    expect((await finishInviteReturn(io, claim, true))?.failed).toBe(false);
    expect(io.session.getState().state.kind).toBe("signed-in");
  });

  it("does nothing while online play is not live: no choice kept, no browser opened, no sign-in finished", async () => {
    const keeper = choicesKeeper(() => null);
    const io = testIo();
    expect(await signInFromBriefing(io, "google", SCENARIO, choices, keeper, false)).toBeNull();
    expect(await signInFromInvite(io, "google", CODE, false)).toBeNull();
    expect(await finishBriefingReturn(io, "x", SCENARIO, keeper, false)).toEqual({ say: null, choices: null });
    expect(await finishInviteReturn(io, "x", false)).toBeNull();
    expect(io.opened).toEqual([]);
    expect(keeper.peek(SCENARIO)).toBeNull();
    expect(kinds).toContain("web");
  });
});
