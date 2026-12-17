// The requests of an online table in the dock (docs/architecture.md, Online session, The screens; docs/design-system.md, Online play). The Resign request is a decision of the dock: the other player's request has Keep
// playing as its primary and Agree as its secondary (a second tap, since it ends the game as a loss); the player's own request shows who it waits for and a Withdraw. A seat given to the player, a seat to take and a
// stopped table are dock decisions the same way. Pure: the table view passes what each press does in.
import type { DockButton } from "../../play/choice/table-choice";
import type { OnlineRequest } from "../table/view";
import { givenTitle, takeConfirmNote, takeSeatNote } from "./seat/words";
import { handsAsked, handsWaiting, resignAsked, resignWaiting } from "./words";
import { spectatorsAsked, spectatorsAskedNote, spectatorsKeep, spectatorsWaiting } from "./watch/words";
import { wordsNow } from "../../ui/words";

const KEEP: DockButton = { label: wordsNow().onResignKeep, action: { kind: "close" }, arm: false, testID: "online-resign-keep" };
const AGREE: DockButton = { label: wordsNow().onResignAgree, action: { kind: "close" }, arm: true, armed: wordsNow().onResignArmed, testID: "online-resign-agree" };
const WITHDRAW: DockButton = { label: wordsNow().onResignWithdraw, action: { kind: "close" }, arm: false, testID: "online-resign-withdraw" };

const HANDS_KEEP_BUTTON: DockButton = { label: wordsNow().onHandsKeep, action: { kind: "close" }, arm: false, testID: "online-hands-keep" };
const HANDS_AGREE_BUTTON: DockButton = { label: wordsNow().onHandsAgree, action: { kind: "close" }, arm: false, testID: "online-hands-agree" };
const HANDS_WITHDRAW_BUTTON: DockButton = { label: wordsNow().onHandsWithdraw, action: { kind: "close" }, arm: false, testID: "online-hands-withdraw" };

const SPECTATORS_AGREE_BUTTON: DockButton = { label: wordsNow().onHandsAgree, action: { kind: "close" }, arm: false, testID: "online-spectators-agree" };
const SPECTATORS_WITHDRAW_BUTTON: DockButton = { label: wordsNow().onHandsWithdraw, action: { kind: "close" }, arm: false, testID: "online-spectators-withdraw" };
const spectatorsKeepButton = (on: boolean): DockButton => ({ label: spectatorsKeep(on, wordsNow()), action: { kind: "close" }, arm: false, testID: "online-spectators-keep" });

type Proposal = { seat: number; what: { kind: string; option?: string; value?: boolean } };

/** The dock's request, or null when no Resign, Open hands or Spectators request is open. `proposal.seat` is the seat that asked; `reply(ok)` sends the answer, and `ok` false from the asker takes the request back. Open hands turned off applies at once, so only its request to turn on is ever open; a change of Spectators asks either way. */
export function requestOf(proposal: Proposal | null, seat: number | null, name: string, reply: (ok: boolean) => void): OnlineRequest | null {
  if (!proposal || seat === null) return null;
  const { what } = proposal;
  const hands = what.kind === "option" && what.option === "openHands";
  const spectators = what.kind === "option" && what.option === "spectators";
  if (what.kind !== "resign" && !hands && !spectators) return null;
  if (spectators) {
    const on = what.value === true;
    if (proposal.seat === seat) return { title: spectatorsWaiting(name, on, wordsNow()), primary: null, secondary: [SPECTATORS_WITHDRAW_BUTTON], answer: () => reply(false) };
    return { title: spectatorsAsked(name, on, wordsNow()), note: spectatorsAskedNote(on, wordsNow()), primary: spectatorsKeepButton(on), secondary: [SPECTATORS_AGREE_BUTTON], answer: (button) => reply(button.testID === SPECTATORS_AGREE_BUTTON.testID) };
  }
  if (hands) {
    if (proposal.seat === seat) return { title: handsWaiting(name, wordsNow()), primary: null, secondary: [HANDS_WITHDRAW_BUTTON], answer: () => reply(false) };
    return { title: handsAsked(name, wordsNow()), note: wordsNow().onHandsAskedNote, primary: HANDS_KEEP_BUTTON, secondary: [HANDS_AGREE_BUTTON], answer: (button) => reply(button.testID === HANDS_AGREE_BUTTON.testID) };
  }
  if (proposal.seat === seat) return { title: resignWaiting(name, wordsNow()), primary: null, secondary: [WITHDRAW], answer: () => reply(false) };
  return { title: resignAsked(name, wordsNow()), primary: KEEP, secondary: [AGREE], answer: (button) => reply(button.testID === AGREE.testID) };
}

