// Every sentence the Saves page's online group shows (docs/architecture.md, Accounts), and the times in it. Plain functions of their inputs, so a test reads each one. The page
// draws them; it writes no sentence of its own. Refusals come from api.ts (`Reason`) and from the run files (sign-in-run.ts, sync-run.ts), which return a `Say`.
import { wordsNow, type Words } from "../../ui/words";
import { localTime } from "../browser/words";
import type { Reason } from "./api";
import { CONTACT_ADDRESS } from "./contact";
import type { Provider, SaveFacts } from "./facts";
import type { Latest } from "./latest";

/** A sentence for the page and whether it reports a failure. */
export type Say = { text: string; failed: boolean };
export const said = (text: string): Say => ({ text, failed: false });
export const failed = (text: string): Say => ({ text, failed: true });

/**
 * The place the saves are, as the io names it: `this device` on the phone and `this computer` where Restore says so (settings/web/where.ts). Passed in by the io, so no sentence here knows the client;
 * every sentence says it in the language of its table (`placeIn`).
 */
export type Place = string;
const cap = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);
/** The place in the words of `w`: the io's English name picks which of the two the table says; any other name stands as given. */
export const placeIn = (place: Place, w: Words = wordsNow()): string => (place === "this computer" ? w.placeComputer : place === "this device" ? w.placeDevice : place);

export const PROVIDER_NAME: Record<Provider, string> = { google: "Google", discord: "Discord" };
export const otherProvider = (provider: Provider): Provider => (provider === "google" ? "discord" : "google");

// --- The group's rows ---
// The rows' own words are the table's (`w.acctTitle`, `w.acctSignedOutLine`, ...); the functions below are the sentences that hold a value.
export const signInLabel = (provider: Provider, w: Words = wordsNow()): string => w.acctSignInWith({ provider: PROVIDER_NAME[provider] });
export const addLabel = (provider: Provider, w: Words = wordsNow()): string => w.acctAddProvider({ provider: PROVIDER_NAME[provider] });
/** What Sign out leaves, under its name in the Account panel. */
export const signOutDetail = (place: Place, w: Words = wordsNow()): string => w.acctSignOutDetail({ place: placeIn(place, w) });
/** The account's provider and label, at the right of the Account panel's title. */
export const accountNote = (provider: Provider, label: string): string => `${PROVIDER_NAME[provider]} \u00B7 ${label}`;
export const deleteAsk = (place: Place, w: Words = wordsNow()): string => w.acctDeleteAsk({ place: placeIn(place, w) });
/** What Upload automatically does, in the words of the client: the phone and the desktop upload when the app is left, the web app (no reliable leave event) when the app or the page opens. */
export const autoHelp = (place: Place, webApp: boolean, w: Words = wordsNow()): string => (webApp ? w.acctAutoHelpWeb({ place: placeIn(place, w) }) : w.acctAutoHelpApp({ place: placeIn(place, w) }));

export const signingInLine = (provider: Provider, adding: boolean, w: Words = wordsNow()): string => (adding ? w.acctAdding({ provider: PROVIDER_NAME[provider] }) : w.acctSigningIn({ provider: PROVIDER_NAME[provider] }));

// --- The code the desktop app's player types ---
/** The line of a desktop sign-in that waits: the browser's page shows the code. */
export const codeWaitingLine = (provider: Provider, adding: boolean, w: Words = wordsNow()): string => (adding ? w.acctCodeWaitingAdd({ provider: PROVIDER_NAME[provider] }) : w.acctCodeWaitingSignIn({ provider: PROVIDER_NAME[provider] }));

// --- Times ---
const sameDay = (a: Date, b: Date): boolean => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

const clock = (at: number): string => new Intl.DateTimeFormat(undefined, { timeStyle: "short" }).format(new Date(at));

/** A time in the device's own time: the time alone for today, the date and the time for another day. */
export function whenText(at: number, now: number): string {
  return sameDay(new Date(at), new Date(now)) ? clock(at) : localTime(at);
}

/** What made a save, for the Online line: `from the web app`. */
export function clientName(client: string, w: Words = wordsNow()): string {
  if (client === "phone") return w.acctFromPhone;
  if (client === "web") return w.acctFromWeb;
  if (client === "desktop") return w.acctFromDesktop;
  return w.acctFromOther;
}

/** `This device: 14:05`. */
export const deviceLine = (changedAt: number | null, now: number, place: Place, w: Words = wordsNow()): string => w.acctDeviceLine({ place: cap(placeIn(place, w)), time: changedAt === null ? w.acctNoChanges : whenText(changedAt, now) });
/** `Online: 14:05, from the web app`, or `Online: nothing yet`. */
export const onlineLine = (online: SaveFacts | null, now: number, w: Words = wordsNow()): string => (online ? w.acctOnlineLine({ time: whenText(online.changedAt, now), from: clientName(online.client, w) }) : w.acctOnlineNothing);
/** `Last upload from this device: 14:05`, the time of the last upload that worked. */
export const uploadedLine = (uploadedAt: number, now: number, place: Place, w: Words = wordsNow()): string => w.acctUploadedLine({ place: placeIn(place, w), time: whenText(uploadedAt, now) });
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

