// The waiting room's controls (docs/design-system.md, Online play): the bar with I'm ready or Wait, not ready and the line that says what the table waits for, and under the content the table's own: the host's Remove and Close table, a guest's Leave table. Each sends one intent to
// the store; the room answers with the new picture, or a refusal the store keeps (`notice`).
import { useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";

import type { Lobby, OnlineStore } from "../../campaign/online";
import { useDatabases } from "../data/databases";
import { Label, NoticeSheet, PrimaryButton, SecondaryButton, TextButton } from "../kit/chrome";
import { lobbyLine } from "./waiting/words";
import { finishTable } from "./table";
import { roomOf, useStoreValue } from "./use-store-value";
import { leaveAsk, removeAsk, removeLabel } from "./words";
import { useWords } from "../../ui/words";
import { useSizeClass } from "../../ui/use-size-class";
import { DealLayout } from "../briefing/deal-layout";
import { leaveToTab } from "../nav/to-tab";

/** Sends the intent that ends this player's place and, once the room's answer closes the socket, deletes the copy and stops the store. The screen leaves at once. */
function endPlace(store: OnlineStore, user: Parameters<typeof finishTable>[0], code: string | null, intent: "leave" | "closeTable"): void {
  store.dispatch({ type: intent });
  if (code === null) return;
  const off = store.subscribe(() => {
    if (store.getSnapshot().status.kind !== "ended") return;
    off();
    finishTable(user, code);
  });
}

const noticeOf = (snapshot: { notice: string | null }) => snapshot.notice;

/** The foot of the screen: the line that says what the table waits for (while the room counts, that it deals in N seconds), and I'm ready or Wait, not ready, which stops the count. The button waits while the connection is down. */
export function LobbyBar({ store, lobby, ready, dropped, seconds }: { store: OnlineStore; lobby: Lobby; ready: boolean; dropped: boolean; seconds: number | null }) {
  const w = useWords();
  const notice = useStoreValue(store, noticeOf);
  const { size } = useSizeClass();
  const seated = lobby.mine !== null;
  const line = lobbyLine(lobby, seconds, w);
  const readyButton = ready ? (
    <SecondaryButton testID="online-unready" label={w.onUnreadyButton} tone="bone" disabled={dropped} onPress={() => store.dispatch({ type: "ready", ready: false })} />
  ) : (
    <PrimaryButton testID="online-ready" label={w.onReadyButton} disabled={dropped || !lobby.canReady} onPress={() => store.dispatch({ type: "ready", ready: true })} />
  );
  const notes = (
    <>
      {notice ? (
        <Label tone="danger" testID="online-notice">
          {notice}
        </Label>
      ) : null}
      {line ? (
        // Beside the button in the expanded pane the line starts with it, as the briefing's note does.
        <Label tone="muted" testID="online-waiting" className={seated && size === "expanded" ? "" : "text-center"}>
          {line}
        </Label>
      ) : null}
    </>
  );
  // A spectator has no button: the lines alone.
  return seated ? <DealLayout notes={notes} action={readyButton} /> : <View className="gap-2">{notes}</View>;
}

type Asking = "close" | "remove" | "leave" | null;

/** Remove (the host, with a guest seated), Close table (the host) and Leave table (a guest). Each asks first, and the question says what the player and the other player get. */
export function TableControls({ store, host, hasGuest, guestName, seated }: { store: OnlineStore; host: boolean; hasGuest: boolean; guestName: string | null; seated: boolean }) {
  const w = useWords();
  const router = useRouter();
  const { user } = useDatabases();
  const code = useStoreValue(store, roomOf)?.code ?? null;
  const [asking, setAsking] = useState<Asking>(null);

  function answer(): void {
    const was = asking;
    setAsking(null);
    if (was === "remove") return store.dispatch({ type: "remove" });
    endPlace(store, user, code, was === "leave" ? "leave" : "closeTable");
    leaveToTab(router, "/scenarios");
  }
  // A spectator has no place to give up: Stop watching stops the store and goes back to the list.
  if (!seated) {
    const stop = () => {
      if (code) finishTable(user, code);
      leaveToTab(router, "/scenarios");
    };
    return (
      <View className="mt-6 items-center gap-1" testID="online-table-controls">
        <TextButton testID="online-stop-watching" label={w.onWtStopWatching} tone="danger" onPress={stop} />
      </View>
    );
  }
  const remove = guestName ? removeAsk(guestName, w) : null;
  const ask =
    asking === "close"
      ? { title: w.onCloseTitle, body: w.onCloseBody, keep: w.onCloseKeep, confirm: w.onCloseConfirm }
      : asking === "leave"
        ? { ...leaveAsk(w), confirm: w.onLeaveButton }
        : asking === "remove" && remove && guestName
          ? { ...remove, confirm: removeLabel(guestName, w) }
          : null;
  return (
    <View className="mt-6 items-center gap-1" testID="online-table-controls">
      {host && hasGuest && guestName ? <TextButton testID="online-remove" label={removeLabel(guestName, w)} tone="danger" onPress={() => setAsking("remove")} /> : null}
      {host ? <TextButton testID="online-close" label={w.onCloseButton} tone="danger" onPress={() => setAsking("close")} /> : <TextButton testID="online-leave" label={w.onLeaveButton} tone="danger" onPress={() => setAsking("leave")} />}
      <NoticeSheet
        open={ask !== null}
        onClose={() => setAsking(null)}
        closeLabel={ask?.keep ?? w.onCloseKeep}
        testID="online-close-sheet"
        parts={[{ title: ask?.title ?? w.onCloseTitle, sentences: [ask?.body ?? w.onCloseBody] }]}
        answers={[
          { label: ask?.keep ?? w.onCloseKeep, testID: "online-close-keep", onPress: () => setAsking(null) },
          { label: ask?.confirm ?? w.onCloseConfirm, testID: "online-close-confirm", onPress: answer },
        ]}
      />
    </View>
  );
}
