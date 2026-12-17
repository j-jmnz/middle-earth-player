// The dock of a spectator's table (docs/design-system.md, Online play; docs/plans/online-multiplayer.md, 13): a spectator has no move, so the dock holds the note that says so, a button that looks at the other seat's area
// (and back) and Stop watching. Pure: the table view passes what each press does in.
import type { DockButton } from "../../../play/choice/table-choice";
import type { OnlineRequest } from "../../table/view";
import { viewArea } from "./words";
import { wordsNow } from "../../../ui/words";

export const WATCH_VIEW_ID = "online-watch-view";
export const WATCH_STOP_ID = "online-watch-stop";

/** `title`: the dock's line (whose decision it is); `over`: the game has ended; `viewName`: whose area the view button looks at next (null when the other seat has no name yet). */
export function watchRequest(args: { title: string | null; over: boolean; viewName: string | null; view: () => void; stop: () => void }): OnlineRequest {
  const { title, over, viewName, view, stop } = args;
  const viewButton: DockButton | null = viewName === null ? null : { label: viewArea(viewName, wordsNow()), action: { kind: "close" }, arm: false, testID: WATCH_VIEW_ID };
  const stopButton: DockButton = { label: wordsNow().onWtStopWatching, action: { kind: "close" }, arm: false, testID: WATCH_STOP_ID };
  return {
    title: over ? wordsNow().onWtWatchOver : (title ?? wordsNow().onWtWatchNote),
    ...(over || title === null ? {} : { note: wordsNow().onWtWatchNote }),
    primary: viewButton,
    secondary: [stopButton],
    answer: (button) => (button.testID === WATCH_VIEW_ID ? view() : stop()),
  };
}