const button = (label: string, testID: string, arm?: string): DockButton => ({ label, action: { kind: "close" }, arm: arm !== undefined, ...(arm !== undefined ? { armed: arm } : {}), testID });

export const GIVEN_CONTINUE = button(wordsNow().onSeContinueTwoHanded, "online-given-continue");
export const GIVEN_END = button(wordsNow().onSeEndGameHere, "online-given-end", wordsNow().onSeEndGameArmed);
export const TAKE = button(wordsNow().onSeTakeSeat, "online-take-seat");
export const TAKE_CONFIRM = button(wordsNow().onSeTakeSeat, "online-take-seat-confirm");
export const TAKE_CANCEL_BUTTON = button(wordsNow().onSeTakeCancel, "online-take-seat-cancel");
export const STOPPED_CONTINUE = button(wordsNow().onSeContinueAlone, "online-stopped-continue");
export const STOPPED_REPORT = button(wordsNow().onReportButton, "online-stopped-report");
export const STOPPED_LEAVE = button(wordsNow().onLeaveButton, "online-stopped-leave");

/** The seat the other player gave to this one: go on with both seats on this device, or end the game. */
export function givenRequest(name: string, canContinue: boolean, press: (button: DockButton) => void): OnlineRequest {
  return { title: givenTitle(name, wordsNow()), note: canContinue ? wordsNow().onSeGivenNote : wordsNow().onSeGivenWaitNote, primary: canContinue ? GIVEN_CONTINUE : null, secondary: [GIVEN_END], answer: press };
}

/** The seat of a player who was away a week, while the game waits for them: `title` is the dock's own waiting line, and `remind` adds the Remind on Discord button beside Take the seat (its state is in its label). */
export function takeRequest(title: string, name: string, days: number, press: (button: DockButton) => void, remind?: { button: DockButton; problem: string | null }): OnlineRequest {
  return { title, note: takeSeatNote(name, days, wordsNow()), primary: TAKE, secondary: remind ? [remind.button] : [], answer: press, ...(remind?.problem ? { problem: remind.problem } : {}) };
}

/** The second step of Take the seat: it says what the other player loses, and asks again (docs/design-system.md, Online play, Confirming). */
export function takeConfirmRequest(title: string, name: string, press: (button: DockButton) => void): OnlineRequest {
  return { title, note: takeConfirmNote(name, wordsNow()), primary: TAKE_CONFIRM, secondary: [TAKE_CANCEL_BUTTON], answer: press };
}

/** A stopped table: go on alone from this device's game when it holds one, send the report when the table has a fault to report, or leave. `world` says the devices' card data differs. */
export function stoppedRequest(opts: { world: boolean; canContinue: boolean; canReport: boolean; press: (button: DockButton) => void }): OnlineRequest {
  const alone = opts.world ? wordsNow().onSeStoppedAloneWorldNote : wordsNow().onSeStoppedAloneNote;
  const plain = opts.world ? wordsNow().onSeStoppedPlainWorld : wordsNow().onSeStoppedPlain;
  return { title: wordsNow().onSeStoppedTitle, problem: opts.canContinue ? alone : plain, primary: opts.canContinue ? STOPPED_CONTINUE : null, secondary: [...(opts.canReport ? [STOPPED_REPORT] : []), STOPPED_LEAVE], answer: opts.press };
}
