// Remind on Discord's control (remind.ts, remind/state.ts, words.ts): the words of each state, that a block and a switched-off setting read as "cannot get reminders", the time of the next reminder, the dock's request and the one tap that sends.
import { beforeEach, describe, expect, it } from "vitest";

import { reply, signedInIo } from "../../account/test-io";
import { ACCOUNT_HOST } from "../../account/host";
import { remindPlayer } from "../../account/api";
import { TABLES } from "../../../ui/words";
import { remindRequest, remindSecondary, remindView, stateAfter, stateAt, whenWords, type RemindState } from "./view";
import { forgetReminders } from "./state";
import { takeRequest } from "../table-request";

const NOON = new Date(2026, 11, 15, 12, 0).getTime();
const HOUR = 3_600_000;

describe("the state after the server's answer", () => {
  it("is sent with the time of the next, stopped for a reason no tap changes, and failed for the rest", async () => {
    expect(stateAfter({ ok: true, value: NOON + 24 * HOUR })).toEqual({ kind: "sent", nextAt: NOON + 24 * HOUR });
    expect(stateAfter({ ok: false, refusal: { reason: "remind_too_soon", nextAt: 5 } })).toEqual({ kind: "stopped", reason: "remind_too_soon", nextAt: 5 });
    for (const reason of ["cannot_remind", "no_discord", "dms_closed", "forbidden"] as const) expect(stateAfter({ ok: false, refusal: { reason } })).toEqual({ kind: "stopped", reason, nextAt: null });
    expect(stateAfter({ ok: false, refusal: { reason: "offline" } })).toEqual({ kind: "failed", busy: false });
    expect(stateAfter({ ok: false, refusal: { reason: "rate_limited", retryAfter: 60 } })).toEqual({ kind: "failed", busy: true });
  });
});

describe("the request while the other player is away", () => {
  it("says the seat is kept in place of the bot's note, and keeps the button and its state", () => {
    const here = remindRequest("Waiting for Sam", "Sam", { kind: "idle" }, NOON, () => undefined);
    const away = remindRequest("Waiting for Sam", "Sam", { kind: "idle" }, NOON, () => undefined, true);
    expect(here.note).toBe("The bot sends Sam one message with the table's link.");
    expect(away.note).toBe("Sam is away. The seat is kept, and the game goes on when Sam comes back.");
    expect(away.primary).toEqual(here.primary);
    const sent = remindRequest("Waiting for Sam", "Sam", { kind: "sent", nextAt: NOON + 24 * HOUR }, NOON, () => undefined, true);
    expect(sent.note).toBe(away.note);
    expect(sent.why).toBeDefined();
  });
});

describe("the words of each state", () => {
  it("offers the button with the note of the design, and sends on a tap", () => {
    expect(remindView({ kind: "idle" }, "Gimli", NOON)).toEqual({ label: "Remind on Discord", live: true, why: null, note: "The bot sends Gimli one message with the table's link.", problem: null });
    expect(remindView({ kind: "sending" }, "Gimli", NOON)).toMatchObject({ label: "Sending", live: false });
  });

  it("says the reminder went and when the next one is allowed", () => {
    expect(remindView({ kind: "sent", nextAt: NOON + 24 * HOUR }, "Gimli", NOON)).toMatchObject({ label: "Reminder sent", live: false, why: "You can send the next one tomorrow at 12:00." });
    expect(whenWords(NOON + 3 * HOUR, NOON)).toBe("today at 15:00");
    expect(whenWords(NOON + 5 * 24 * HOUR, NOON)).toBe("on 20 December at 12:00");
    expect(whenWords(NOON + 3 * HOUR, NOON, TABLES.fr)).toBe("aujourd’hui à 15:00");
    expect(whenWords(NOON + 5 * 24 * HOUR, NOON, TABLES.pt)).toBe("em 20 de dezembro às 12:00");
  });

  it("is idle again when the time of the next reminder has come", () => {
    const sent: RemindState = { kind: "sent", nextAt: NOON + HOUR };
    expect(stateAt(sent, NOON)).toBe(sent);
    expect(stateAt(sent, NOON + HOUR)).toEqual({ kind: "idle" });
    expect(remindView({ kind: "stopped", reason: "remind_too_soon", nextAt: NOON + HOUR }, "Gimli", NOON + 2 * HOUR)).toMatchObject({ live: true });
  });

  it("gives each refusal its own sentence, and a block and a switched-off setting the same one", () => {
    const why = (reason: "cannot_remind" | "no_discord" | "dms_closed" | "remind_too_soon" | "forbidden", nextAt: number | null = null) => remindView({ kind: "stopped", reason, nextAt }, "Gimli", NOON);
    expect(why("cannot_remind")).toMatchObject({ live: false, why: "Gimli cannot get reminders." });
    expect(why("no_discord").why).toBe("Gimli did not sign in with Discord.");
    expect(why("dms_closed").why).toBe("Gimli's Discord does not take a message from the bot.");
    expect(why("remind_too_soon", NOON + 6 * HOUR).why).toBe("You reminded Gimli not long ago. You can send the next one today at 18:00.");
    expect(why("forbidden").why).toBe("This table has no second player to remind.");
    expect(remindView({ kind: "failed", busy: false }, "Gimli", NOON)).toMatchObject({ live: true, problem: "The reminder did not go. Check the connection, then try again." });
  });
});

