// The online table's screen (docs/architecture.md, Online session, The screens; docs/brief.md, Screens): the table of `src/screens/table/view.tsx` driven by the online store. The world and the rules context come from the configuration's
// last deal, the table's store is `onlineTableStore`, and the dock says whose decision it is while the other player decides (`otherLine`). Nothing is written to a save: the online store keeps the copy. When the game ends
// the table's own outcome sheet leads to the result.
import { useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Platform, useWindowDimensions } from "react-native";
import { useStore } from "zustand";

import type { TableStore } from "../../play/store/store";

import type { OnlineStore } from "../../campaign/online";
import { TableMusic } from "../../play/chrome/table-music";
import { bookletOf, campaignOfScenario, scenarioName } from "../data/campaign-data";
import { useDatabases } from "../data/databases";
import { goBack } from "../nav/go-back";
import { createPlayClock } from "../session/play-clock";
import { TableLoading } from "../table/loading";
import { TableView, type OnlineBits, type OnlineRequest, type OpenedTable } from "../table/view";
import type { TableNav } from "../table/table-nav";
import { dockLine } from "./table-line";
import { LeaveSheet } from "./seat/leave-sheet";
import { SpectatorsSheet } from "./watch/spectators-sheet";
import { finishTable } from "./table";
import { watchRequest } from "./watch/request";
import { remindAtOf } from "./remind/at";
import { useRemind } from "./remind/state";
import { useSeatFlow } from "./seat/use-seat-flow";
import { useOnlineAccount } from "./use-account";
import { OnlineOverlay } from "./table-overlay";
import { SEAT_BAND_ROOM } from "./sat-down/band";
import { clearSeatNoticeFor, useSeatNotice } from "./sat-down/notice";
import { onlineTableStore, openedOf } from "./table-store";
import { canActOf, openHandsOf, presenceOfSnapshot, roomOf, seatOfSnapshot, shownOf, spectatorCountOf, spectatorsOnOf, useStoreValue, watchersOf, watchingOf, whyNotOf } from "./use-store-value";
import { requestOf } from "./table-request";
import { resignWords } from "./words";
import { spectatorsRow } from "./watch/words";
import { peekTo } from "../../play/store/use-peek";
import { slotsOf } from "../../play/store/slot-reads";
import { holdHint, commitsWhat, defendsWhat } from "../../play/words/online/signals";
import { nameOfCard } from "../../play/store/signal-facts";
import { ChatLayer, ChatPreviewHere, useChatKit } from "./chat/host";
import { openOf, useChat } from "./chat/use-chat";
import { ChatPill } from "./chat/pill";
import { SpectatorMarks } from "./watch/marks";
import { trailWidth } from "./watch/marks-width";
import { TurnMark } from "./decision/turn-mark";
import { turnMarkWidth } from "./decision/turn-mark-width";
import { useDecisionCue } from "./decision/use-decision-cue";
import { SinceSheet } from "./since/since-sheet";
import { useSince } from "./since/use-since";
import { bannerRoomFor, ConnectionBanner } from "./connection/banner";
import { useConnectionPhase } from "./connection/use-connection";
import { useUiScale } from "../../ui/ui-scale";
import { dialPoints } from "./signals/dial-points";
import { SignalLayer } from "./signals/signal-layer";
import { usePrepared } from "./signals/use-prepared";
import { preparedRequest } from "./signals/prepared-request";
import { useWords } from "../../ui/words";
import { leaveToTab } from "../nav/to-tab";

// Where a move cannot go for a reason the dock says, the words of the session that are not "waiting for the table" (a move is on its way) or "catching up".
const PASSING = new Set(["Waiting for the table"]);
// The session's words for a move refused with no connection (`whyNot`, session/moves.ts).
const DISCONNECTED = "Disconnected";

export function OnlineTable({ store, code }: { store: OnlineStore; code: string }) {
  const w = useWords();
  const router = useRouter();
  const { catalog, user } = useDatabases();
  const shown = useStoreValue(store, shownOf);
  const opened = openedOf(store, catalog, shown);
  const table = opened ? onlineTableStore(store, opened.ctx, user, code) : null;
  if (!opened || !table) return <TableLoading onBack={() => goBack(router, "/scenarios")} backLabel={w.onTableBack} />;
  return <DealtTable store={store} table={table} opened={opened} code={code} />;
}

