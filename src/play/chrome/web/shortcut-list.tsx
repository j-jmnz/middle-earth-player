// The list of the table's keyboard shortcuts on the web and the desktop (src/ui/web/table-shortcuts.ts, SHORTCUTS): drawn in the sheet the ? key opens over the table
// (shortcut-sheet.tsx) on paper, and on the Settings page Playing (src/screens/settings/page.canvaskit.tsx) on the night surface. With Keyboard shortcuts off, the single
// character keys are drawn faint and a line says so, and over the table where to turn them on (docs/design-system-table.md, Pointer and keys).
import { View } from "react-native";
import { useStore } from "zustand";

import { keyPrefs } from "../../../ui/web/key-prefs.ts";
import { shortcutRows } from "../../../ui/web/table-shortcuts.ts";
import { CONTROL_RADIUS } from "../../../ui/radius.ts";
import { useUiScale } from "../../../ui/ui-scale.ts";
import { useTableTokens } from "../../../ui/use-table-tokens.ts";
import { Text } from "../../../ui/text.tsx";
import { useWords } from "../../../ui/words/index.ts";

export function ShortcutList({ surface = "night", where = "settings", testID }: { surface?: "night" | "paper"; where?: "table" | "settings"; testID: string }) {
  const t = useTableTokens();
  const w = useWords();
  const s = useUiScale();
  const on = useStore(keyPrefs, (state) => state.prefs.shortcuts);
  const paper = surface === "paper";
  const word = paper ? "text-ink" : "text-bone";
  const quiet = paper ? "text-inkLabel" : "text-muted";
  return (
    <View testID={testID} style={{ gap: 8 * s }}>
      {shortcutRows(on, w).map((row) => (
        <View key={row.keys} testID={`${testID}-row`} accessible accessibilityLabel={`${row.keys}: ${row.does}`} className="flex-row items-start" style={{ gap: 12 * s, opacity: on || !row.switchable ? 1 : 0.5 }}>
          <View style={{ width: 120 * s, alignItems: "flex-start" }}>
            <View style={{ borderRadius: CONTROL_RADIUS, borderWidth: 1 * s, borderColor: paper ? t.inkLabel : t.muted, paddingHorizontal: 8 * s, paddingVertical: 2 * s }}>
              <Text className={`text-label font-semibold ${word}`}>{row.keys}</Text>
            </View>
          </View>
          <Text className={`flex-1 text-label ${word}`}>{row.does}</Text>
        </View>
      ))}
      <Text testID={`${testID}-note`} className={`text-label ${quiet}`}>
        {on ? w.shortcutsNote : where === "table" ? `${w.shortcutsOffNote} ${w.shortcutsOnWhere}` : w.shortcutsOffNote}
      </Text>
    </View>
  );
}
