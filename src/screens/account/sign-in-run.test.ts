// The sign-in, link, join, sign-out and delete (sign-in-run.ts) against the real account server: no network, the Worker over the test kit's D1 and R2, and a stub provider.
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { send } from "../../../accounts/test-kit";
import { claimFromAddress } from "./claim";
import { ACCOUNT_HOST } from "./host";
import { addProvider, cancelSignIn, finishSignIn, join, loadSession, refreshSession, signIn, signOut, deleteAccount } from "./sign-in-run";
import { browser, kinds, serverIo, startServer, stopServer, type Server } from "./test-server";
import { NOW, testIo } from "./test-io";

let server: Server;
beforeEach(() => {
  server = startServer();
});
afterEach(stopServer);

describe("signing in", () => {
  it("opens the provider by way of the server with the hash of a verifier, and collects the session with the claim, for each return kind", async () => {
    for (const returnKind of kinds) {
      const io = serverIo(server, { returnKind });
      expect(await signIn(io, "google")).toBeNull();
      expect(io.session.getState().state).toEqual({ kind: "signing-in", provider: "google", returnKind, adding: false });
      const opened = new URL(io.opened[0] ?? "");
      expect(`${opened.origin}${opened.pathname}`).toBe(`${ACCOUNT_HOST}/sign-in/google`);
      expect(opened.searchParams.get("return")).toBe(returnKind);
      const verifier = (await io.pending.peek())?.verifier ?? "";
      expect(verifier).toMatch(/^[A-Za-z0-9_-]{43}$/);
      expect(opened.searchParams.get("challenge")).not.toContain(verifier);
      const claim = await browser(server, io.opened[0] ?? "", "g-1");
      expect(claim).not.toBe("");
      const said = await finishSignIn(io, claim);
      expect(said).toEqual({ text: "You are signed in.", failed: false });
      expect(io.session.getState().state).toMatchObject({ kind: "signed-in", label: "frodo@shire.example", provider: "google", providers: ["google"] });
      expect(await io.tokens.read()).toMatchObject({ label: "frodo@shire.example" });
      expect((await io.tokens.read()).token).toMatch(/^[A-Za-z0-9_-]{30,}$/);
      expect(await io.pending.peek()).toBeNull();
    }
  });

  it("sends the return place of a briefing or a room, and none for the Saves page or for the desktop's typed code", async () => {
    const code = "C".repeat(22);
    const app = serverIo(server, { returnKind: "app" });
    await signIn(app, "google");
    await signIn(app, "google", "saves");
    await signIn(app, "google", "briefing:the-hunt-for-gollum");
    await signIn(app, "discord", `room:${code}`);
    expect(app.opened.map((url) => new URL(url).searchParams.get("place"))).toEqual([null, null, "briefing:the-hunt-for-gollum", `room:${code}`]);
    const desktop = serverIo(server, { returnKind: "poll" });
    await signIn(desktop, "google", "briefing:the-hunt-for-gollum");
    expect(new URL(desktop.opened[0] ?? "").searchParams.has("place")).toBe(false);
    const web = serverIo(server, { returnKind: "web" });
    await signIn(web, "google", "briefing:the-hunt-for-gollum");
    const claim = await browser(server, web.opened[0] ?? "", "g-1");
    expect((await finishSignIn(web, claim))?.failed).toBe(false);
  });

  it("never puts the token or the verifier in an address the client opens or reads", async () => {
    const io = serverIo(server, { returnKind: "app" });
    await signIn(io, "discord");
    const verifier = (await io.pending.peek())?.verifier ?? "";
    expect(io.opened[0]).not.toContain(verifier);
    const claim = await browser(server, io.opened[0] ?? "", "d-1");
    await finishSignIn(io, claim);
    expect(JSON.stringify(io.opened)).not.toContain((await io.tokens.read()).token ?? "x");
  });

  it("takes a web address with the claim, and a short code typed in lower case with a space", async () => {
    const web = serverIo(server, { returnKind: "web" });
    await signIn(web, "google");
    const claim = await browser(server, web.opened[0] ?? "", "g-1");
    expect(claimFromAddress(`https://web.example/settings/saves?claim=${claim}`)).toBe(claim);
    const desktop = serverIo(server, { returnKind: "poll" });
    await signIn(desktop, "discord");
    const code = await browser(server, desktop.opened[0] ?? "", "d-1");
    expect(code).toMatch(/^[2-9A-Z]{4} [2-9A-Z]{4}$/);
    expect((await finishSignIn(desktop, code.toLowerCase()))?.failed).toBe(false);
  });

  it("holds the sign-in for another try after a wrong code, and drops it when the server deleted the grant", async () => {
    const io = serverIo(server, { returnKind: "poll" });
    await signIn(io, "google");
    const code = await browser(server, io.opened[0] ?? "", "g-1");
    const wrong = await finishSignIn(io, "AAAA BBBB");
    expect(wrong).toEqual({ text: "That code did not work. Check it and try again, or start the sign-in again.", failed: true });
    expect(await io.pending.peek()).not.toBeNull();
    expect(io.session.getState().state.kind).toBe("signing-in");
    expect((await finishSignIn(io, code))?.failed).toBe(false);
  });

  it("says no sign-in waits when there is none, and sends nothing", async () => {
    const io = testIo();
    expect(await finishSignIn(io, "ABCD EFGH")).toEqual({ text: "No sign-in is waiting. Start it again.", failed: true });
  });

  it("gives nothing for a refused sign-in: no claim, and cancel goes back to signed out", async () => {
    const io = serverIo(server, { returnKind: "app" });
    await signIn(io, "google");
    expect(await browser(server, io.opened[0] ?? "", "wrong-code")).toBe("");
    expect((await finishSignIn(io, "nothing"))?.failed).toBe(true);
    expect(await cancelSignIn(io)).toEqual({ text: "The sign-in was cancelled.", failed: false });
    expect(io.session.getState().state).toEqual({ kind: "signed-out" });
    expect(await io.pending.peek()).toBeNull();
  });

  it("says so when this device has no random source or the browser cannot open, and keeps no pending sign-in", async () => {
    const noRandom = serverIo(server, {
      random: () => {
        throw new Error("no crypto");
      },
    });
    expect((await signIn(noRandom, "google"))?.failed).toBe(true);
    expect(await noRandom.pending.peek()).toBeNull();
    const noBrowser = serverIo(server, {
      open: async () => {
        throw new Error("no browser");
      },
    });
    expect(await signIn(noBrowser, "google")).toEqual({ text: "The browser could not be opened.", failed: true });
    expect(await noBrowser.pending.peek()).toBeNull();
    expect(noBrowser.session.getState().state).toEqual({ kind: "signed-out" });
  });

  it("does not sign in when the device cannot keep the token", async () => {
    const io = serverIo(server);
    await signIn(io, "google");
    const claim = await browser(server, io.opened[0] ?? "", "g-1");
    io.tokens.merge = async () => {
      throw new Error("blocked");
    };
    expect((await finishSignIn(io, claim))?.failed).toBe(true);
    expect(io.session.getState().state.kind).toBe("signed-out");
  });
});

