// Every sentence the Saves page's online group shows (docs/architecture.md, Accounts), and the times in it. Plain functions of their inputs, so a test reads each one. The page
// draws them; it writes no sentence of its own. Refusals come from api.ts (`Reason`) and from the run files (sign-in-run.ts, sync-run.ts), which return a `Say`.
import { localTime } from "../browser/words";
import type { Reason } from "./api";
import type { Provider, SaveFacts } from "./facts";
import type { Latest } from "./latest";

/** A sentence for the page and whether it reports a failure. */
export type Say = { text: string; failed: boolean };
export const said = (text: string): Say => ({ text, failed: false });
export const failed = (text: string): Say => ({ text, failed: true });

/** The place the saves are, as the page says it: `this device` on the phone and `this computer` where Restore says so (settings/web/where.ts). Passed in by the io, so no sentence here knows the client. */
export type Place = string;
const cap = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

export const PROVIDER_NAME: Record<Provider, string> = { google: "Google", discord: "Discord" };
export const otherProvider = (provider: Provider): Provider => (provider === "google" ? "discord" : "google");

// --- The group's rows ---
export const TITLE = "Online save";
export const SIGNED_OUT_LINE = "Sign in to keep one copy of your saves online and move them to another device.";
/** The muted line under the sign-in buttons: what the server keeps. */
export const PRIVACY_LINE = "The server keeps that copy and the id that Google or Discord gives it. It keeps no email, no name and no picture.";
export const ENDED_LINE = "Your session ended. Sign in again to use the online save.";
export const signInLabel = (provider: Provider): string => `Sign in with ${PROVIDER_NAME[provider]}`;
export const addLabel = (provider: Provider): string => `Add ${PROVIDER_NAME[provider]}`;
export const SIGN_OUT = "Sign out";
/** What Sign out leaves, under its name in the Account panel. */
export const signOutDetail = (place: Place): string => `Your saves stay on ${place}`;
export const ACCOUNT_TITLE = "Account";
/** The account's provider and label, at the right of the Account panel's title. */
export const accountNote = (provider: Provider, label: string): string => `${PROVIDER_NAME[provider]} \u00B7 ${label}`;
export const DELETE_ACCOUNT = "Delete account and online save";
export const deleteAsk = (place: Place): string => `This deletes your account and the online save. The saves on ${place} stay. You cannot undo it.`;
export const DELETE_CONFIRM = "Delete everything online";
export const AUTO_LABEL = "Upload automatically";
/** What Upload automatically does, in the words of the client: the phone and the desktop upload when the app is left, the web app (no reliable leave event) when the app or the page opens. */
export const autoHelp = (place: Place, webApp: boolean): string =>
  `When ${webApp ? "the app or this page opens" : "you leave the app"}. It never changes the saves on ${place}.`;
export const CANCEL = "Cancel";

export const signingInLine = (provider: Provider, adding: boolean): string => (adding ? `Adding ${PROVIDER_NAME[provider]}. Finish in the browser.` : `Signing in with ${PROVIDER_NAME[provider]}. Finish in the browser.`);

// --- The code the desktop app's player types ---
export const CODE_LABEL = "Code from the page";
/** The line of a desktop sign-in that waits: the browser's page shows the code. */
export const codeWaitingLine = (provider: Provider, adding: boolean): string => `${adding ? "Add" : "Sign in with"} ${PROVIDER_NAME[provider]} in your browser, then type the code it shows.`;
export const CODE_BUTTON = "Finish signing in";
export const CODE_PLACEHOLDER = "Code";

// --- Times ---
const sameDay = (a: Date, b: Date): boolean => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

const clock = (at: number): string => new Intl.DateTimeFormat(undefined, { timeStyle: "short" }).format(new Date(at));

