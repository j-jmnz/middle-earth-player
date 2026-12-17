// The sat-down notice's place in the app (docs/design-system.md, Online play, The sat-down notice; docs/architecture.md, Online session, The sat-down notice): mounted once above every screen. It runs the watcher while the switch
// is not off and the player is signed in, and raises the notice; the notice is drawn by the frame above the stack (frame.tsx) and by the table (band.tsx). It renders nothing while online play is not live.
import { useEffect } from "react";
import { AppState } from "react-native";
import { useStore } from "zustand";

import { listRooms } from "../../account/api";
import type { AccountIo } from "../../account/io";
import { onlinePlayLive } from "../../account/host";
import { scenarioName } from "../../data/campaign-data";
import { useDatabases } from "../../data/databases";
import { listOnlineGames, type OnlineGameRow } from "../../data/online-games";
import { tableSettings } from "../../../ui/table-settings";
import { useOnlineAccount } from "../use-account";
import { satBody, satTitle } from "../invite/words";
import { lookingAt, onLookingChange } from "./looking";
import { clearSeatNotice, raiseSeatNotice } from "./notice";
import { startSatWatch, type SatWatchDeps } from "./watch";
import { wordsNow } from "../../../ui/words";

type UserDb = Parameters<typeof listOnlineGames>[0];

const waitingIn = (games: readonly OnlineGameRow[]): string[] => games.filter((game) => game.seat === 0 && game.state === "lobby" && game.other === null).map((game) => game.roomCode);

// The watcher's surroundings. Module level: the settings are read when a seat is taken, never in a render, and the app's own state tells whether the player can see the waiting room.
function depsOf(user: UserDb, io: AccountIo): SatWatchDeps {
  return {
    waiting: () => waitingIn(listOnlineGames(user)),
    list: () => listRooms(io).then((answer) => (answer.ok ? answer.value : null)),
    active: () => AppState.currentState === "active",
    looking: () => (AppState.currentState === "active" ? lookingAt() : null),
    choice: () => tableSettings.getState().settings.satDownNotice,
    raise: (sat) => {
      const name = sat.name ?? wordsNow().onInSatPlayer;
      raiseSeatNotice({ code: sat.code, title: satTitle(name, wordsNow()), body: satBody(name, scenarioName(sat.scenarioId), wordsNow()), notify: tableSettings.getState().settings.decisionNotify });
    },
    onForeground: (listener) => {
      const subscription = AppState.addEventListener("change", (state) => {
        if (state === "active") listener();
      });
      return () => subscription.remove();
    },
    onLooking: onLookingChange,
    later: (run, ms) => {
      const timer = setTimeout(run, ms);
      return () => clearTimeout(timer);
    },
  };
}

function Watcher() {
  const { user } = useDatabases();
  const { io, state } = useOnlineAccount();
  const on = useStore(tableSettings, (store) => store.settings.satDownNotice !== false);
  const signedIn = state.kind === "signed-in";
  useEffect(() => {
    if (!on || !signedIn) return undefined;
    const stop = startSatWatch(depsOf(user, io));
    return () => {
      stop();
      clearSeatNotice();
    };
  }, [on, signedIn, user, io]);
  return null;
}

export function SatDownHost() {
  if (!onlinePlayLive()) return null;
  return <Watcher />;
}
