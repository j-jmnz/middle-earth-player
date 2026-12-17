// The app's foreground and background for every open online table (docs/architecture.md, Online session, The store): in the background the stores stop sending and close their sockets, and on return each connects again at
// once and resumes. One listener serves every store, and it is removed when the last one closes. On the web `AppState` follows the page's visibility. `followNetwork` does the same for the browser's offline and online events.
import { AppState } from "react-native";

import { openStores } from "../../campaign/online";

type Listen = (listener: (state: string) => void) => () => void;

const appState: Listen = (listener) => {
  const subscription = AppState.addEventListener("change", listener);
  return () => subscription.remove();
};

let stop: (() => void) | null = null;

/** Starts the one listener, or does nothing when it runs. `listen` is a seam for the tests. Returns the stop. */
export function followAppState(listen: Listen = appState): () => void {
  if (stop === null) {
    const off = listen((state) => {
      if (state === "background") for (const store of openStores()) store.background();
      else if (state === "active") for (const store of openStores()) store.foreground();
    });
    stop = () => {
      off();
      stop = null;
    };
  }
  return stop;
}

type ListenNetwork = (listener: (up: boolean) => void) => () => void;

// The browser's own word that the network went or came back (the web app and the desktop app). A socket whose network is cut can stay "open" until a send fails, so the table learns of the loss from here. A phone has no such
// listener in the app (no SDK is added for it): there the socket's own close ends the connection, as before.
const browserNetwork: ListenNetwork = (listener) => {
  if (typeof window === "undefined" || typeof window.addEventListener !== "function") return () => undefined;
  const down = () => listener(false);
  const up = () => listener(true);
  window.addEventListener("offline", down);
  window.addEventListener("online", up);
  return () => {
    window.removeEventListener("offline", down);
    window.removeEventListener("online", up);
  };
};

let stopNetwork: (() => void) | null = null;

/** Starts the one network listener for every open store, or does nothing when it runs: `offline` lets each socket go, `online` connects each store at once. `listen` is a seam for the tests. Returns the stop. */
export function followNetwork(listen: ListenNetwork = browserNetwork): () => void {
  if (stopNetwork === null) {
    const off = listen((up) => {
      for (const store of openStores()) store.network(up);
    });
    stopNetwork = () => {
      off();
      stopNetwork = null;
    };
  }
  return stopNetwork;
}
