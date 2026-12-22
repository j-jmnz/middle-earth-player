// The notice that suggests Portraits (portraits-hint.ts), over the canvas side under the top bar as the peek banner is (peek-banner.tsx): a night card with its words, Try Portraits and Not now. It opens once in a game at a quiet moment
// (`quiet`: no spotlight, no panel, no peek, a plain window with no tray open), stays until it is answered and hides while the moment is not quiet. It stands clear of the command column, so the dock's buttons and
// a choice's rows are never covered, and a tap beside it reaches the table. It sends no intent: Try Portraits changes the table's look setting, and the table remounts as it does from Settings.
import { useEffect } from "react";
import { View } from "react-native";
import { useStore } from "zustand";
import { PrimaryButton, TextButton } from "../../ui/buttons.tsx";
import { noticeSurface } from "../../ui/surfaces.ts";
import { tableSettings, type TableSettings } from "../../ui/table-settings.ts";
import { Text } from "../../ui/text.tsx";
import { useUiScale } from "../../ui/ui-scale.ts";
import { useSmallTable } from "../../ui/use-size-class.ts";
import { useTableTokens } from "../../ui/use-table-tokens.ts";
import type { TableStore } from "../store/store.ts";
import { gameKey, HINT_LATER, HINT_TEXT, HINT_TRY, laterChange, mayOffer, opensNow, tryChange } from "./portraits-hint.ts";

// The card's widest, in points at Medium: two lines of words on a phone.
const WIDEST = 380;

export function PortraitsNotice({ store, quiet, top, left, width }: { store: TableStore; quiet: boolean; top: number; left: number; width: number }) {
  const t = useTableTokens();
  const s = useUiScale();
  const crowded = useStore(store, (state) => state.crowded);
  const phase = useStore(store, (state) => state.portraitsHint);
  const key = useStore(store, (state) => gameKey(state.game));
  const record = useStore(tableSettings, (state) => state.settings.portraitsHint);
  const look = useStore(tableSettings, (state) => state.settings.tableLook);
  // On a small phone a full card says its stats in a band, and overlapped portraits hide theirs (docs/design-system-table.md, Small phones).
  const small = useSmallTable();
  const offer = !small && mayOffer(record, look, key);
  const opens = opensNow({ offer, crowded, shown: phase !== "idle", quiet });
  // The notice opens once in a game, and a look that is no longer Full cards ends it.
  useEffect(() => {
    if (opens) store.getState().setPortraitsHint("open");
    else if (!offer && phase === "open") store.getState().setPortraitsHint("done");
  }, [opens, offer, phase, store]);
  if (!offer || phase !== "open" || !quiet) return null;
  const answer = (change: Partial<TableSettings>) => {
    store.getState().setPortraitsHint("done");
    tableSettings.getState().update(change);
  };
  const wide = Math.min(width, WIDEST * s);
  return (
    <View
      testID="portraits-notice"
      accessibilityLiveRegion="polite"
      style={{ position: "absolute", top, left: left + (width - wide) / 2, width: wide, borderRadius: 14 * s, paddingHorizontal: 12 * s, paddingTop: 10 * s, paddingBottom: 4 * s, borderWidth: 1, borderColor: t.hairline, ...noticeSurface(0.94, t) }}
    >
      <Text testID="portraits-notice-text" className="text-label text-bone">
        {HINT_TEXT}
      </Text>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "flex-end", gap: 8 * s }}>
        <TextButton testID="portraits-later" label={HINT_LATER} tone="muted" small onPress={() => answer(laterChange(record, key))} />
        <PrimaryButton testID="portraits-try" label={HINT_TRY} compact onPress={() => answer(tryChange(record))} />
      </View>
    </View>
  );
}
