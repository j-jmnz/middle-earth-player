// The requests of an online table in the dock (docs/architecture.md, Online session, The screens; docs/design-system.md, Online play). The Resign request is a decision of the dock: the other player's request has Keep
// playing as its primary and Agree as its secondary (a second tap, since it ends the game as a loss); the player's own request shows who it waits for and a Withdraw. A seat given to the player, a seat to take and a
// stopped table are dock decisions the same way. Pure: the table view passes what each press does in.
import type { DockButton } from "../../play/choice/table-choice";
import type { OnlineRequest } from "../table/view";
import { givenTitle, takeConfirmNote, takeSeatNote } from "./seat/words";
import { handsAsked, handsWaiting, resignAsked, resignWaiting } from "./words";
import { spectatorsAsked, spectatorsAskedNote, spectatorsKeep, spectatorsWaiting } from "./watch/words";
import { wordsNow, type Words } from "../../ui/words";

/** The test ids of the dock buttons a request holds: a press is told by its id, which no language changes. */
export const REQUEST_IDS = {
  givenContinue: "online-given-continue",
  givenEnd: "online-given-end",
  takeConfirm: "online-take-seat-confirm",
  stoppedContinue: "online-stopped-continue",
  stoppedReport: "online-stopped-report",
  stoppedLeave: "online-stopped-leave",
} as const;

const button = (label: string, testID: string, arm?: string): DockButton => ({ label, action: { kind: "close" }, arm: arm !== undefined, ...(arm !== undefined ? { armed: arm } : {}), testID });

type Proposal = { seat: number; what: { kind: string; option?: string; value?: boolean } };

/** The dock's request, or null when no Resign, Open hands or Spectators request is open. `proposal.seat` is the seat that asked; `reply(ok)` sends the answer, and `ok` false from the asker takes the request back. Open hands turned off applies at once, so only its request to turn on is ever open; a change of Spectators asks either way. */
export function requestOf(proposal: Proposal | null, seat: number | null, name: string, reply: (ok: boolean) => void, w: Words = wordsNow()): OnlineRequest | null {
  if (!proposal || seat === null) return null;
  const { what } = proposal;
  const hands = what.kind === "option" && what.option === "openHands";
  const spectators = what.kind === "option" && what.option === "spectators";
  if (what.kind !== "resign" && !hands && !spectators) return null;
  if (spectators) {
    const on = what.value === true;
    const agree: DockButton = button(w.onHandsAgree, "online-spectators-agree");
    if (proposal.seat === seat) return { title: spectatorsWaiting(name, on, w), primary: null, secondary: [button(w.onHandsWithdraw, "online-spectators-withdraw")], answer: () => reply(false) };
    return { title: spectatorsAsked(name, on, w), note: spectatorsAskedNote(on, w), primary: button(spectatorsKeep(on, w), "online-spectators-keep"), secondary: [agree], answer: (pressed) => reply(pressed.testID === agree.testID) };
  }
  if (hands) {
    const agree = button(w.onHandsAgree, "online-hands-agree");
    if (proposal.seat === seat) return { title: handsWaiting(name, w), primary: null, secondary: [button(w.onHandsWithdraw, "online-hands-withdraw")], answer: () => reply(false) };
    return { title: handsAsked(name, w), note: w.onHandsAskedNote, primary: button(w.onHandsKeep, "online-hands-keep"), secondary: [agree], answer: (pressed) => reply(pressed.testID === agree.testID) };
  }
  if (proposal.seat === seat) return { title: resignWaiting(name, w), primary: null, secondary: [button(w.onResignWithdraw, "online-resign-withdraw")], answer: () => reply(false) };
  const agree = button(w.onResignAgree, "online-resign-agree", w.onResignArmed);
  return { title: resignAsked(name, w), primary: button(w.onResignKeep, "online-resign-keep"), secondary: [agree], answer: (pressed) => reply(pressed.testID === agree.testID) };
}

/** The seat the other player gave to this one: go on with both seats on this device, or end the game. */
export function givenRequest(name: string, canContinue: boolean, press: (button: DockButton) => void, w: Words = wordsNow()): OnlineRequest {
  const goOn = button(w.onSeContinueTwoHanded, REQUEST_IDS.givenContinue);
  const end = button(w.onSeEndGameHere, REQUEST_IDS.givenEnd, w.onSeEndGameArmed);
  return { title: givenTitle(name, w), note: canContinue ? w.onSeGivenNote : w.onSeGivenWaitNote, primary: canContinue ? goOn : null, secondary: [end], answer: press };
}

/** The seat of a player who was away a week, while the game waits for them: `title` is the dock's own waiting line, and `remind` adds the Remind on Discord button beside Take the seat (its state is in its label). */
export function takeRequest(title: string, name: string, days: number, press: (button: DockButton) => void, remind?: { button: DockButton; problem: string | null }, w: Words = wordsNow()): OnlineRequest {
  return { title, note: takeSeatNote(name, days, w), primary: button(w.onSeTakeSeat, "online-take-seat"), secondary: remind ? [remind.button] : [], answer: press, ...(remind?.problem ? { problem: remind.problem } : {}) };
}

/** The second step of Take the seat: it says what the other player loses, and asks again (docs/design-system.md, Online play, Confirming). */
export function takeConfirmRequest(title: string, name: string, press: (button: DockButton) => void, w: Words = wordsNow()): OnlineRequest {
  return { title, note: takeConfirmNote(name, w), primary: button(w.onSeTakeSeat, REQUEST_IDS.takeConfirm), secondary: [button(w.onSeTakeCancel, "online-take-seat-cancel")], answer: press };
}

/** A stopped table: go on alone from this device's game when it holds one, send the report when the table has a fault to report, or leave. `world` says the devices' card data differs. */
export function stoppedRequest(opts: { world: boolean; canContinue: boolean; canReport: boolean; press: (button: DockButton) => void }, w: Words = wordsNow()): OnlineRequest {
  const alone = opts.world ? w.onSeStoppedAloneWorldNote : w.onSeStoppedAloneNote;
  const plain = opts.world ? w.onSeStoppedPlainWorld : w.onSeStoppedPlain;
  const goOn = button(w.onSeContinueAlone, REQUEST_IDS.stoppedContinue);
  const report = button(w.onReportButton, REQUEST_IDS.stoppedReport);
  return { title: w.onSeStoppedTitle, problem: opts.canContinue ? alone : plain, primary: opts.canContinue ? goOn : null, secondary: [...(opts.canReport ? [report] : []), button(w.onLeaveButton, REQUEST_IDS.stoppedLeave)], answer: opts.press };
}
