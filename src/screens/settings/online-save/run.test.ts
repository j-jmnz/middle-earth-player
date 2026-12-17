// What the Online save group's controls do (online-save/run.ts) against the real account server with no network: the page opening sends nothing signed out, a claim from the address or a typed
// code finishes the sign-in once, the comparison follows an upload and a change, and the answer that replaces saves is taken only with the player's tap.
import { migrate } from "drizzle-orm/expo-sqlite/migrator";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import migrations from "../../../../drizzle/migrations";
import { drizzleOf, openMemory } from "../../../../test/harness/sqlite-async";
import { createSave, writeActive } from "../../data/campaign-store";
import { browser, serverIo, startServer, stopServer, type Server } from "../../account/test-server";
import { testIo } from "../../account/test-io";
import type { Answered } from "../../account/sync-run";
import { claimParam } from "../../account/address-claim";
import { EMPTY_VIEW } from "./plan";
import { FRESH_MS, answerJoin, cancel, checkAgain, enterPage, erase, getSaves, leave, setAuto, startAdd, startSignIn, takeClaim, typedCode, uploadSaves, viewOf } from "./run";

vi.mock("expo-sqlite", async () => ({ deserializeDatabaseAsync: (await import("../../../../test/harness/sqlite-async")).deserializeDatabaseAsync }));
vi.mock("drizzle-orm/expo-sqlite", async () => ({ drizzle: (await import("../../../../test/harness/sqlite-async")).drizzleOf }));

const ASKED: Answered = { asked: true, seen: null };

let server: Server;
beforeEach(() => {
  server = startServer();
});
afterEach(stopServer);

async function device(now: number) {
  const client = openMemory();
  const db = drizzleOf(client);
  await migrate(db as never, migrations as never);
  const save = createSave(db as never, "fellowship-of-the-ring", 1, { now });
  return { db: db as never as Parameters<typeof enterPage>[0], saveId: save.id };
}

describe("the page opening", () => {
  it("sends no request signed out, and reads the device's own record", async () => {
    const { db } = await device(1000);
    const fetched: string[] = [];
    const io = testIo({ fetch: async (url) => (fetched.push(url), Promise.reject(new Error("no network"))) });
    const outcome = await enterPage(db, io, EMPTY_VIEW);
    expect(fetched).toEqual([]);
    expect(io.session.getState().state).toEqual({ kind: "signed-out" });
    expect(outcome).toMatchObject({ say: null, view: { read: { kind: "none" }, auto: false } });
  });

  it("ends a session whose time passed with no request, and says it on the page's state", async () => {
    const { db } = await device(1000);
    const fetched: string[] = [];
    const io = testIo({ fetch: async (url) => (fetched.push(url), Promise.reject(new Error("no network"))) });
    await io.tokens.merge({ token: "t", expiresAt: io.now() - 1, label: "a", provider: "google", providers: ["google"] });
    await enterPage(db, io, EMPTY_VIEW);
    expect(io.session.getState().state).toEqual({ kind: "ended" });
    expect(fetched).toEqual([]);
  });

  it("asks the server nothing when a read of a few seconds ago stands, and again when it is older", async () => {
    const { db } = await device(1000);
    const io = serverIo(server, { returnKind: "app" });
    await startSignIn(db, io, "google");
    await takeClaim(db, io, await browser(server, io.opened[0] ?? "", "g-1"));
    const shown = await viewOf(db, io);
    const real = io.fetch;
    const asked: string[] = [];
    io.fetch = async (url, init) => (asked.push(url), real(url, init));
    expect((await enterPage(db, io, shown)).view).toBe(shown);
    expect(asked).toEqual([]);
    io.clock.at += FRESH_MS + 1;
    expect((await enterPage(db, io, shown)).view).not.toBe(shown);
    expect(asked).toHaveLength(1);
  });

  it("runs the automatic upload in the web app only, before it reads the online save, and shows the time of the last upload", async () => {
    const { db, saveId } = await device(1000);
    const io = serverIo(server, { returnKind: "app" });
    await startSignIn(db, io, "google");
    await takeClaim(db, io, await browser(server, io.opened[0] ?? "", "g-1"));
    await uploadSaves(db, io);
    await setAuto(db, io, true);
    await io.tokens.merge({ uploadedAt: 0 });
    writeActive(db, { id: saveId, active: null }, 5000);
    io.clock.at += FRESH_MS + 1;
    // Not the web app: the page's opening uploads nothing.
    expect((await enterPage(db, io, EMPTY_VIEW)).view.read).toMatchObject({ kind: "ready", latest: { state: "device" } });
    vi.stubEnv("EXPO_PUBLIC_WEBAPP", "1");
    const outcome = await enterPage(db, io, EMPTY_VIEW);
    vi.unstubAllEnvs();
    expect(outcome.view.read).toMatchObject({ kind: "ready", latest: { state: "same" } });
    expect(outcome.view.uploadedAt).toBe(io.now());
  });

  it("leaves a sign-in that waits where it is", async () => {
    const { db } = await device(1000);
    const io = serverIo(server, { returnKind: "poll" });
    await startSignIn(db, io, "google");
    await enterPage(db, io, EMPTY_VIEW);
    expect(io.session.getState().state).toMatchObject({ kind: "signing-in", provider: "google" });
    expect(await io.pending.peek()).not.toBeNull();
  });
});