async function signedIn(provider: "google" | "discord", code: string) {
  const io = serverIo(server);
  await signIn(io, provider);
  await finishSignIn(io, await browser(server, io.opened[0] ?? "", code));
  return io;
}

describe("the second provider", () => {
  it("adds Discord to the Google account with a link code, and a second sign-in with Discord finds the same account", async () => {
    const io = await signedIn("google", "g-1");
    expect(await addProvider(io, "discord")).toBeNull();
    expect(io.session.getState().state).toMatchObject({ kind: "signing-in", provider: "discord", adding: true });
    expect(io.opened[1]).toContain("link=");
    const said = await finishSignIn(io, await browser(server, io.opened[1] ?? "", "d-1"));
    expect(said).toEqual({ text: "Discord is added to your account.", failed: false });
    expect(io.session.getState().state).toMatchObject({ kind: "signed-in", providers: ["google", "discord"] });
    expect((await io.tokens.read()).providers).toEqual(["google", "discord"]);
    const again = await signedIn("discord", "d-1");
    expect((await again.tokens.read()).providers).toEqual(["google", "discord"]);
    expect(server.kit.db.rows("SELECT id FROM accounts")).toHaveLength(1);
  });

  it("says an account has one sign-in of each kind when the link meets a second identity of a provider it has", async () => {
    const io = await signedIn("google", "g-1");
    await addProvider(io, "google");
    const said = await finishSignIn(io, await browser(server, io.opened[1] ?? "", "g-2"));
    expect(said).toEqual({ text: "Your account has a different Google sign-in already. An account has one sign-in of each kind.", failed: true });
    expect(server.kit.db.rows("SELECT * FROM identities")).toHaveLength(1);
  });

  it("adds nothing to the account when the sign-in is never collected", async () => {
    const io = await signedIn("google", "g-1");
    await addProvider(io, "discord");
    expect(await browser(server, io.opened[1] ?? "", "d-1")).not.toBe("");
    expect(server.kit.db.rows("SELECT * FROM identities")).toHaveLength(1);
  });

  it("says the session ended when adding is asked with a token the server no longer knows", async () => {
    const io = await signedIn("google", "g-1");
    await send(server.kit.env, "DELETE", "/session", { token: (await io.tokens.read()).token ?? "" });
    expect((await addProvider(io, "discord"))?.failed).toBe(true);
    expect(io.session.getState().state).toEqual({ kind: "ended" });
  });

  it("asks which online save to keep when the provider has an account of its own, and joins on the answer", async () => {
    const google = await signedIn("google", "g-1");
    const discord = await signedIn("discord", "d-1");
    await addProvider(google, "discord");
    const said = await finishSignIn(google, await browser(server, google.opened[1] ?? "", "d-1"));
    // The join row says what it asks, so the sentence is not said a second time under it.
    expect(said).toBeNull();
    const state = google.session.getState().state;
    expect(state.kind).toBe("joining");
    if (state.kind !== "joining") return;
    expect(state).toMatchObject({ provider: "discord", mine: null, other: null });
    expect(await join(google, state.ticket, "theirs")).toEqual({ text: "The accounts are joined.", failed: false });
    expect(google.session.getState().state).toMatchObject({ kind: "signed-in", providers: ["google", "discord"] });
    // The other account is gone: its session is refused.
    await refreshSession(discord);
    expect(discord.session.getState().state).toEqual({ kind: "ended" });
  });

  it("can drop a join the player does not answer", async () => {
    const google = await signedIn("google", "g-1");
    await signedIn("discord", "d-1");
    await addProvider(google, "discord");
    await finishSignIn(google, await browser(server, google.opened[1] ?? "", "d-1"));
    await cancelSignIn(google);
    expect(google.session.getState().state.kind).toBe("signed-in");
  });
});

