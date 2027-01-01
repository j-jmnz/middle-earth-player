// The online table's place, `/online/<code>`, `/online/table/<code>` and `/online/result/<code>` (docs/architecture.md, Online session, The screens; docs/brief.md, Screens): it makes the table's store, connects it and says what the connection is doing. While the room is in its
// lobby it shows the waiting room (lobby-view.tsx); a refused ticket opens the sheet that fixes it (sign in, a display name); a place that ended says why. Once the room has dealt (or a stored copy holds the game) the waiting room's route goes to the table's, which turns to landscape, and the table's route shows the table (table-view.tsx).
import { useRouter } from "expo-router";
import { useEffect, useState, type ReactNode } from "react";
import { Platform, View } from "react-native";

import { onlineConfig, type OnlineStore, type UpdateNeeds } from "../../campaign/online";
import { foldRounds } from "../../play/store/log/rounds";
import { useDatabases } from "../data/databases";
import { ActionBar, BodyText, NavBar, PrimaryButton, Screen, ScreenScroll } from "../kit/chrome";
import { RingLoader } from "../kit/ring-loader";
import { Text } from "../../ui/text";
import { goBack } from "../nav/go-back";
import { ChatLayer, ChatProvider } from "./chat/host";
import { CloseTable } from "./close-table";
import { OPEN_TRIES } from "./host-run";
import { ContactText } from "./chat/contact-text";
import { LobbyView } from "./lobby-view";
import { nonceOf } from "./open-table";
import { NameSheet, SignInSheet } from "./sheets";
import { OnlineResult } from "./result-view";
import { OnlineTable } from "./table-view";
import { UpdateNeededSheet } from "../update/needed-sheet";
import { finishTable, openTable } from "./table";
import { useOnlineAccount } from "./use-account";
import { useClaimReturn } from "./use-return";
import { useSeatEnd } from "./seat/use-seat-flow";
import { blockedOf, canCloseOf, failedOf, roomOf, seatOfSnapshot, shownOf, statusOfSnapshot, useStoreValue } from "./use-store-value";
import { finishInviteReturn } from "./return";
import { bannedSentence } from "./chat/words";
import { statusLine, blockedWords, endedWords, failedWords, updateTableLine } from "./words";
import { worldForCatalog } from "./world-for";
import { useWords } from "../../ui/words";

// A screen that says one thing and leaves the way out at the foot, in thumb reach: the title (when the player was turned away), the line in the reading column, and the action bar (the home button, or the screen's own action).
// `loading`: the screen waits for the room (connecting, the deal on its way), so the ring loader pulses over the line.
function Frame({ children, onBack, action, title, home, loading }: { children: string; onBack?: () => void; action?: ReactNode; title?: string; home?: boolean; loading?: boolean }) {
  const w = useWords();
  const router = useRouter();
  return (
    <Screen testID="online-table">
      <NavBar backLabel="Scenarios" backTestID="online-table-back" onBack={() => (onBack?.(), goBack(router, "/scenarios"))} />
      <ScreenScroll top={0} bottom={16} max="readable">
        {title ? (
          <Text accessibilityRole="header" className="mt-4 text-title font-semibold text-bone" testID="online-table-title">
            {title}
          </Text>
        ) : null}
        {loading ? (
          <View className="mt-10 mb-2">
            <RingLoader testID="online-table-loading" />
          </View>
        ) : null}
        <ContactText className={loading ? "mt-4 text-center" : "mt-4"} testID="online-table-line">
          {children}
        </ContactText>
      </ScreenScroll>
      {action || home ? (
        <ActionBar testID="online-table-bar">
          {action}
          {home ? <PrimaryButton testID="online-table-home" label={w.onScenariosButton} onPress={() => goBack(router, "/scenarios")} /> : null}
        </ActionBar>
      ) : null}
    </Screen>
  );
}

/** A table this build is too old for: the line behind, and the update sheet over it (src/screens/update/needed-sheet.tsx), open until the player says Cancel. */
const WEB = Platform.OS === "web";

function UpdateNeededFrame({ needs, code }: { needs: UpdateNeeds | null; code: string }) {
  const w = useWords();
  const [open, setOpen] = useState(true);
  return (
    <>
      <Frame action={needs !== null && !open ? <PrimaryButton testID="online-update" label={w.onUpdateButton} onPress={() => setOpen(true)} /> : undefined}>{updateTableLine(WEB, w)}</Frame>
      {needs !== null ? <UpdateNeededSheet open={open} onClose={() => setOpen(false)} minimum={needs} code={code} /> : null}
    </>
  );
}

export function WaitingRoom({ code, at = "lobby" }: { code: string; at?: "lobby" | "table" | "result" }) {
  const { user, catalog } = useDatabases();
  const { io } = useOnlineAccount();
  const [store] = useState(() => openTable({ user, io, code, config: onlineConfig({ foldRounds, worldFor: worldForCatalog(catalog), nonce: nonceOf(io.random(9)) }) }));
  return store ? (
    <ChatProvider store={store}>
      <Room store={store} code={code} at={at} />
    </ChatProvider>
  ) : null;
}