/** The device's tile: `This computer`, `1:17 PM`, `Today`; on another day `Nov 9, 1:17 PM` and no line; before any change, `No changes yet` and no line. */
export const deviceSide = (changedAt: number | null, now: number, place: Place, w: Words = wordsNow()): SideWords => ({
  name: cap(placeIn(place, w)),
  time: changedAt === null ? w.acctNoChanges : tileTime(changedAt, now),
  source: changedAt !== null && sameDay(new Date(changedAt), new Date(now)) ? w.acctToday : null,
});
/** The online save's tile: `Online`, the time as the device's tile gives it, and `From the web app`; with nothing online, `Nothing yet` and no line. */
export const onlineSide = (online: SaveFacts | null, now: number, w: Words = wordsNow()): SideWords =>
  online ? { name: w.acctOnlineName, time: tileTime(online.changedAt, now), source: cap(clientName(online.client, w)) } : { name: w.acctOnlineName, time: w.acctNothingYet, source: null };

/** A time line with the word Latest after it when it is the later side. The word is text, so the page never says it by colour alone. */
export const withLatest = (line: string, latest: boolean, w: Words = wordsNow()): string => (latest ? `${line}\u00a0·\u00a0${w.acctLatest}` : line);

// --- The five states ---
export type StateWords = {
  line: string;
  /** The button of the state, or null for none. `ask` is the question a button opens in place; the both-changed state has `choices` instead of a button. */
  button: { label: string; ask: string | null } | null;
  /** The both-changed state's two choices, the later side first. */
  choices: { side: "device" | "online"; label: string; latest: boolean }[] | null;
};

/** The question before the online save replaces everything on the device. `deviceLater` says the device changed after the online save. */
export const getAsk = (place: Place, deviceLater: boolean, w: Words = wordsNow()): string => (deviceLater ? w.acctGetAskLater({ place: placeIn(place, w), placeCap: cap(placeIn(place, w)) }) : w.acctGetAsk({ place: placeIn(place, w) }));
/** The question before the device's saves replace the online save. `onlineLater` says the online save changed after the device. */
export const uploadAsk = (place: Place, onlineLater: boolean, w: Words = wordsNow()): string => (onlineLater ? w.acctUploadAskLater({ place: placeIn(place, w) }) : w.acctUploadAsk({ place: placeIn(place, w) }));

// The line that helps a player who made two accounts find the first one: only while the account has one provider.
const otherProviderExtra = (providers: readonly Provider[], w: Words): string | null => (providers.length === 1 && providers[0] ? otherProviderLine(otherProvider(providers[0]), w) : null);

export const noSavesToUpload = (place: Place, w: Words = wordsNow()): string => w.acctNoSavesToUpload({ place: placeIn(place, w) });

/** The line and the button of a state; `providers` lets the nothing-online state name the other provider while the account has one. The line says why the state is the state; Online and the device's line carry the times. */
export function stateWords(latest: Latest, providers: readonly Provider[], place: Place, w: Words = wordsNow()): StateWords & { extra: string | null } {
  const none = { choices: null, extra: null };
  const where = placeIn(place, w);
  switch (latest.state) {
    case "same":
      return { line: w.acctStateSame, button: null, ...none };
    case "device":
      return { line: w.acctStateDevice({ placeCap: cap(where) }), button: { label: w.acctUploadLabel({ place: where }), ask: null }, ...none };
    case "online":
      return { line: latest.empty ? w.acctStateOnlineEmpty({ place: where }) : w.acctStateOnline({ place: where }), button: { label: w.acctGetLabel, ask: getAsk(place, false, w) }, ...none };
    case "none-online":
      return {
        line: latest.hasSaves ? w.acctStateNoneHasSaves : noSavesToUpload(place, w),
        button: latest.hasSaves ? { label: w.acctUploadLabel({ place: where }), ask: null } : null,
        choices: null,
        extra: otherProviderExtra(providers, w),
      };
    case "both": {
      const sides: ("device" | "online")[] = latest.later === "device" ? ["device", "online"] : ["online", "device"];
      return {
        line: latest.later === "device" ? w.acctStateBothDevice({ placeCap: cap(where) }) : w.acctStateBothOnline,
        button: null,
        choices: sides.map((side) => ({ side, label: side === "device" ? w.acctUploadLabel({ place: where }) : w.acctGetLabel, latest: side === latest.later })),
        extra: null,
      };
    }
  }
}

