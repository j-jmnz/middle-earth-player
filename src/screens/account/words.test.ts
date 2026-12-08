// Every sentence of the online group (words.ts): the five states, the other provider's line, the times, the client names and each refusal.
import { afterEach, describe, expect, it, vi } from "vitest";

import { localTime } from "../browser/words";
import type { Reason } from "./api";
import type { SaveFacts } from "./facts";
import type { Latest } from "./latest";
import {
  addLabel,
  AUTO_HELP,
  clientName,
  choiceAsk,
  deviceLine,
  joinChoice,
  onlineLine,
  otherProviderLine,
  refusalText,
  signInLabel,
  signedInLine,
  stateWords,
  uploadedLine,
  whenText,
} from "./words";

const NOON = new Date(2026, 11, 8, 12, 0, 0).getTime();
const EARLIER = new Date(2026, 11, 8, 9, 5, 0).getTime();
const YESTERDAY = new Date(2026, 11, 7, 18, 30, 0).getTime();
const online = (changedAt: number, client = "web"): SaveFacts => ({ revision: "r", changedAt, size: 1, client, appVersion: "1", uploadedAt: changedAt, previous: null });

afterEach(() => vi.useRealTimers());

describe("the automatic upload's words", () => {
  it("say in one sentence what it does and what it never does", () => {
    expect(AUTO_HELP.match(/[.!?](\s|$)/g)).toHaveLength(1);
    expect(AUTO_HELP).toMatch(/leave the app/);
    expect(AUTO_HELP).toMatch(/only if just this device changed/);
    expect(AUTO_HELP).toMatch(/never replaces anything on this device/);
  });

  it("show the time of the last upload", () => {
    expect(uploadedLine(EARLIER, NOON)).toBe(`Last upload from this device: ${whenText(EARLIER, NOON)}`);
  });
});

describe("the times", () => {
  it("are the time alone today and the date with the time on another day, in the device's own locale", () => {
    expect(whenText(EARLIER, NOON)).toBe(new Intl.DateTimeFormat(undefined, { timeStyle: "short" }).format(new Date(EARLIER)));
    expect(whenText(YESTERDAY, NOON)).toBe(localTime(YESTERDAY));
    expect(whenText(YESTERDAY, NOON)).not.toBe(whenText(EARLIER, NOON));
  });

  it("go in the lines of the device and the online save, with the client that made it", () => {
    expect(deviceLine(EARLIER, NOON)).toBe(`This device: ${whenText(EARLIER, NOON)}`);
    expect(deviceLine(null, NOON)).toBe("This device: No changes yet");
    expect(onlineLine(online(YESTERDAY, "phone"), NOON)).toBe(`Online: ${localTime(YESTERDAY)}, from the phone app`);
    expect(onlineLine(null, NOON)).toBe("Online: nothing yet");
    expect([clientName("phone"), clientName("web"), clientName("desktop"), clientName("toaster")]).toEqual(["the phone app", "the web app", "the desktop app", "another device"]);
  });
});

describe("the five states", () => {
  const words = (latest: Latest, providers: ("google" | "discord")[] = ["google", "discord"]) => stateWords(latest, providers);

  it("says the line and the button of each row of the plan's table", () => {
    expect(words({ state: "same" })).toMatchObject({ line: "Both are the same.", button: null, choices: null });
    expect(words({ state: "device" })).toMatchObject({ line: "This device is the latest.", button: { label: "Upload these saves", ask: null } });
    expect(words({ state: "online" })).toMatchObject({ line: "The online save is the latest.", button: { label: "Get the online save" } });
    expect(words({ state: "online" }).button?.ask).toMatch(/replaces everything on this device/);
    expect(words({ state: "none-online", hasSaves: true })).toMatchObject({ line: "Nothing is online yet.", button: { label: "Upload these saves", ask: null } });
    expect(words({ state: "none-online", hasSaves: false })).toMatchObject({ line: "Nothing is online yet.", button: null });
  });

  it("puts the later side first in the both-changed state and marks it Latest in text", () => {
    const device = words({ state: "both", later: "device" });
    expect(device.line).toBe("Both changed since the last sync. This device changed later.");
    expect(device.button).toBeNull();
    expect(device.choices).toEqual([
      { side: "device", label: "Keep this device's saves", latest: true },
      { side: "online", label: "Keep the online save", latest: false },
    ]);
    const other = words({ state: "both", later: "online" });
    expect(other.line).toBe("Both changed since the last sync. The online save changed later.");
    expect(other.choices?.map((choice) => [choice.side, choice.latest])).toEqual([["online", true], ["device", false]]);
    expect(choiceAsk("device")).toMatch(/replaces the online save/);
    expect(choiceAsk("online")).toMatch(/replaces everything on this device/);
  });

  it("names the other provider in the no-online-save state while the account has one provider only", () => {
    const none = { state: "none-online", hasSaves: true } as const;
    expect(words(none, ["discord"]).extra).toBe("If you signed in with Google before, sign in with Google.");
    expect(words(none, ["google"]).extra).toBe("If you signed in with Discord before, sign in with Discord.");
    expect(words(none, ["google", "discord"]).extra).toBeNull();
    expect(words({ state: "none-online", hasSaves: false }, ["google"]).extra).toBe("If you signed in with Discord before, sign in with Discord.");
    for (const other of [{ state: "device" }, { state: "same" }, { state: "online" }, { state: "both", later: "device" }] as const) expect(words(other, ["google"]).extra).toBeNull();
    expect(otherProviderLine("google")).toBe("If you signed in with Google before, sign in with Google.");
  });
});

describe("the labels", () => {
  it("name the provider and the account", () => {
    expect([signInLabel("google"), signInLabel("discord"), addLabel("discord"), addLabel("google")]).toEqual(["Sign in with Google", "Sign in with Discord", "Add Discord", "Add Google"]);
    expect(signedInLine("google", "frodo@shire.example")).toBe("Signed in with Google as frodo@shire.example");
    expect(joinChoice("mine", online(YESTERDAY, "desktop"), NOON)).toBe(`The one on this account: ${localTime(YESTERDAY)}, from the desktop app`);
    expect(joinChoice("theirs", null, NOON)).toBe("The one on the other account: nothing online");
  });
});

describe("a refusal", () => {
  const reasons: Reason[] = ["offline", "timeout", "unauthorized", "not_ready", "rate_limited", "too_large", "not_a_backup", "conflict", "not_found", "unavailable", "bad_request", "forbidden", "failed", "bad_answer"];

  it("has a sentence of its own, each a sentence that ends with a full stop", () => {
    const sentences = reasons.map((reason) => refusalText(reason));
    expect(new Set(sentences).size).toBe(reasons.length);
    for (const text of sentences) expect(text).toMatch(/^[A-Z].*\.$/);
  });

  it("says how long a rate limit asks to wait, in minutes", () => {
    expect(refusalText("rate_limited", 120)).toBe("You did that too often. Try again in 2 min.");
    expect(refusalText("rate_limited")).toBe("You did that too often. Try again later.");
  });
});
