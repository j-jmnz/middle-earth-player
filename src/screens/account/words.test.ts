// Every sentence of the online group (words.ts): the five states, the other provider's line, the times, the client names and each refusal.
import { afterEach, describe, expect, it, vi } from "vitest";

import { localTime } from "../browser/words";
import type { Reason } from "./api";
import type { SaveFacts } from "./facts";
import type { Latest } from "./latest";
import {
  addLabel,
  codeWaitingLine,
  autoHelp,
  clientName,
  choiceAsk,
  deviceLine,
  joinAsk,
  joinSide,
  onlineLine,
  otherProviderLine,
  readFailed,
  withLatest,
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
  it("say what it does on each platform, in the place's name, and what it never does", () => {
    const phone = autoHelp("this device", false);
    expect(phone).toBe("Uploads this device's saves when you leave the app, if the online save did not change since. It never changes the saves on this device.");
    expect(autoHelp("this computer", false)).toBe("Uploads this computer's saves when you leave the app, if the online save did not change since. It never changes the saves on this computer.");
    expect(autoHelp("this device", true)).toBe("Uploads this device's saves when the app or this page opens, if the online save did not change since. It never changes the saves on this device.");
  });

  it("show the time of the last upload", () => {
    expect(uploadedLine(EARLIER, NOON, "this device")).toBe(`Last upload from this device: ${whenText(EARLIER, NOON)}`);
    expect(uploadedLine(EARLIER, NOON, "this computer")).toBe(`Last upload from this computer: ${whenText(EARLIER, NOON)}`);
  });
});

describe("the times", () => {
  it("are the time alone today and the date with the time on another day, in the device's own locale", () => {
    expect(whenText(EARLIER, NOON)).toBe(new Intl.DateTimeFormat(undefined, { timeStyle: "short" }).format(new Date(EARLIER)));
    expect(whenText(YESTERDAY, NOON)).toBe(localTime(YESTERDAY));
    expect(whenText(YESTERDAY, NOON)).not.toBe(whenText(EARLIER, NOON));
  });

  it("go in the lines of the device and the online save, with the client that made it", () => {
    expect(deviceLine(EARLIER, NOON, "this device")).toBe(`This device: ${whenText(EARLIER, NOON)}`);
    expect(deviceLine(EARLIER, NOON, "this computer")).toBe(`This computer: ${whenText(EARLIER, NOON)}`);
    expect(deviceLine(null, NOON, "this device")).toBe("This device: No changes yet");
    expect(onlineLine(online(YESTERDAY, "phone"), NOON)).toBe(`Online: ${localTime(YESTERDAY)}, from the phone app`);
    expect(onlineLine(null, NOON)).toBe("Online: nothing yet");
    expect([clientName("phone"), clientName("web"), clientName("desktop"), clientName("toaster")]).toEqual(["the phone app", "the web app", "the desktop app", "another device"]);
  });

  it("keeps the dot of Latest with the word and the time before it, so a line never breaks at the dot", () => {
    expect(withLatest("Online: 14:05", true)).toBe("Online: 14:05\u00a0·\u00a0Latest");
    expect(withLatest("Online: 14:05", false)).toBe("Online: 14:05");
  });
});

