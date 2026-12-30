// What the player does about a seat of an online game in play (docs/architecture.md, Online session, The screens, Seats in play): leaving through the Leave sheet, taking a given or an absent seat, ending the game,
// and going on alone from a stopped table. The room's answer ends the table's place for this player (`ended`), and the table then leaves: the game written as a standalone one when it goes on here (`handOver`), the
// table's copy deleted when it does not. Each runs from an event or an effect, never from a render.
import { useRouter } from "expo-router";
import { useEffect, useEffectEvent, useState } from "react";

import { useMinute } from "../remind/use-minute";

import { seatOffer, type EndReason, type OnlineStore } from "../../../campaign/online";
import type { DockButton } from "../../../play/choice/table-choice";
import { useDatabases } from "../../data/databases";
import { goBack } from "../../nav/go-back";
import type { OnlineRequest } from "../../table/view";
import { askSeat, handOver, retractSeat } from "../hand-over";
import { endPlace } from "../close-table";
import { finishTable } from "../table";
import { remindRequest, remindSecondary, REMIND_TEST_ID, type RemindState } from "../remind/view";
import { REQUEST_IDS, givenRequest, stoppedRequest, takeConfirmRequest, takeRequest } from "../table-request";
import { canCloseOf, canHandOverOf, canSendSeatOf, noticeOf, presenceOfSnapshot, reportableOf, roomOf, seatOfSnapshot, statusOfSnapshot, useStoreValue } from "../use-store-value";
import { useWords } from "../../../ui/words";
import { leaveToTab } from "../../nav/to-tab";

/** The statuses where the player can still give the seat: the game is in play and the player holds one. */
const IN_PLAY = new Set(["live", "syncing", "repairing", "waiting", "mismatch", "disconnected"]);

/**
 * The room closed this player's place with `taken` (the game goes on here), `gave` or `ended`: the table leaves. The game goes on as a standalone one when it was taken, and the table's copy is deleted when it was not.
 * It lives above the table (waiting-room.tsx), which the screen replaces with a line once a place has ended.
 */
export function useSeatEnd(store: OnlineStore): void {
  const router = useRouter();
  const { user } = useDatabases();
  const status = useStoreValue(store, statusOfSnapshot);
  const ended: EndReason | null = status.kind === "ended" ? status.reason : null;
  const leave = useEffectEvent((why: EndReason) => {
    if (why === "taken") {
      const id = handOver(user, store);
      if (id) {
        router.replace({ pathname: "/standalone/table/[gameId]", params: { gameId: id } });
        return;
      }
    }
    if (why !== "taken" && why !== "gave" && why !== "ended") return;
    const code = store.session.room?.code;
    if (code) finishTable(user, code);
    leaveToTab(router, "/scenarios");
  });
  useEffect(() => {
    if (ended !== null) leave(ended);
  }, [ended]);
}

export type SeatFlow = {
  /** The dock's decision about a seat, or null. */
  request: OnlineRequest | null;
  /** What Back and the menu's Leave do: the Leave sheet while the game is in play and the player holds a seat, the way back otherwise. */
  leave: () => void;
  sheet: { open: boolean; name: string; canGive: boolean; canClose: boolean; back: () => void; give: () => void; close: () => void; stay: () => void };
};

/**
 * The seat flow of one table. `line` is the dock's own waiting line (the other player decides), the title of the offer to take an absent seat and of the Remind on Discord button that stands where the player waits; `other` is the other player's
 * name; `remind` is the control's state and its send (a tap calls `send`, nothing else does), or null unless the player waits for the other player's decision (never for a spectator).
 */
