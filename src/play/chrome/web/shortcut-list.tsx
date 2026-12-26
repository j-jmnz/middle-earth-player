// The list of the table's keyboard shortcuts on the web and the desktop (src/ui/web/table-shortcuts.ts, SHORTCUTS): drawn in the sheet the ? key opens over the table
// (shortcut-sheet.tsx) on paper, and on the Settings page Playing (src/screens/settings/page.canvaskit.tsx) on the night surface. With Keyboard shortcuts off, the single
// character keys are drawn faint and a line says so, and over the table where to turn them on (docs/design-system-table.md, Pointer and keys).
import { View } from "react-native";
import { useStore } from "zustand";

import { keyPrefs } from "../../../ui/web/key-prefs.ts";
import { shortcutRows } from "../../../ui/web/table-shortcuts.ts";
import { useUiScale } from "../../../ui/ui-scale.ts";
import { Text } from "../../../ui/text.tsx";
import { useWords } from "../../../ui/words/index.ts";
import { KeyRow, type KeyListSurface } from "./key-row.tsx";

export function ShortcutList({ surface = "night", where = "settings", testID }: { surface?: KeyListSurface; where?: "table" | "settings"; testID: string }) {
  const w = useWords();
  const s = useUiScale();
  const on = useStore(keyPrefs, (state) => state.prefs.shortcuts);
  const paper = surface === "paper";
  const quiet = paper ? "text-inkLabel" : "text-muted";
  return (
    <View testID={testID} style={{ gap: 8 * s }}>
      {shortcutRows(on, w).map((row) => (
        <KeyRow key={row.keys} keys={row.keys} does={row.does} paper={paper} dim={!on && row.switchable} testID={`${testID}-row`} />
      ))}
      <Text testID={`${testID}-note`} className={`text-label ${quiet}`}>
        {on ? w.shortcutsNote : where === "table" ? `${w.shortcutsOffNote} ${w.shortcutsOnWhere}` : w.shortcutsOffNote}
      </Text>
    </View>
  );
}