function Room({ store, code, at }: { store: OnlineStore; code: string; at: "lobby" | "table" | "result" }) {
  const w = useWords();
  const router = useRouter();
  const { user } = useDatabases();
  const { io, state } = useOnlineAccount();
  const room = useStoreValue(store, roomOf);
  const status = useStoreValue(store, statusOfSnapshot);
  const seat = useStoreValue(store, seatOfSnapshot);
  const blocked = useStoreValue(store, blockedOf);
  const failed = useStoreValue(store, failedOf);
  const canClose = useStoreValue(store, canCloseOf);
  const dealt = useStoreValue(store, shownOf) !== null;
  const [sheet, setSheet] = useState<"sign-in" | "name" | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  const signedIn = state.kind === "signed-in";

  useSeatEnd(store);
  // The store connects once for this screen's key; a screen shown again by React Activity finds it running.
  useEffect(() => {
    store.start();
  }, [store]);
  // A ticket asked before the saved sign-in was read comes back unauthorized: it goes again once the player is known to be signed in.
  useEffect(() => {
    if (blocked === "unauthorized" && signedIn) store.start();
  }, [blocked, signedIn, store]);
  // A dealt game belongs on the table's route (landscape), a room still in its lobby on this one. The effect is safe to run again.
  useEffect(() => {
    if (dealt && at === "lobby") router.replace({ pathname: "/online/table/[code]", params: { code } });
    else if (!dealt && at !== "lobby" && room?.phase === "lobby") router.replace({ pathname: "/online/[code]", params: { code } });
  }, [dealt, at, room?.phase, router, code]);
  // The sign-in's browser page comes back to this address with a claim.
  useClaimReturn(
    (claim) => {
      void finishInviteReturn(io, claim).then((done) => setSaid(done?.failed ? done.text : null));
    },
    () => router.replace({ pathname: "/online/[code]", params: { code } }),
  );

  if (blocked === "unauthorized" || blocked === "no_name") {
    const signIn = blocked === "unauthorized";
    return (
      <Screen testID="online-table">
        <NavBar backLabel="Scenarios" backTestID="online-table-back" onBack={() => goBack(router, "/scenarios")} />
        <BodyText className="mt-4" testID="online-table-line">
          {signIn ? w.onSignInInviteBody : w.onNameBody}
        </BodyText>
        {said ? (
          <BodyText tone="danger" className="mt-3" testID="online-return-said">
            {said}
          </BodyText>
        ) : null}
        <PrimaryButton testID="online-fix" label={signIn ? w.onSignInButton : w.onNameTitle} onPress={() => setSheet(signIn ? "sign-in" : "name")} />
        <SignInSheet visible={sheet === "sign-in"} onClose={() => setSheet(null)} io={io} purpose={{ kind: "invite", code }} onSignedIn={() => (setSheet(null), store.start())} />
        <NameSheet visible={sheet === "name"} onClose={() => setSheet(null)} io={io} onSaved={() => (setSheet(null), store.start())} />
      </Screen>
    );
  }
  if (blocked !== null) return <Frame title={bannedSentence(blocked) !== null ? w.onChBannedTitle : w.onCannotJoinTitle} home>{blockedWords(blocked)}</Frame>;
  // A spectator whom the players turned away because Spectators went off may watch again later: the table is forgotten as one to watch. A removed one stays refused by the room.
  // A table that is full turns the player away as a refused ticket does: the title, the line and the way out.
  if (status.kind === "ended") return <Frame {...(status.reason === "spectators_off" ? { onBack: () => finishTable(user, code) } : {})} {...(status.reason === "full" ? { title: w.onCannotJoinTitle, home: true } : {})}>{endedWords(status.reason)}</Frame>;
  if (dealt && at === "table") return <OnlineTable store={store} code={code} />;
  if (dealt && at === "result") return <OnlineResult store={store} code={code} />;
  if (status.kind === "update") return <UpdateNeededFrame needs={status.needs} code={code} />;
  // The deal did not open on this device: the host can close the table, and the other player has the way out.
  if (status.kind === "stopped") return <Frame {...(canClose ? { action: <CloseTable store={store} code={code} /> } : { home: true })}>{statusLine(status, null, true, 0, w) ?? w.onTableStarting}</Frame>;
  // Two tries failed: the line says why, and the link goes on trying, so the loader stays.
  if (room === null && failed !== null && failed.tries >= OPEN_TRIES) return <Frame loading>{failedWords(failed, w)}</Frame>;
  if (room === null) return <Frame loading={status.kind !== "disconnected"}>{status.kind === "disconnected" ? w.onDroppedLine : w.onConnectingLine}</Frame>;
  if (room.phase !== "lobby" || status.kind !== "lobby") {
    // Dropped in the lobby: the screen stays and says so. Dealt or over: the table's route is next.
    return room.phase === "lobby" ? (
      <>
        <LobbyView store={store} code={code} room={room} seat={seat} dropped />
        <ChatLayer />
      </>
    ) : (
      <Frame loading>{w.onTableStarting}</Frame>
    );
  }
  return (
    <>
      <LobbyView store={store} code={code} room={room} seat={seat} dropped={false} />
      <ChatLayer />
    </>
  );
}