/** The question under a choice of the both-changed state: which side is replaced, and that it changed later when it did. */
export const choiceAsk = (side: "device" | "online", later: "device" | "online", place: Place, w: Words = wordsNow()): string => (side === "device" ? uploadAsk(place, later === "online", w) : getAsk(place, later === "device", w));

/** The line that helps a player who made two accounts find the first one. */
export const otherProviderLine = (provider: Provider, w: Words = wordsNow()): string => w.acctOtherProvider({ provider: PROVIDER_NAME[provider], add: addLabel(provider, w) });

// --- Two accounts met ---
export const joinLine = (provider: Provider, w: Words = wordsNow()): string => w.acctJoinLine({ provider: PROVIDER_NAME[provider] });
const names = (providers: readonly Provider[], w: Words): string => providers.map((provider) => PROVIDER_NAME[provider]).join(` ${w.listAnd} `);
/** One side of the join, named by its provider: `Your Google account: 14:05, from the web app`. */
export const joinSide = (providers: readonly Provider[], facts: SaveFacts | null, now: number, w: Words = wordsNow()): string =>
  w.acctJoinSide({ names: names(providers, w), what: facts ? w.acctWhenFrom({ time: whenText(facts.changedAt, now), from: clientName(facts.client, w) }) : w.acctJoinNothing });
/** One side of the join as a tile: `Your Google account`, the time and where the save came from, as the online tile says them. */
export const joinTile = (providers: readonly Provider[], facts: SaveFacts | null, now: number, w: Words = wordsNow()): SideWords => ({ ...onlineSide(facts, now, w), name: w.acctJoinName({ names: names(providers, w) }) });
/** The button under a side of the join, named by the account's provider so it is not taken for the other side's. */
export const keepSave = (providers: readonly Provider[], w: Words = wordsNow()): string => w.acctKeepSave({ names: names(providers, w) });
/** The question after a side is chosen: the other side's online save is deleted. */
export const joinAsk = (deleted: readonly Provider[], facts: SaveFacts | null, w: Words = wordsNow()): string => (facts ? w.acctJoinAskDeletes({ names: names(deleted, w) }) : w.acctJoinAskJoins({ names: names(deleted, w) }));

// --- Sentences after a call ---
export const providerAdded = (provider: Provider, w: Words = wordsNow()): string => w.acctProviderAdded({ provider: PROVIDER_NAME[provider] });
export const providerTaken = (provider: Provider, w: Words = wordsNow()): string => w.acctProviderTaken({ provider: PROVIDER_NAME[provider] });
/** A read on opening the page that failed: what failed comes first, then the refusal's reason. */
export const readFailed = (reason: string, w: Words = wordsNow()): string => w.acctReadFailed({ reason });

/** What a refused call says. */
export function refusalText(reason: Reason, retryAfter?: number, w: Words = wordsNow()): string {
  switch (reason) {
    case "offline":
      return w.acctRefuseOffline;
    case "timeout":
      return w.acctRefuseTimeout;
    case "unauthorized":
      return w.acctEndedLine;
    case "not_ready":
      return w.acctWrongCode;
    case "rate_limited":
      if (!retryAfter) return w.acctRefuseRateLimited;
      // A limit of a day (the tables one account opens) can be many hours away.
      return retryAfter > 2 * 60 * 60 ? w.acctRefuseRateLimitedHour({ hours: Math.ceil(retryAfter / 3600) }) : w.acctRefuseRateLimitedMin({ minutes: Math.ceil(retryAfter / 60) });
    case "too_large":
      return w.acctRefuseTooLarge;
    case "not_a_backup":
      return w.acctRefuseNotABackup;
    case "conflict":
      return w.acctConflict;
    case "not_found":
      return w.acctRefuseNotFound;
    case "unavailable":
      return w.acctRefuseUnavailable;
    case "forbidden":
      return w.acctRefuseForbidden;
    case "bad_request":
      return w.acctRefuseBadRequest;
    case "bad_answer":
      return w.acctRefuseBadAnswer;
    case "no_name":
      return w.acctRefuseNoName;
    case "table_full":
      return w.acctRefuseTableFull;
    case "no_spectators":
      return w.acctRefuseNoSpectators;
    case "name_taken":
      return w.acctRefuseNameTaken;
    case "name_too_soon":
      return w.acctRefuseNameTooSoon;
    case "room_limit":
      return w.acctRefuseRoomLimit;
    case "no_discord":
      return w.acctRefuseNoDiscord;
    case "cannot_remind":
      return w.acctRefuseCannotRemind;
    case "remind_too_soon":
      return w.acctRefuseRemindTooSoon;
    case "dms_closed":
      return w.acctRefuseDmsClosed;
    case "banned":
      return w.acctRefuseBanned({ contact: CONTACT_ADDRESS });
    case "failed":
      return w.acctRefuseFailed;
  }
}