describe("the session", () => {
  it("is read from the device when the page opens, and ends without a call when its time has passed", async () => {
    const io = await signedIn("google", "g-1");
    const reopened = serverIo(server, { tokens: io.tokens, now: () => NOW });
    await loadSession(reopened);
    expect(reopened.session.getState().state).toMatchObject({ kind: "signed-in", label: "frodo@shire.example" });
    const late = serverIo(server, { tokens: io.tokens, now: () => Date.now() + 100 * 24 * 3600 * 1000 });
    await loadSession(late);
    expect(late.session.getState().state).toEqual({ kind: "ended" });
    expect((await io.tokens.read()).token).toBeNull();
  });

  it("signs out: the device forgets everything, the server ends the session, the account stays", async () => {
    const io = await signedIn("google", "g-1");
    const token = (await io.tokens.read()).token ?? "";
    await io.tokens.merge({ revision: "r", auto: true });
    expect(await signOut(io)).toEqual({ text: "You are signed out. Your saves and the online save are as they were.", failed: false });
    expect(io.session.getState().state).toEqual({ kind: "signed-out" });
    expect(await io.tokens.read()).toMatchObject({ token: null, revision: null, auto: false });
    expect((await send(server.kit.env, "GET", "/session", { token })).status).toBe(401);
    expect(server.kit.db.rows("SELECT id FROM accounts")).toHaveLength(1);
  });

  it("signs out on the device even when the server cannot be reached", async () => {
    const io = await signedIn("google", "g-1");
    io.fetch = async () => {
      throw new TypeError("offline");
    };
    await signOut(io);
    expect((await io.tokens.read()).token).toBeNull();
  });

  it("deletes the account and everything of it, and a refused delete changes nothing", async () => {
    const io = await signedIn("google", "g-1");
    const real = io.fetch;
    io.fetch = async () => {
      throw new TypeError("offline");
    };
    expect(await deleteAccount(io)).toEqual({ text: "The account server cannot be reached. Check your connection and try again.", failed: true });
    expect((await io.tokens.read()).token).not.toBeNull();
    io.fetch = real;
    expect(await deleteAccount(io)).toEqual({ text: "The account and the online save are deleted.", failed: false });
    expect(io.session.getState().state).toEqual({ kind: "signed-out" });
    expect(await io.tokens.read()).toMatchObject({ token: null });
    expect(server.kit.db.rows("SELECT id FROM accounts")).toHaveLength(0);
  });
});