function DealtTable({ store, table, opened, code }: { store: OnlineStore; table: TableStore; opened: OpenedTable; code: string }) {
  const w = useWords();
  const clock = useMemo(() => createPlayClock(), []);
  const canAct = useStoreValue(store, canActOf);
  const whyNot = useStoreValue(store, whyNotOf);
  const seatNames = useStore(table, (state) => state.seatNames);
  const watching = useStore(table, (state) => state.watching);
  const game = useStore(table, (state) => state.game);
  const scenarioId = opened.world.scenario.id;
  const campaign = campaignOfScenario(scenarioId);
  const seat = useStoreValue(store, seatOfSnapshot);
  const other = seatNames.find((name, at) => at !== seat && name != null) ?? "the other player";
  // The player's own connection: the banner above the top bar while it is down, one line when it is back, and the dock's buttons dimmed while no move can go (the banner says why, so the dock does not).
  const connection = useConnectionPhase(store);
  // The dock's one line: the other player's decision, or why no move can go now (not while a move of the player's own is on its way, nor while the banner says the connection is down).
  const stuck = !canAct && whyNot !== null && !PASSING.has(whyNot) && !(connection === "down" && whyNot === DISCONNECTED) ? whyNot : null;
  const line = dockLine({ game, watching, seatNames, stuck });
  const openHands = useStoreValue(store, openHandsOf);
  const peeking = useStore(table, (state) => state.viewedSeat != null);
  const viewed = useStore(table, (state) => state.viewedSeat);
  const spectating = useStoreValue(store, watchingOf);
  // Remind on Discord stands where the player waits for the other player's decision, never for a spectator; only a tap on it sends (remind/state.ts).
  const { io } = useOnlineAccount();
  const remind = useRemind(code, io, remindAtOf(game));
  const flow = useSeatFlow(store, line, other, watching && !spectating ? remind : null);
  const watchers = useStoreValue(store, watchersOf);
  const spectatorCount = useStoreValue(store, spectatorCountOf);
  const spectatorsOn = useStoreValue(store, spectatorsOnOf);
  const [listOpen, setListOpen] = useState(false);
  const { user } = useDatabases();
  const router = useRouter();
  // A spectator stops watching: the store stops and the table is forgotten as one to watch, then the list of scenarios shows.
  const stopWatching = () => {
    finishTable(user, code);
    leaveToTab(router, "/scenarios");
  };
  const nav: TableNav = {
    backLabel: w.onTableBack,
    backAccessibilityLabel: "Back to the scenarios",
    back: "/scenarios",
    outcome: { pathname: "/online/result/[code]", params: { code } },
    booklet: campaign ? bookletOf(campaign.id, scenarioId) : null,
    online: true,
    ...(spectating ? { watching: true as const, leave: stopWatching } : { hands: openHands, spectators: spectatorsRow(spectatorCount, spectatorsOn, w), leave: flow.leave }),
  };
  const room = useStoreValue(store, roomOf);
  const asked = requestOf(room?.proposal ?? null, seat, other, (reply) => store.dispatch({ type: "reply", ok: reply }), w);
  // A spectator's dock: the note, the look at the other seat's area and Stop watching. The other seat is the one not shown now.
  const away = viewed === 1 ? 0 : 1;
  const baseRequest = spectating ? watchRequest({ title: line, over: game.lost || game.stageCleared, viewName: seatNames[away] ?? null, view: () => peekTo(table, viewed === 1 ? null : 1), stop: stopWatching }, w) : (asked ?? flow.request);
  // The prepared answer: held while the other player decides, sent when its question comes (signals/prepared.ts). A long press on a card opens the card menu.
  const prepared = usePrepared(store, table, opened.ctx, spectating ? null : seat);
  const [menu, setMenu] = useState<string | null>(null);
  // The card menu opened once at this table: the hint that tells of it is then no longer shown.
  const [taught, setTaught] = useState(false);
  const chat = useChatKit();
  // The chat panel lies over the dock: only then the dock cannot say whose decision it is, so the quiet line under the bar does.
  const chatOpen = useChat(store.chat, openOf);
  const held = watching && !spectating ? prepared.prepared : null;
  const prepareText = held === null ? null : held.kind === "defend" ? defendsWhat(nameOfCard(game, opened.ctx, held.cardId)) : commitsWhat(held.cardIds.map((id) => nameOfCard(game, opened.ctx, id)));
  const waitingHint: OnlineRequest | null = line !== null && watching && !spectating && !taught && asked === null && baseRequest === null && held === null ? { title: line, note: holdHint(Platform.OS === "web"), primary: null, secondary: [], answer: () => undefined } : null;
  const waiting = held !== null && prepareText !== null && asked === null ? preparedRequest({ title: line, what: prepareText, base: baseRequest, clear: () => prepared.holder.set(null, table.getState().moment?.seq ?? 0) }) : (baseRequest ?? waitingHint);
  // The turn mark: both names in one capsule, the asked seat lit (a spectator has none: the dials name both players). The other player's decision is also said as one quiet line under the bar.
  const presence = useStoreValue(store, presenceOfSnapshot);
  const lit = game.lost || game.stageCleared ? null : watching ? "other" : "you";
  const otherSeat = presence.find((one) => one.seat !== seat);
  const otherAway = otherSeat !== undefined && !otherSeat.connected;
  const markWidth = spectating ? 0 : turnMarkWidth(w.onDeTurnYou, other, otherAway);
  const s = useUiScale();
  // The sat-down band (sat-down/band.tsx) stands over this table's bar too, so the quiet lines sit below the connection banner and the band, as the bar does (table/view.tsx). A notice that leads to this table is answered by the table being open.
  const seatNotice = useSeatNotice();
  const noticeCode = seatNotice?.code ?? null;
  useEffect(() => {
    if (noticeCode === code) clearSeatNoticeFor(code);
  }, [noticeCode, code]);
  const { fontScale } = useWindowDimensions();
  const bannerRoom = bannerRoomFor(fontScale);
  const barRoom = ((connection === "down" ? bannerRoom : 0) + (seatNotice ? SEAT_BAND_ROOM : 0)) * s;
  const since = useSince({ store, table, ctx: opened.ctx, user, code, spectating });
  const cue = useDecisionCue({ store, table, ctx: opened.ctx, scenario: scenarioName(scenarioId), watching, down: connection === "down" });
  const barWidth = trailWidth(spectating, spectatorCount, chat?.visible === true, markWidth);
  const online: OnlineBits = {
    line,
    resign: resignWords(other, w),
    request: waiting,
    // A long press on a card of the table opens the card menu (View, Point, and a prepared answer); a pile, a hand card and a spectator keep the table's own.
    hold: (id) => {
      if (spectating) return false;
      const slot = slotsOf(table).find((one) => one.id === id);
      if (!slot || slot.kind === "pile" || slot.zone === "hand") return false;
      setMenu(id);
      setTaught(true);
      return true;
    },
    // An armed two-tap button tells the other player (a Pass reads "about to pass", any other answer "about to act"); a spectator has none.
    arm: spectating ? undefined : (button) => store.arm(button === null ? null : button.action.kind === "intent" && button.action.intent.type === "Pass" ? "pass" : "act"),
    layer: (frame) => (
      <SignalLayer store={store} table={table} ctx={opened.ctx} frame={frame} seat={spectating ? null : seat} prepared={prepared} openHands={openHands} open={frame.open} menu={menu} onMenuClose={() => setMenu(null)} view={frame.view} tap={frame.tap} />
    ),
    pill: barWidth > 0 ? (
      <>
        {spectating ? null : <TurnMark other={other} publicId={otherSeat?.publicId} lit={lit} away={otherAway} since={otherSeat?.awaySince ?? null} />}
        <SpectatorMarks watching={spectating} spectators={spectatorCount} />
        {chat?.visible ? <ChatPill chat={chat.chat} /> : null}
      </>
    ) : undefined,
    pillWidth: barWidth,
    above: <ChatPreviewHere />,
    dials: dialPoints(table, spectating),
    banner: connection === "down" ? (top) => <ConnectionBanner store={store} top={top} room={bannerRoom} /> : undefined,
    bannerRoom,
    offline: connection === "down" && !spectating ? w.onCoNotSent : null,
    since: (ask) => <SinceSheet since={since.since} ask={ask} mine={line === null} onClose={since.close} />,
    overlay: <OnlineOverlay store={store} handsOpen={openHands && !peeking} peeking={peeking} code={code} cue={cue} deciding={watching && !spectating && chatOpen ? line : null} back={connection === "back"} room={barRoom} />,
    hands: (row) => (row === "spectators" ? setListOpen(true) : store.dispatch({ type: "option", option: "openHands", value: !openHands })),
  };
  return (
    <>
      <TableMusic store={table} />
      <TableView session={opened} difficulty={spectating ? null : (room?.difficulty ?? null)} store={table} clock={clock} nav={nav} intents={() => store.session.active?.intents ?? null} online={online} />
      <ChatLayer />
      {spectating ? null : (
        <SpectatorsSheet
          open={listOpen}
          watchers={watchers}
          on={spectatorsOn}
          onRemove={(publicId) => store.dispatch({ type: "removeSpectator", publicId })}
          onToggle={(value) => (setListOpen(false), store.dispatch({ type: "option", option: "spectators", value }))}
          onClose={() => setListOpen(false)}
        />
      )}
      <LeaveSheet open={flow.sheet.open} name={flow.sheet.name} canGive={flow.sheet.canGive} canClose={flow.sheet.canClose} onBack={flow.sheet.back} onGive={flow.sheet.give} onClose={flow.sheet.close} onStay={flow.sheet.stay} />
    </>
  );
}