/** A time in the device's own time: the time alone for today, the date and the time for another day. */
export function whenText(at: number, now: number): string {
  return sameDay(new Date(at), new Date(now)) ? clock(at) : localTime(at);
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
export const deviceLine = (changedAt: number | null, now: number, place: Place): string => `${cap(place)}: ${changedAt === null ? NO_CHANGES_YET : whenText(changedAt, now)}`;
/** `Online: 14:05, from the web app`, or `Online: nothing yet`. */
export const onlineLine = (online: SaveFacts | null, now: number): string => (online ? `Online: ${whenText(online.changedAt, now)}, from ${clientName(online.client)}` : "Online: nothing yet");
/** `Last upload from this device: 14:05`, the time of the last upload that worked. */
export const uploadedLine = (uploadedAt: number, now: number, place: Place): string => `Last upload from ${place}: ${whenText(uploadedAt, now)}`;
/** What a side tile of the Saves page says: its name, its time in large type (the day too when it is not today) and a line under it (where the save came from); null for no line. */
export type SideWords = { name: string; time: string; source: string | null };

/** The time of a tile on one line where it can: the spaces inside the day and inside the clock do not break, so a narrow tile breaks only after the comma ("Nov 9," over "7:43 PM"). */
const noBreak = (text: string): string => text.replace(/\s/g, "\u00a0");
/** The clock alone for today; for another day the day (the year only when it is not this year's) and the clock. */
const tileTime = (at: number, now: number): string => {
  if (sameDay(new Date(at), new Date(now))) return noBreak(clock(at));
  const options: Intl.DateTimeFormatOptions = new Date(at).getFullYear() === new Date(now).getFullYear() ? { month: "short", day: "numeric" } : { dateStyle: "medium" };
  return `${noBreak(new Intl.DateTimeFormat(undefined, options).format(new Date(at)))}, ${noBreak(clock(at))}`;
};

const ONLINE_NAME = "Online";
const NOTHING_YET = "Nothing yet";

/** The device's tile: `This computer`, `1:17 PM`, `Today`; on another day `Nov 9, 1:17 PM` and no line; before any change, `No changes yet` and no line. */
export const deviceSide = (changedAt: number | null, now: number, place: Place): SideWords => ({
  name: cap(place),
  time: changedAt === null ? NO_CHANGES_YET : tileTime(changedAt, now),
  source: changedAt !== null && sameDay(new Date(changedAt), new Date(now)) ? "Today" : null,
});
/** The online save's tile: `Online`, the time as the device's tile gives it, and `From the web app`; with nothing online, `Nothing yet` and no line. */
export const onlineSide = (online: SaveFacts | null, now: number): SideWords =>
  online ? { name: ONLINE_NAME, time: tileTime(online.changedAt, now), source: cap(`from ${clientName(online.client)}`) } : { name: ONLINE_NAME, time: NOTHING_YET, source: null };

/** The word beside the later side. It is text, so the page never says it by colour alone. */
export const LATEST = "Latest";
/** A time line with the word Latest after it when it is the later side. */
export const withLatest = (line: string, latest: boolean): string => (latest ? `${line}\u00a0·\u00a0${LATEST}` : line);
export const CHECKING_LINE = "Checking the online save.";
export const CHECK_AGAIN = "Check again";
export const REPLACE = "Replace";

// --- The five states ---
export type StateWords = {
  line: string;
  /** The button of the state, or null for none. `ask` is the question a button opens in place; the both-changed state has `choices` instead of a button. */
  button: { label: string; ask: string | null } | null;
  /** The both-changed state's two choices, the later side first. */
  choices: { side: "device" | "online"; label: string; latest: boolean }[] | null;
};

/** The two actions, named the same in the one-button states and in the choices of the both-changed state. */
const uploadLabel = (place: Place): string => `Upload ${place}'s saves`;
const GET_LABEL = "Get the online save";

/** The question before the online save replaces everything on the device. `deviceLater` says the device changed after the online save. */
export const getAsk = (place: Place, deviceLater: boolean): string => `This replaces everything on ${place}, settings included, with the online save.${deviceLater ? ` ${cap(place)} changed later.` : ""}`;
/** The question before the device's saves replace the online save. `onlineLater` says the online save changed after the device. */
export const uploadAsk = (place: Place, onlineLater: boolean): string => `This replaces the online save with the saves on ${place}.${onlineLater ? " The online save changed later." : ""}`;

// The line that helps a player who made two accounts find the first one: only while the account has one provider.
const otherProviderExtra = (providers: readonly Provider[]): string | null => (providers.length === 1 && providers[0] ? otherProviderLine(otherProvider(providers[0])) : null);

export const noSavesToUpload = (place: Place): string => `There are no saves on ${place} to upload. Play a game first.`;

/** The line and the button of a state; `providers` lets the nothing-online state name the other provider while the account has one. The line says why the state is the state; Online and the device's line carry the times. */
export function stateWords(latest: Latest, providers: readonly Provider[], place: Place): StateWords & { extra: string | null } {
  const none = { choices: null, extra: null };
  switch (latest.state) {
    case "same":
      return { line: "Both are the same.", button: null, ...none };
    case "device":
      return { line: `${cap(place)} changed since the last sync.`, button: { label: uploadLabel(place), ask: null }, ...none };
    case "online":
      return { line: latest.empty ? `There are no saves on ${place}. Get the online save to play it here.` : `The online save changed since ${place} last synced.`, button: { label: GET_LABEL, ask: getAsk(place, false) }, ...none };
    case "none-online":
      return {
        line: latest.hasSaves ? "Upload to put a copy of your saves online." : noSavesToUpload(place),
        button: latest.hasSaves ? { label: uploadLabel(place), ask: null } : null,
        choices: null,
        extra: otherProviderExtra(providers),
      };
    case "both": {
      const sides: ("device" | "online")[] = latest.later === "device" ? ["device", "online"] : ["online", "device"];
      return {
        line: `Both changed since the last sync. ${latest.later === "device" ? `${cap(place)} changed later.` : "The online save changed later."}`,
        button: null,
        choices: sides.map((side) => ({ side, label: side === "device" ? uploadLabel(place) : GET_LABEL, latest: side === latest.later })),
        extra: null,
      };
    }
  }
}

/** The question under a choice of the both-changed state: which side is replaced, and that it changed later when it did. */
export const choiceAsk = (side: "device" | "online", later: "device" | "online", place: Place): string => (side === "device" ? uploadAsk(place, later === "online") : getAsk(place, later === "device"));

/** The line that helps a player who made two accounts find the first one. */
export const otherProviderLine = (provider: Provider): string => `If you used ${PROVIDER_NAME[provider]} before, tap ${addLabel(provider)}. It joins the two accounts.`;

// --- Two accounts met ---
export const JOIN_TITLE = "That sign-in already has an online save";
export const joinLine = (provider: Provider): string => `This ${PROVIDER_NAME[provider]} sign-in already has its own account. Choose which online save to keep. The other one is deleted.`;
const names = (providers: readonly Provider[]): string => providers.map((provider) => PROVIDER_NAME[provider]).join(" and ");
/** One side of the join, named by its provider: `Your Google account: 14:05, from the web app`. */
export const joinSide = (providers: readonly Provider[], facts: SaveFacts | null, now: number): string => `Your ${names(providers)} account: ${facts ? `${whenText(facts.changedAt, now)}, from ${clientName(facts.client)}` : "nothing online"}`;
/** One side of the join as a tile: `Your Google account`, the time and where the save came from, as the online tile says them. */
export const joinTile = (providers: readonly Provider[], facts: SaveFacts | null, now: number): SideWords => ({ ...onlineSide(facts, now), name: `Your ${names(providers)} account` });
/** The button under a side of the join, named by the account's provider so it is not taken for the other side's. */
export const keepSave = (providers: readonly Provider[]): string => `Keep the ${names(providers)} save`;
/** The question after a side is chosen: the other side's online save is deleted. */
export const joinAsk = (deleted: readonly Provider[], facts: SaveFacts | null): string =>
  facts ? `This deletes the online save of your ${names(deleted)} account. You cannot undo it.` : `This joins your ${names(deleted)} account into this one. It has no online save. You cannot undo it.`;
export const JOIN_CONFIRM = "Delete it and join";

// --- Sentences after a call ---
export const SIGNED_IN = "You are signed in.";
export const SIGNED_OUT = "You are signed out. Your saves and the online save are as they were.";
export const DELETED = "The account and the online save are deleted.";
export const providerAdded = (provider: Provider): string => `${PROVIDER_NAME[provider]} is added to your account.`;
export const providerTaken = (provider: Provider): string => `Your account has a different ${PROVIDER_NAME[provider]} sign-in already. An account has one sign-in of each kind.`;
export const JOINED = "The accounts are joined.";
export const UPLOADED = "Your saves are online.";
export const RESTORED = "Restored from the online save. The app is starting again.";
export const NOTHING_ONLINE = "There is no online save to get.";
export const NO_SIGN_IN_WAITING = "No sign-in is waiting. Start it again.";
export const WRONG_CODE = "That code did not work. Check it and try again, or start the sign-in again.";
export const SIGN_IN_CANCELLED = "The sign-in was cancelled.";
export const CONFLICT = "The online save changed since the last sync. Choose which one to keep.";
/** A read on opening the page that failed: what failed comes first, then the refusal's reason. */
export const readFailed = (reason: string): string => `The app could not check the online save. ${reason}`;
export const CHANGED_AGAIN = "The online save changed again while you were deciding. Nothing was changed. The page shows it now. Choose again.";
/** Added to the sentence of a restore from a file, for a player who is signed in. */
export const ASKS_NEXT = "The online save asks before the next sync.";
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
