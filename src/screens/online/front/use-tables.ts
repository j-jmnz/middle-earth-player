// The player's online tables for the card and the list (docs/design-system.md, Online play, The front door): the account server's `GET /rooms` joined with the games this device holds (`table-list.ts`). The device's rows are read again
// whenever a stored game is written (`subscribeOnlineGames`), so a turn that changes while the app is open shows at once; the server is asked when the screen gains the focus and the player is signed in. A failed ask keeps the rows as they were.
import { useFocusEffect } from "expo-router";
import { useCallback, useState, useSyncExternalStore } from "react";

import { listRooms } from "../../account/api";
import type { TableRow } from "../../account/answers";
import type { AccountIo } from "../../account/io";
import { useDatabases } from "../../data/databases";
import { listOnlineGames, onlineGamesVersion, onlineWaitingCount, subscribeOnlineGames, type OnlineGameRow } from "../../data/online-games";
import { useWords } from "../../../ui/words";
import { tableRows, type TableListRow } from "../table-list";
import { useOnlineAccount } from "../use-account";

// The stored games as of `version`: the argument makes the call new after each write, so the compiler's cache never holds an older list.
const gamesAt = (user: Parameters<typeof listOnlineGames>[0], _version: number): OnlineGameRow[] => listOnlineGames(user);

type Asked = { rooms: TableRow[]; how: "waiting" | "answered" | "failed" };

/** What the last ask of the server came to: waiting, answered or failed (the list then shows the tables the device holds). */
export type TablesView = { rows: TableListRow[]; signedIn: boolean; failed: boolean; io: AccountIo };

export function useTables(): TablesView {
  const { user } = useDatabases();
  const { io, state } = useOnlineAccount();
  const w = useWords();
  const signedIn = state.kind === "signed-in";
  const version = useSyncExternalStore(subscribeOnlineGames, onlineGamesVersion);
  const [asked, setAsked] = useState<Asked>({ rooms: [], how: "waiting" });
  useFocusEffect(
    useCallback(() => {
      if (!signedIn) return undefined;
      let current = true;
      void listRooms(io).then((answer) => {
        if (!current) return;
        setAsked((held) => (answer.ok ? { rooms: answer.value, how: "answered" } : { rooms: held.rooms, how: "failed" }));
      });
      return () => {
        current = false;
      };
    }, [io, signedIn]),
  );
  return { rows: tableRows(asked.rooms, gamesAt(user, version), w), signedIn, failed: signedIn && asked.how === "failed", io };
}

/** The number of tables that wait for the player, from the stored rows alone (no request): the Scenarios tab's count. */
export function useWaitingCount(): number {
  const { user } = useDatabases();
  // The count is kept by the stored games' writes (data/online-games.ts), so the snapshot is a number and the tab re-renders only when it changes.
  return useSyncExternalStore(subscribeOnlineGames, () => onlineWaitingCount(user));
}
