// What an online table adds over the table's screen (docs/brief.md, Screens; docs/design-system.md, Online play): one quiet line for the connection (or a refused move's words), in the danger tone when the table cannot go on
// (dropped, stopped, an update needed; the dock holds the Resign request), the Update line with its Reload on the web, Continue after a replay that did not match, and Send report when the table has a fault. It draws over the table and holds no game state: it reads the online store's snapshot.
import { useState } from "react";
import { Platform, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { OnlineSnapshot, OnlineStore } from "../../campaign/online";
import { TextButton } from "../kit/chrome";
import { Text } from "../../ui/text";
import { useTableTokens } from "../../ui/use-table-tokens";
import { UpdateNeededSheet } from "../update/needed-sheet";
import { useStoreValue } from "./use-store-value";
import { HANDS_OPEN_MARK, REPORT_BUTTON, REPORT_SENT, REPORT_TOO_LARGE, STATUS_CONTINUE, UPDATE_BUTTON, statusLine } from "./words";

const WEB = Platform.OS === "web";

// The snapshot's fields this overlay reads, each a primitive or a value the store keeps by reference.
const statusOf = (snapshot: OnlineSnapshot) => snapshot.status;
const seatOf = (snapshot: OnlineSnapshot) => snapshot.seat;
const presenceOf = (snapshot: OnlineSnapshot) => snapshot.presence;
const reportableOf = (snapshot: OnlineSnapshot) => snapshot.reportable;
const noticeOf = (snapshot: OnlineSnapshot) => snapshot.notice;

// The statuses where the table cannot go on until the player or the app acts. A stopped table is the dock's own panel (table-request.ts, `stoppedRequest`).
const DANGER = new Set(["disconnected", "update"]);

function Line({ children, testID, danger }: { children: string; testID: string; danger?: boolean }) {
  return (
    <View pointerEvents="none">
      <Text testID={testID} accessibilityLiveRegion="polite" className={`rounded-full bg-night/80 px-3 py-1 text-center text-label ${danger ? "text-danger" : "text-muted"}`}>
        {children}
      </Text>
    </View>
  );
}

// The decision cue (docs/design-system.md, Online play, The decision cue): one line on the accent for a few seconds, over the quiet lines.
function CueLine({ children }: { children: string }) {
  const t = useTableTokens();
  return (
    <View pointerEvents="none">
      <Text testID="online-decision-cue" accessibilityLiveRegion="polite" numberOfLines={1} className="rounded-full px-4 py-1 text-center font-display text-label" style={{ backgroundColor: t.accent, color: t.night, overflow: "hidden" }}>
        {children}
      </Text>
    </View>
  );
}

/** `cue`: the line of a decision that just came to the player, or null. `deciding`: while the other player decides, the dock's title for that window; it stands under the turn mark's bar as one quiet line. `handsOpen`: the table's Open hands option is on and the table is not peeking (the peek's banner says it then): a quiet line says the hands are open when the connection has nothing to say. `peeking`: the peek's banner holds the top of the table, so the lines sit below it. */
export function OnlineOverlay({ store, handsOpen, peeking, code, cue, deciding }: { store: OnlineStore; handsOpen: boolean; peeking: boolean; code: string; cue: string | null; deciding: string | null }) {
  const insets = useSafeAreaInsets();
  const status = useStoreValue(store, statusOf);
  const seat = useStoreValue(store, seatOf);
  const presence = useStoreValue(store, presenceOf);
  const reportable = useStoreValue(store, reportableOf);
  const notice = useStoreValue(store, noticeOf);
  const [report, setReport] = useState<"idle" | "sent" | "large">("idle");
  const [updating, setUpdating] = useState(false);
  const other = presence.find((one) => one.seat !== seat) ?? null;
  const line = status.kind === "stopped" ? null : statusLine(status, other ? { name: other.displayName, connected: other.connected } : null, WEB);
  const sendReport = () => {
    if (store.reportTooLarge()) return setReport("large");
    store.dispatch({ type: "report" });
    setReport("sent");
  };
  return (
    <View pointerEvents="box-none" testID="online-overlay" style={{ position: "absolute", top: insets.top + (peeking ? 108 : 64), left: insets.left + 12, right: insets.right + 12, alignItems: "center", gap: 6 }}>
      {cue ? <CueLine>{cue}</CueLine> : null}
      {deciding && !cue ? <Line testID="online-deciding">{deciding}</Line> : null}
      {line ? (
        <Line testID="online-status" danger={DANGER.has(status.kind)}>
          {line}
        </Line>
      ) : notice ? (
        <Line testID="online-notice">{notice}</Line>
      ) : handsOpen ? (
        <Line testID="online-hands-mark">{HANDS_OPEN_MARK}</Line>
      ) : null}
      {status.kind === "update" && status.needs !== null ? (
        <>
          <TextButton testID="online-update" label={UPDATE_BUTTON} tone="accent" onPress={() => setUpdating(true)} />
          <UpdateNeededSheet open={updating} onClose={() => setUpdating(false)} minimum={status.needs} code={code} />
        </>
      ) : null}
      {status.kind === "mismatch" ? <TextButton testID="online-continue" label={STATUS_CONTINUE} tone="accent" onPress={() => store.dispatch({ type: "continue" })} /> : null}
      {reportable && status.kind !== "stopped" ? (
        <View testID="online-report" className="flex-row items-center gap-4">
          {report === "idle" ? <TextButton testID="online-report-send" label={REPORT_BUTTON} tone="accent" onPress={sendReport} /> : <Line testID="online-report-line">{report === "sent" ? REPORT_SENT : REPORT_TOO_LARGE}</Line>}
        </View>
      ) : null}
    </View>
  );
}