describe("the five states", () => {
  const PLACE = "this device";
  const words = (latest: Latest, providers: ("google" | "discord")[] = ["google", "discord"], place = PLACE) => stateWords(latest, providers, place);

  it("says why each state is the state, with the button named by its action", () => {
    expect(words({ state: "same" })).toMatchObject({ line: "Both are the same.", button: null, choices: null });
    expect(words({ state: "device" })).toMatchObject({ line: "This device changed since the last sync.", button: { label: "Upload this device's saves", ask: null } });
    expect(words({ state: "online" })).toMatchObject({ line: "The online save changed since this device last synced.", button: { label: "Get the online save" } });
    expect(words({ state: "online" }).button?.ask).toMatch(/replaces everything on this device, settings included, with the online save/);
    expect(words({ state: "device" }, ["google"], "this computer")).toMatchObject({ line: "This computer changed since the last sync.", button: { label: "Upload this computer's saves" } });
  });

  it("does not say twice that nothing is online: the Online line says it and the state line gives the next step", () => {
    expect(words({ state: "none-online", hasSaves: true })).toMatchObject({ line: "Upload to put a copy of your saves online.", button: { label: "Upload this device's saves", ask: null } });
    expect(words({ state: "none-online", hasSaves: false })).toMatchObject({ line: "There are no saves on this device to upload. Play a game first.", button: null });
    // An empty device meeting an online save says so, not that the online save changed since the last sync.
    expect(words({ state: "online", empty: true })).toMatchObject({ line: "There are no saves on this device. Get the online save to play it here.", button: { label: "Get the online save" } });
    expect(stateWords({ state: "online", empty: true }, [], "this computer").line).toBe("There are no saves on this computer. Get the online save to play it here.");
    expect(words({ state: "none-online", hasSaves: true }).line).not.toMatch(/nothing|online yet/i);
    expect(onlineLine(null, NOON)).toBe("Online: nothing yet");
  });

  it("puts the later side first in the both-changed state and names each choice by its action, the same words as the one-button states", () => {
    const device = words({ state: "both", later: "device" });
    expect(device.line).toBe("Both changed since the last sync. This device changed later.");
    expect(device.button).toBeNull();
    expect(device.choices).toEqual([
      { side: "device", label: "Upload this device's saves", latest: true },
      { side: "online", label: "Get the online save", latest: false },
    ]);
    expect(device.choices?.map((choice) => choice.label)).toEqual([words({ state: "device" }).button?.label, words({ state: "online" }).button?.label]);
    const other = words({ state: "both", later: "online" });
    expect(other.line).toBe("Both changed since the last sync. The online save changed later.");
    expect(other.choices?.map((choice) => [choice.side, choice.latest])).toEqual([["online", true], ["device", false]]);
  });

  it("asks which side is replaced and says so when that side changed later", () => {
    expect(choiceAsk("device", "online", PLACE)).toBe("This replaces the online save, which changed later, with the saves on this device.");
    expect(choiceAsk("device", "device", PLACE)).toBe("This replaces the online save with the saves on this device.");
    expect(choiceAsk("online", "device", PLACE)).toBe("This replaces everything on this device, which changed later, settings included, with the online save: every campaign, game, deck and run.");
    expect(choiceAsk("online", "online", "this computer")).toBe("This replaces everything on this computer, settings included, with the online save: every campaign, game, deck and run.");
  });

  it("names the other provider's button in the nothing-online state while the account has one provider only", () => {
    const none = { state: "none-online", hasSaves: true } as const;
    expect(words(none, ["discord"]).extra).toBe("If you used Google before, tap Add Google. It joins the two accounts.");
    expect(words(none, ["google"]).extra).toBe("If you used Discord before, tap Add Discord. It joins the two accounts.");
    expect(words(none, ["google", "discord"]).extra).toBeNull();
    expect(words({ state: "none-online", hasSaves: false }, ["google"]).extra).toBe("If you used Discord before, tap Add Discord. It joins the two accounts.");
    for (const other of [{ state: "device" }, { state: "same" }, { state: "online" }, { state: "both", later: "device" }] as const) expect(words(other, ["google"]).extra).toBeNull();
    expect(otherProviderLine("google")).toBe("If you used Google before, tap Add Google. It joins the two accounts.");
  });
});

describe("the desktop's code step", () => {
  it("says what to do in the browser, for each provider", () => {
    expect(codeWaitingLine("google", false)).toBe("Sign in with Google in your browser, then type the code it shows.");
    expect(codeWaitingLine("discord", false)).toBe("Sign in with Discord in your browser, then type the code it shows.");
    expect(codeWaitingLine("discord", true)).toBe("Add Discord in your browser, then type the code it shows.");
  });
});

describe("a failed read", () => {
  it("says what failed before the reason", () => {
    expect(readFailed(refusalText("offline"))).toBe("The app could not check the online save. The account server cannot be reached. Check your connection and try again.");
  });
});

describe("two accounts that met", () => {
  it("names each side by its provider, and asks in place what the choice deletes", () => {
    expect(joinSide(["google"], online(YESTERDAY, "desktop"), NOON)).toBe(`Your Google account: ${localTime(YESTERDAY)}, from the desktop app`);
    expect(joinSide(["discord"], null, NOON)).toBe("Your Discord account: nothing online");
    expect(joinAsk(["discord"], online(YESTERDAY))).toBe("This deletes the online save of your Discord account. You cannot undo it.");
    expect(joinAsk(["discord"], null)).toMatch(/no online save/);
  });
});

describe("the labels", () => {
  it("name the provider and the account", () => {
    expect([signInLabel("google"), signInLabel("discord"), addLabel("discord"), addLabel("google")]).toEqual(["Sign in with Google", "Sign in with Discord", "Add Discord", "Add Google"]);
    expect(signedInLine("google", "frodo@shire.example")).toBe("Signed in with Google as frodo@shire.example");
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