describe("signing in and syncing", () => {
  it("finishes with the claim from the address once, then reads the online save and compares", async () => {
    const { db } = await device(1000);
    const io = serverIo(server, { returnKind: "web", client: "web" });
    await startSignIn(db, io, "google");
    const claim = claimParam(await browser(server, io.opened[0] ?? "", "g-1"));
    expect(claim).not.toBeNull();
    const signedIn = await takeClaim(db, io, claim ?? "");
    expect(signedIn.say).toEqual({ text: "You are signed in.", failed: false });
    expect(signedIn.view.read).toMatchObject({ kind: "ready", online: null, latest: { state: "none-online", hasSaves: true } });
    // The same claim again finds no sign-in waiting and changes nothing.
    const again = await takeClaim(db, io, claim ?? "");
    expect(again.say).toEqual({ text: "No sign-in is waiting. Start it again.", failed: true });
    expect(again.view.read.kind).toBe("ready");

    const uploaded = await uploadSaves(db, io);
    expect(uploaded.say).toEqual({ text: "Your saves are online.", failed: false });
    expect(uploaded.view.read).toMatchObject({ kind: "ready", latest: { state: "same" }, online: { client: "web" } });
  });

  it("takes a code typed with a space and in lower case; a wrong code says so and leaves the sign-in waiting", async () => {
    const { db } = await device(1000);
    const io = serverIo(server, { returnKind: "poll", client: "desktop" });
    await startSignIn(db, io, "discord");
    const code = await browser(server, io.opened[0] ?? "", "d-1");
    expect(code).toMatch(/^[A-Z0-9 ]+$/);
    const wrong = await typedCode(db, io, "ZZZZ ZZZZ");
    expect(wrong.say).toMatchObject({ failed: true });
    expect(io.session.getState().state).toMatchObject({ kind: "signing-in" });
    expect(await io.pending.peek()).not.toBeNull();
    const right = await typedCode(db, io, ` ${code.toLowerCase()} `);
    expect(right.say).toEqual({ text: "You are signed in.", failed: false });
    expect(io.session.getState().state).toMatchObject({ kind: "signed-in", provider: "discord" });
  });

  it("follows a change on the device, and uploads again without a question", async () => {
    const a = await device(1000);
    const io = serverIo(server, { returnKind: "web" });
    await startSignIn(a.db, io, "google");
    await takeClaim(a.db, io, await browser(server, io.opened[0] ?? "", "g-1"));
    await uploadSaves(a.db, io);
    writeActive(a.db as never, { id: a.saveId, active: null }, 5000);
    expect((await viewOf(a.db, io)).read).toMatchObject({ latest: { state: "device" } });
    expect((await uploadSaves(a.db, io)).view.read).toMatchObject({ latest: { state: "same" } });
  });

  it("gets the online save only with the answer, and a device that never synced meets it as both changed", async () => {
    const a = await device(1000);
    const first = serverIo(server, { returnKind: "web", client: "web" });
    await startSignIn(a.db, first, "google");
    await takeClaim(a.db, first, await browser(server, first.opened[0] ?? "", "g-1"));
    await uploadSaves(a.db, first);

    const b = await device(2000);
    const second = serverIo(server, { returnKind: "web", client: "phone" });
    await startSignIn(b.db, second, "google");
    const view = (await takeClaim(b.db, second, await browser(server, second.opened[0] ?? "", "g-1"))).view;
    expect(view.read).toMatchObject({ kind: "ready", latest: { state: "both", later: "device" } });
    const before = second.reloads;
    const seen = view.read.kind === "ready" ? (view.read.online?.revision ?? null) : null;
    const got = await getSaves(b.db, second, { ...ASKED, seen });
    expect(got.say).toMatchObject({ failed: false });
    expect(second.reloads).toBe(before + 1);
    expect(got.view.read).toMatchObject({ latest: { state: "same" } });
    const refused = await getSaves(b.db, second, {} as Answered);
    expect(refused.say).toMatchObject({ failed: true });
  });

  it("keeps the Upload automatically switch on the device and signs out and in with it gone", async () => {
    const { db } = await device(1000);
    const io = serverIo(server, { returnKind: "app" });
    await startSignIn(db, io, "google");
    await takeClaim(db, io, await browser(server, io.opened[0] ?? "", "g-1"));
    expect((await setAuto(db, io, true)).view.auto).toBe(true);
    expect((await io.tokens.read()).auto).toBe(true);
    expect((await setAuto(db, io, false)).view.auto).toBe(false);
    const out = await leave(db, io);
    expect(out.say?.text).toMatch(/signed out/);
    expect(out.view.read.kind).toBe("none");
    expect(io.session.getState().state).toEqual({ kind: "signed-out" });
  });

  it("cancels a sign-in with a sentence and goes back to signed out", async () => {
    const { db } = await device(1000);
    const io = serverIo(server, { returnKind: "app" });
    await startSignIn(db, io, "google");
    const outcome = await cancel(db, io);
    expect(outcome.say).toEqual({ text: "The sign-in was cancelled.", failed: false });
    expect(io.session.getState().state).toEqual({ kind: "signed-out" });
    expect(await io.pending.peek()).toBeNull();
  });

  it("deletes the account and shows the signed-out group", async () => {
    const { db } = await device(1000);
    const io = serverIo(server, { returnKind: "app" });
    await startSignIn(db, io, "google");
    await takeClaim(db, io, await browser(server, io.opened[0] ?? "", "g-1"));
    const outcome = await erase(db, io);
    expect(outcome.say).toEqual({ text: "The account and the online save are deleted.", failed: false });
    expect(io.session.getState().state).toEqual({ kind: "signed-out" });
    expect(outcome.view.read.kind).toBe("none");
  });

  it("joins two accounts through the page's answer", async () => {
    const { db } = await device(1000);
    const other = serverIo(server, { returnKind: "app" });
    await startSignIn(db, other, "discord");
    await takeClaim(db, other, await browser(server, other.opened[0] ?? "", "d-1"));
    const io = serverIo(server, { returnKind: "app" });
    await startSignIn(db, io, "google");
    await takeClaim(db, io, await browser(server, io.opened[0] ?? "", "g-1"));
    const adding = await startAdd(db, io, "discord");
    expect(adding.say).toBeNull();
    const joined = await takeClaim(db, io, await browser(server, io.opened.at(-1) ?? "", "d-1"));
    const state = io.session.getState().state;
    expect(state.kind).toBe("joining");
    // The join row asks the question itself, so nothing is said under it.
    expect(joined.say).toBeNull();
    if (state.kind !== "joining") return;
    const answered = await answerJoin(db, io, state.ticket, "mine");
    expect(answered.say).toEqual({ text: "The accounts are joined.", failed: false });
    const after = io.session.getState().state;
    expect(after.kind).toBe("signed-in");
    expect(after.kind === "signed-in" ? [...after.providers].sort() : []).toEqual(["discord", "google"]);
  });

  it("reads a failed online save as a sentence the page can retry, and a refused session as nothing", async () => {
    const { db } = await device(1000);
    const io = serverIo(server, { returnKind: "app" });
    await startSignIn(db, io, "google");
    await takeClaim(db, io, await browser(server, io.opened[0] ?? "", "g-1"));
    const real = io.fetch;
    io.fetch = async () => Promise.reject(new Error("offline"));
    expect((await checkAgain(db, io)).view.read).toMatchObject({ kind: "failed", say: { failed: true } });
    io.fetch = real;
    expect((await checkAgain(db, io)).view.read.kind).toBe("ready");
    await io.tokens.merge({ token: "not-a-token" });
    const ended = await checkAgain(db, io);
    expect(ended.view.read.kind).toBe("none");
    expect(io.session.getState().state).toEqual({ kind: "ended" });
  });
});