export function useSeatFlow(store: OnlineStore, line: string | null, other: string, remind: { state: RemindState; send: () => void } | null): SeatFlow {
  const w = useWords();
  const router = useRouter();
  const { user } = useDatabases();
  const status = useStoreValue(store, statusOfSnapshot);
  const room = useStoreValue(store, roomOf);
  const seat = useStoreValue(store, seatOfSnapshot);
  const presence = useStoreValue(store, presenceOfSnapshot);
  const reportable = useStoreValue(store, reportableOf);
  const canHandOver = useStoreValue(store, canHandOverOf);
  const canSend = useStoreValue(store, canSendSeatOf);
  const canClose = useStoreValue(store, canCloseOf);
  const notice = useStoreValue(store, noticeOf);
  const now = useMinute();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [report, setReport] = useState<"idle" | "sent" | "large">("idle");
  const [confirming, setConfirming] = useState(false);
  // A refusal of the seat, or the end of the place by another reason, takes the game this device wrote for it away again.
  useEffect(() => {
    if (notice !== null || (status.kind === "ended" && status.reason !== "taken")) retractSeat(user, store);
  }, [notice, status, store, user]);

  const leaveRoom = () => {
    const code = store.session.room?.code;
    if (code) finishTable(user, code);
    leaveToTab(router, "/scenarios");
  };
  const toStandalone = (): boolean => {
    const id = handOver(user, store);
    if (id) router.replace({ pathname: "/standalone/table/[gameId]", params: { gameId: id } });
    return id !== null;
  };

  const holds = seat !== null && room?.phase === "playing" && IN_PLAY.has(status.kind) && room.given === undefined;
  const away = presence.find((one) => one.seat !== seat);
  const offer = seatOffer(room, seat, now);

  const pressGiven = (button: DockButton) => {
    if (button.testID === REQUEST_IDS.givenContinue) askSeat(user, store);
    else if (button.testID === REQUEST_IDS.givenEnd) store.dispatch({ type: "endTable" });
  };
  const extra = remind ? remindSecondary(remind.state, other, now, w) : null;
  const pressTake = (button: DockButton) => {
    if (button.testID === REQUEST_IDS.takeConfirm) return askSeat(user, store);
    if (button.testID === REMIND_TEST_ID) {
      if (extra?.live) remind?.send();
      return;
    }
    setConfirming(true);
  };
  const pressConfirm = (button: DockButton) => {
    if (button.testID === REQUEST_IDS.takeConfirm) askSeat(user, store);
    setConfirming(false);
  };
  const pressStopped = (button: DockButton) => {
    if (button.testID === REQUEST_IDS.stoppedContinue) {
      // Only a table that hears it goes on alone here: the room is told first, so it never keeps a table whose game left.
      if (!store.getSnapshot().canSendSeat) return;
      store.dispatch({ type: "continueAlone" });
      toStandalone();
    } else if (button.testID === REQUEST_IDS.stoppedLeave) leaveRoom();
    else if (button.testID === REQUEST_IDS.stoppedReport) {
      if (store.reportTooLarge()) return setReport("large");
      store.dispatch({ type: "report" });
      setReport("sent");
    }
  };

  let request: OnlineRequest | null = null;
  if (status.kind === "given") request = givenRequest(status.by ?? other, canHandOver && canSend, pressGiven, w);
  else if (status.kind === "stopped") {
    const built = stoppedRequest({ world: status.reason === "world", canContinue: canHandOver && canSend, canReport: reportable && report === "idle", press: pressStopped }, w);
    request = report === "idle" ? built : { ...built, note: report === "sent" ? w.onReportSent : w.onReportTooLarge };
  } else if (offer?.kind === "absent" && line !== null && canHandOver) {
    const name = away?.displayName ?? other;
    request = confirming ? takeConfirmRequest(line, name, pressConfirm, w) : takeRequest(line, name, offer.days, pressTake, extra ?? undefined, w);
  } else if (remind && line !== null && status.kind === "live" && room?.phase === "playing") request = remindRequest(line, other, remind.state, now, remind.send, away?.connected === false, w);

  const leave = () => (holds ? setSheetOpen(true) : goBack(router, "/scenarios"));
  return {
    request,
    leave,
    sheet: {
      open: sheetOpen && holds,
      name: other,
      canGive: status.kind !== "disconnected",
      canClose,
      back: () => {
        setSheetOpen(false);
        goBack(router, "/scenarios");
      },
      give: () => {
        setSheetOpen(false);
        store.dispatch({ type: "giveSeat" });
      },
      close: () => {
        setSheetOpen(false);
        endPlace(store, user, store.session.room?.code ?? null, "closeTable");
        leaveToTab(router, "/scenarios");
      },
      stay: () => setSheetOpen(false),
    },
  };
}
