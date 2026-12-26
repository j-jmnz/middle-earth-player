// The Remind on Discord control (docs/plans/online-multiplayer.md, 14; docs/design-system.md, Online play): what a player sees where they wait for the other, from the state of their last tap. A reminder goes only on a tap: this file
// words and decides, it sends nothing. The answers of the account server map to one state, and a refusal that hides a block or a switched-off setting reads as "cannot get reminders". Pure: the hook (remind/state.ts) sends.
import { awayNote } from "../connection/words";
import { dayLabel, timeOfDay } from "../when";
import type { Refusal } from "../../account/api";
import type { DockButton } from "../../../play/choice/table-choice";
import type { OnlineRequest } from "../../table/view";
import { remindShort, remindCannot, remindClosed, remindNext, remindNoDiscord, remindNote, remindTooSoon } from "./words";
import { wordsNow, type Words } from "../../../ui/words";

export type RemindState =
  | { kind: "idle" }
  | { kind: "sending" }
  /** The message went; the next one to this player is allowed at `nextAt`. */
  | { kind: "sent"; nextAt: number }
  /** A refusal that no tap changes (a reason the other player has, or the limit): the button is dimmed with its reason until `until` (null: for as long as the table shows). */
  | { kind: "stopped"; reason: "cannot_remind" | "no_discord" | "dms_closed" | "remind_too_soon" | "forbidden"; nextAt: number | null }
  /** A failure that a tap may mend (offline, the bot down, too many taps). */
  | { kind: "failed"; busy: boolean };

/** The state after the server's answer to a tap. */
export function stateAfter(answer: { ok: true; value: number } | { ok: false; refusal: Refusal }): RemindState {
  if (answer.ok) return { kind: "sent", nextAt: answer.value };
  const { reason, nextAt } = answer.refusal;
  if (reason === "cannot_remind" || reason === "no_discord" || reason === "dms_closed" || reason === "forbidden") return { kind: "stopped", reason, nextAt: null };
  if (reason === "remind_too_soon") return { kind: "stopped", reason, nextAt: nextAt ?? null };
  return { kind: "failed", busy: reason === "rate_limited" };
}

const sameDay = (a: Date, b: Date): boolean => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

/** When the next reminder is allowed, in words: "today at 14:30", "tomorrow at 14:30" or "on 18 December at 14:30". */
export function whenWords(nextAt: number, now: number, w: Words = wordsNow()): string {
  const at = new Date(nextAt);
  const today = new Date(now);
  const tomorrow = new Date(now + 86_400_000);
  const time = timeOfDay(nextAt, w);
  if (sameDay(at, today)) return w.onReWhenToday({ time });
  if (sameDay(at, tomorrow)) return w.onReWhenTomorrow({ time });
  return w.onReWhenDay({ day: dayLabel(nextAt, now, false, w), time });
}

/** A state whose time has passed is idle again: the limit lets the next tap through. */
export function stateAt(state: RemindState, now: number): RemindState {
  if (state.kind === "sent" && state.nextAt <= now) return { kind: "idle" };
  if (state.kind === "stopped" && state.reason === "remind_too_soon" && state.nextAt !== null && state.nextAt <= now) return { kind: "idle" };
  return state;
}

export const REMIND_TEST_ID = "online-remind";

const buttonOf = (label: string): DockButton => ({ label, action: { kind: "close" }, arm: false, testID: REMIND_TEST_ID });

/** What the control shows for a state: the button's label, whether a tap does anything, the line that tells why it does not, and a muted note or a danger line. */
export function remindView(state: RemindState, name: string, now: number, w: Words = wordsNow()): { label: string; live: boolean; why: string | null; note: string | null; problem: string | null } {
  const shown = stateAt(state, now);
  switch (shown.kind) {
    case "idle":
      return { label: w.onReRemindButton, live: true, why: null, note: remindNote(name, w), problem: null };
    case "sending":
      return { label: w.onReRemindSending, live: false, why: null, note: remindNote(name, w), problem: null };
    case "failed":
      return { label: w.onReRemindButton, live: true, why: null, note: remindNote(name, w), problem: shown.busy ? w.onReRemindBusy : w.onReRemindFailed };
    case "sent":
      return { label: w.onReRemindSent, live: false, why: remindNext(whenWords(shown.nextAt, now, w), w), note: null, problem: null };
    case "stopped": {
      const why = {
        cannot_remind: remindCannot(name, w),
        no_discord: remindNoDiscord(name, w),
        dms_closed: remindClosed(name, w),
        forbidden: w.onReRemindNoTable,
        remind_too_soon: remindTooSoon(name, shown.nextAt === null ? w.onReWhenLater : whenWords(shown.nextAt, now, w), w),
      }[shown.reason];
      return { label: w.onReRemindButton, live: false, why, note: null, problem: null };
    }
  }
}

/** The dock's request where the player waits for the other: the waiting line as its title, the button, and a line under it. `press` runs on a tap of the live button. */
export function remindRequest(title: string, name: string, state: RemindState, now: number, press: () => void, away = false, w: Words = wordsNow()): OnlineRequest {
  const view = remindView(state, name, now, w);
  // A player who is away: the note says the seat is kept and the game goes on when they come back, in place of the bot's note.
  const note = away ? awayNote(name, w) : view.note;
  return { title, primary: buttonOf(view.label), secondary: [], answer: () => (view.live ? press() : undefined), ...(view.why !== null ? { why: view.why } : {}), ...(note !== null ? { note } : {}), ...(view.problem !== null ? { problem: view.problem } : {}) };
}

/**
 * What the take-seat panel adds beside Take the seat: the button, whether a tap sends and a danger line for a failure. The panel's note is as long as its two lines hold, so a state that cannot send shows its reason as the
 * button's own short label (`REMIND_SHORT`); the sentence and the time of the next reminder are on the waiting dock and the list.
 */
export function remindSecondary(state: RemindState, name: string, now: number, w: Words = wordsNow()): { button: DockButton; live: boolean; problem: string | null } {
  const view = remindView(state, name, now, w);
  const shown = stateAt(state, now);
  return { button: buttonOf(shown.kind === "stopped" ? remindShort(w)[shown.reason] : view.label), live: view.live, problem: view.problem };
}
