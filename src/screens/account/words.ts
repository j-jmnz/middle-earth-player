// Every sentence the Saves page's online group shows (docs/plans/accounts.md, sections 5 and 6), and the times in it. Plain functions of their inputs, so a test reads each one. The page
// draws them; it writes no sentence of its own. Refusals come from api.ts (`Reason`) and from the run files (sign-in-run.ts, sync-run.ts), which return a `Say`.
import { localTime } from "../browser/words";
import type { Reason } from "./api";
import type { Provider, SaveFacts } from "./facts";
import type { Latest } from "./latest";

/** A sentence for the page and whether it reports a failure. */
export type Say = { text: string; failed: boolean };
export const said = (text: string): Say => ({ text, failed: false });
export const failed = (text: string): Say => ({ text, failed: true });

export const PROVIDER_NAME: Record<Provider, string> = { google: "Google", discord: "Discord" };
export const otherProvider = (provider: Provider): Provider => (provider === "google" ? "discord" : "google");

// --- The group's rows ---
export const TITLE = "Online save";
export const SIGNED_OUT_LINE = "Sign in to keep one copy of your saves online and move them to another device. The server keeps that copy and the id that Google or Discord gives it. It keeps no email, no name and no picture.";
export const ENDED_LINE = "Your session ended. Sign in again to use the online save.";
export const signInLabel = (provider: Provider): string => `Sign in with ${PROVIDER_NAME[provider]}`;
export const addLabel = (provider: Provider): string => `Add ${PROVIDER_NAME[provider]}`;
export const SIGN_OUT = "Sign out";
export const DELETE_ACCOUNT = "Delete account and online save";
export const DELETE_ASK = "This deletes your account and the online save. The saves on this device stay. You cannot undo it.";
export const DELETE_CONFIRM = "Delete everything online";
export const AUTO_LABEL = "Upload automatically";
export const AUTO_HELP = "Uploads your saves when you leave the app (in a browser, when the app or this page opens), only if just this device changed, and never replaces anything on this device.";
export const CANCEL = "Cancel";

export const signedInLine = (provider: Provider, label: string): string => `Signed in with ${PROVIDER_NAME[provider]} as ${label}`;
export const signingInLine = (provider: Provider, adding: boolean): string => (adding ? `Adding ${PROVIDER_NAME[provider]}. Finish in the browser.` : `Signing in with ${PROVIDER_NAME[provider]}. Finish in the browser.`);

// --- The code the desktop app's player types ---
export const CODE_LABEL = "Code from the page";
export const CODE_HELP = "The page in your browser shows a code. Type it here.";
export const CODE_BUTTON = "Finish signing in";

// --- Times ---
const sameDay = (a: Date, b: Date): boolean => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

/** A time in the device's own time: the time alone for today, the date and the time for another day. */
export function whenText(at: number, now: number): string {
  if (!sameDay(new Date(at), new Date(now))) return localTime(at);
  return new Intl.DateTimeFormat(undefined, { timeStyle: "short" }).format(new Date(at));
}

/** The name of the client that made a save, for the Online line. */
export function clientName(client: string): string {
  if (client === "phone") return "the phone app";
  if (client === "web") return "the web app";
  if (client === "desktop") return "the desktop app";
  return "another device";
}

export const NO_CHANGES_YET = "No changes yet";

/** `This device: 14:05`. */
export const deviceLine = (changedAt: number | null, now: number): string => `This device: ${changedAt === null ? NO_CHANGES_YET : whenText(changedAt, now)}`;
/** `Online: 14:05, from the web app`, or `Online: nothing yet`. */
export const onlineLine = (online: SaveFacts | null, now: number): string => (online ? `Online: ${whenText(online.changedAt, now)}, from ${clientName(online.client)}` : "Online: nothing yet");
/** `Last upload from this device: 14:05`, the time of the last upload that worked. */
export const uploadedLine = (uploadedAt: number, now: number): string => `Last upload from this device: ${whenText(uploadedAt, now)}`;
/** The word beside the later side. It is text, so the page never says it by colour alone. */
export const LATEST = "Latest";
/** A time line with the word Latest after it when it is the later side. */
export const withLatest = (line: string, latest: boolean): string => (latest ? `${line} · ${LATEST}` : line);
export const CHECKING_LINE = "Checking the online save.";
export const CHECK_AGAIN = "Check again";
export const REPLACE = "Replace";

// --- The five states of section 6 ---
export type StateWords = {
  line: string;
  /** The button of the state, or null for none. `ask` is the question a button opens in place; the both-changed state has `choices` instead of a button. */
  button: { label: string; ask: string | null } | null;
  /** The both-changed state's two choices, the later side first. */
  choices: { side: "device" | "online"; label: string; latest: boolean }[] | null;
};

