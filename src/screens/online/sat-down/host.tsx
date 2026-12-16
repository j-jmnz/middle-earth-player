// The sat-down notice's place in the app (docs/design-system.md, Online play, The sat-down notice; docs/architecture.md, Online session, The sat-down notice): mounted once above every screen. It runs the watcher while the switch
// is on and the player is signed in, and draws the notice over whatever screen the player is on, with Go to the waiting room and Not now. It renders nothing while online play is not live or no notice shows.
import { useRouter } from "expo-router";
import { useEffect } from "react";
import { AppState, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useStore } from "zustand";

import { listRooms } from "../../account/api";
import type { AccountIo } from "../../account/io";
import { onlinePlayLive } from "../../account/host";
import { scenarioName } from "../../data/campaign-data";
import { useDatabases } from "../../data/databases";
import { listOnlineGames, type OnlineGameRow } from "../../data/online-games";
import { PrimaryButton, TextButton } from "../../kit/chrome";
import { Text } from "../../../ui/text";
import { tableSettings } from "../../../ui/table-settings";
import { useOnlineAccount } from "../use-account";
import { GO_TO_WAITING_ROOM, SAT_NOT_NOW, SAT_PLAYER, satBody, satTitle } from "../invite/words";
import { lookingAt, onLookingChange } from "./looking";
import { clearSeatNotice, dismissSeatNotice, raiseSeatNotice, useSeatNotice } from "./notice";
import { startSatWatch, type SatWatchDeps } from "./watch";

type UserDb = Parameters<typeof listOnlineGames>[0];

const waitingIn = (games: readonly OnlineGameRow[]): string[] => games.filter((game) => game.seat === 0 && game.state === "lobby" && game.other === null).map((game) => game.roomCode);

// The watcher's surroundings. Module level: the settings are read when a seat is taken, never in a render, and the app's own state tells whether the player can see the waiting room.
function depsOf(user: UserDb, io: AccountIo): SatWatchDeps {
  return {
    waiting: () => waitingIn(listOnlineGames(user)),
    list: () => listRooms(io).then((answer) => (answer.ok ? answer.value : null)),
    looking: () => (AppState.currentState === "active" ? lookingAt() : null),
    raise: (sat) => {
      const name = sat.name ?? SAT_PLAYER;
      raiseSeatNotice({ code: sat.code, title: satTitle(name), body: satBody(name, scenarioName(sat.scenarioId)), notify: tableSettings.getState().settings.decisionNotify });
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
  const on = useStore(tableSettings, (store) => store.settings.satDownNotice);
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

function Notice() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const notice = useSeatNotice();
  if (notice === null) return null;
  return (
    <View pointerEvents="box-none" style={{ position: "absolute", top: 0, left: 0, right: 0, paddingTop: insets.top + 8, paddingHorizontal: 12 }}>
      <View testID="online-sat-notice" accessibilityRole="alert" accessibilityLiveRegion="polite" className="rounded-container bg-pressed p-4">
        <Text testID="online-sat-title" className="text-body font-semibold text-bone">
          {notice.title}
        </Text>
        <Text testID="online-sat-body" className="mt-1 text-label text-muted">
          {notice.body}
        </Text>
        <View className="mt-3 flex-row items-center gap-3">
          <View className="flex-1">
            <PrimaryButton
              testID="online-sat-go"
              label={GO_TO_WAITING_ROOM}
              compact
              onPress={() => {
                dismissSeatNotice(notice.id);
                router.push({ pathname: "/online/[code]", params: { code: notice.code } });
              }}
            />
          </View>
          <TextButton testID="online-sat-dismiss" label={SAT_NOT_NOW} tone="accent" onPress={() => dismissSeatNotice(notice.id)} />
        </View>
      </View>
    </View>
  );
}

export function SatDownHost() {
  if (!onlinePlayLive()) return null;
  return (
    <>
      <Watcher />
      <Notice />
    </>
  );
}