describe("the dock's request", () => {
  it("stands under the waiting line with the button, the note and nothing else, and its tap sends once", () => {
    const sent: string[] = [];
    const request = remindRequest("Waiting for Gimli to choose attackers", "Gimli", { kind: "idle" }, NOON, () => sent.push("send"));
    expect(request).toMatchObject({ title: "Waiting for Gimli to choose attackers", secondary: [] });
    expect(request.primary?.label).toBe("Remind on Discord");
    request.answer(request.primary!);
    expect(sent).toEqual(["send"]);
    const done = remindRequest("Waiting for Gimli", "Gimli", { kind: "sent", nextAt: NOON + 24 * HOUR }, NOON, () => sent.push("again"));
    expect(done.primary?.label).toBe("Reminder sent");
    expect(done.why).toBe("You can send the next one tomorrow at 12:00.");
    done.answer(done.primary!);
    expect(sent).toEqual(["send"]);
  });

  it("joins the take-seat panel beside Take the seat, its state in the button's label", () => {
    const labels = (state: RemindState): string[] => takeRequest("Waiting for Gimli", "Gimli", 9, () => undefined, remindSecondary(state, "Gimli", NOON)).secondary.map((button) => button.label);
    const request = takeRequest("Waiting for Gimli", "Gimli", 9, () => undefined, remindSecondary({ kind: "idle" }, "Gimli", NOON));
    expect(request.primary?.label).toBe("Take the seat");
    expect(labels({ kind: "idle" })).toEqual(["Remind on Discord"]);
    expect(labels({ kind: "sent", nextAt: NOON + 24 * HOUR })).toEqual(["Reminder sent"]);
    expect(labels({ kind: "stopped", reason: "cannot_remind", nextAt: null })).toEqual(["Cannot get reminders"]);
    expect(labels({ kind: "stopped", reason: "no_discord", nextAt: null })).toEqual(["No Discord sign-in"]);
    expect(labels({ kind: "stopped", reason: "remind_too_soon", nextAt: NOON + HOUR })).toEqual(["Sent not long ago"]);
    expect(request.note).toBe("Gimli is away for 9 days. If you take the seat, you play both seats on this device.");
    expect(takeRequest("t", "Gimli", 9, () => undefined).secondary).toEqual([]);
  });
});

describe("the call", () => {
  beforeEach(() => forgetReminders());

  it("posts the room code with the token and reads the time of the next reminder, with each refusal", async () => {
    const seen: { url: string; init: Record<string, unknown> }[] = [];
    const io = await signedInIo({ fetch: async (url, init) => (seen.push({ url, init }), reply(200, { sent: true, nextAt: 99 })) });
    expect(await remindPlayer(io, "B".repeat(22))).toEqual({ ok: true, value: 99 });
    expect(seen[0]?.url).toBe(`${ACCOUNT_HOST}/rooms/remind`);
    expect(JSON.parse(String(seen[0]?.init["body"]))).toEqual({ room: "B".repeat(22) });
    const named: { init: Record<string, unknown> }[] = [];
    const placed = await signedInIo({ fetch: async (_url, init) => (named.push({ init }), reply(200, { sent: true, nextAt: 99 })) });
    await remindPlayer(placed, "B".repeat(22), { round: 3, phase: "combat" });
    expect(JSON.parse(String(named[0]?.init["body"]))).toEqual({ room: "B".repeat(22), at: { round: 3, phase: "combat" } });
    const soon = await signedInIo({ fetch: async () => reply(429, { error: "remind_too_soon", message: "m", nextAt: 7 }) });
    expect(await remindPlayer(soon, "B".repeat(22))).toEqual({ ok: false, refusal: { reason: "remind_too_soon", nextAt: 7 } });
    const cannot = await signedInIo({ fetch: async () => reply(409, { error: "cannot_remind", message: "m" }) });
    expect(await remindPlayer(cannot, "B".repeat(22))).toEqual({ ok: false, refusal: { reason: "cannot_remind" } });
  });
});