const REPLACE_DEVICE_ASK = "This replaces everything on this device with the online save: every campaign, game, deck and run.";
const REPLACE_ONLINE_ASK = "This replaces the online save with the saves on this device.";

const KEEP: Record<"device" | "online", string> = { device: "Keep this device's saves", online: "Keep the online save" };

// The line that helps a player who made two accounts find the first one: only while the account has one provider.
const otherProviderExtra = (providers: readonly Provider[]): string | null => (providers.length === 1 && providers[0] ? otherProviderLine(otherProvider(providers[0])) : null);

/** The line and the button of a state; `providers` lets the no-online-save line name the other provider while the account has one (docs/plans/accounts.md, section 6). */
export function stateWords(latest: Latest, providers: readonly Provider[]): StateWords & { extra: string | null } {
  const none = { choices: null, extra: null };
  switch (latest.state) {
    case "same":
      return { line: "Both are the same.", button: null, ...none };
    case "device":
      return { line: "This device is the latest.", button: { label: "Upload these saves", ask: null }, ...none };
    case "online":
      return { line: "The online save is the latest.", button: { label: "Get the online save", ask: REPLACE_DEVICE_ASK }, ...none };
    case "none-online":
      return { line: "Nothing is online yet.", button: latest.hasSaves ? { label: "Upload these saves", ask: null } : null, choices: null, extra: otherProviderExtra(providers) };
    case "both": {
      const sides: ("device" | "online")[] = latest.later === "device" ? ["device", "online"] : ["online", "device"];
      return {
        line: `Both changed since the last sync. ${latest.later === "device" ? "This device changed later." : "The online save changed later."}`,
        button: null,
        choices: sides.map((side) => ({ side, label: KEEP[side], latest: side === latest.later })),
        extra: null,
      };
    }
  }
}

/** The question under a choice of the both-changed state. */
export const choiceAsk = (side: "device" | "online"): string => (side === "device" ? REPLACE_ONLINE_ASK : REPLACE_DEVICE_ASK);

/** The line that helps a player who made two accounts find the first one. */
export const otherProviderLine = (provider: Provider): string => `If you signed in with ${PROVIDER_NAME[provider]} before, sign in with ${PROVIDER_NAME[provider]}.`;

// --- Two accounts met ---
export const JOIN_TITLE = "That sign-in already has an online save";
export const joinLine = (provider: Provider): string => `This ${PROVIDER_NAME[provider]} sign-in already has its own account. Choose which online save to keep. The other one is deleted.`;
export const joinChoice = (side: "mine" | "theirs", facts: SaveFacts | null, now: number): string => {
  const which = side === "mine" ? "The one on this account" : "The one on the other account";
  return `${which}: ${facts ? `${whenText(facts.changedAt, now)}, from ${clientName(facts.client)}` : "nothing online"}`;
};

// --- Sentences after a call ---
export const SIGNED_IN = "You are signed in.";
export const SIGNED_OUT = "You are signed out. The saves on this device and the online save are as they were.";
export const DELETED = "The account and the online save are deleted.";
export const providerAdded = (provider: Provider): string => `${PROVIDER_NAME[provider]} is added to your account.`;
export const JOINED = "The accounts are joined.";
export const UPLOADED = "Your saves are online.";
export const RESTORED = "Restored from the online save. The app is starting again.";
export const NOTHING_ONLINE = "There is no online save to get.";
export const NO_SIGN_IN_WAITING = "No sign-in is waiting. Start it again.";
export const WRONG_CODE = "That code did not work. Check it and try again, or start the sign-in again.";
export const SIGN_IN_CANCELLED = "The sign-in was cancelled.";
export const CONFLICT = "The online save changed since this device last synced. Choose which one to keep.";
export const NOT_ASKED = "The app did not ask you first, so nothing was changed.";

/** What a refused call says. */
export function refusalText(reason: Reason, retryAfter?: number): string {
  switch (reason) {
    case "offline":
      return "The account server cannot be reached. Check your connection and try again.";
    case "timeout":
      return "The account server took too long to answer. Try again.";
    case "unauthorized":
      return ENDED_LINE;
    case "not_ready":
      return WRONG_CODE;
    case "rate_limited":
      return retryAfter ? `You did that too often. Try again in ${Math.ceil(retryAfter / 60)} min.` : "You did that too often. Try again later.";
    case "too_large":
      return "Your saves are too large for the online save.";
    case "not_a_backup":
      return "The server refused the file because it is not a backup.";
    case "conflict":
      return CONFLICT;
    case "not_found":
      return "The account server has no such thing. Sign in again.";
    case "unavailable":
      return "The account server cannot do that now. Try again later.";
    case "forbidden":
      return "The account server does not allow this app to call it.";
    case "bad_request":
      return "The account server did not accept the request. Update the app and try again.";
    case "bad_answer":
      return "The account server sent an answer the app cannot read. Try again later.";
    case "failed":
      return "The account server failed. Try again.";
  }
}
