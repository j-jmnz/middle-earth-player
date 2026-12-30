// Closing a table for good (docs/design-system.md, Online play): the intent that ends this player's place, and the host's Close table for a dealt table on which no move was made, whose deal did not open on this device. That table
// has no game to go on from, so its screen has no other way to end it, and it counts against the host's open tables until it is closed.
import { useRouter } from "expo-router";
import { useState } from "react";

import type { OnlineStore } from "../../campaign/online";
import { useWords } from "../../ui/words";
import { useDatabases } from "../data/databases";
import { NoticeSheet, PrimaryButton } from "../kit/chrome";
import { leaveToTab } from "../nav/to-tab";
import { finishTable } from "./table";

/** Sends the intent that ends this player's place and, once the room's answer closes the socket, deletes the copy and stops the store. The screen leaves at once. */
export function endPlace(store: OnlineStore, user: Parameters<typeof finishTable>[0], code: string | null, intent: "leave" | "closeTable"): void {
  store.dispatch({ type: intent });
  if (code === null) return;
  const off = store.subscribe(() => {
    if (store.getSnapshot().status.kind !== "ended") return;
    off();
    finishTable(user, code);
  });
}

/** Close table with its question, for the action bar of a table that shows no game. */
export function CloseTable({ store, code }: { store: OnlineStore; code: string }) {
  const w = useWords();
  const router = useRouter();
  const { user } = useDatabases();
  const [asking, setAsking] = useState(false);
  const close = () => {
    setAsking(false);
    endPlace(store, user, code, "closeTable");
    leaveToTab(router, "/scenarios");
  };
  return (
    <>
      <PrimaryButton testID="online-close" label={w.onCloseButton} onPress={() => setAsking(true)} />
      <NoticeSheet
        open={asking}
        onClose={() => setAsking(false)}
        closeLabel={w.onCloseKeep}
        testID="online-close-sheet"
        parts={[{ title: w.onCloseTitle, sentences: [w.onCloseBody] }]}
        answers={[
          { label: w.onCloseKeep, testID: "online-close-keep", onPress: () => setAsking(false) },
          { label: w.onCloseConfirm, testID: "online-close-confirm", onPress: close },
        ]}
      />
    </>
  );
}
