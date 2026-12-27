// Music for this scenario (docs/design-system-table.md, Reading panels): the view the table's settings panel opens over its rows, where the player
// picks one piece for this scenario's calm table and one for its fights. Settings, Sound opens the same choice for any scenario (src/screens/settings/music/view.tsx).
import { useState } from "react";
import { ScrollView, View } from "react-native";

import { GlassIconButton } from "../../../ui/buttons.tsx";
import type { MusicSlot } from "../../../ui/sound/scenario-music.ts";
import type { TableSettings } from "../../../ui/table-settings.ts";
import { Text } from "../../../ui/text.tsx";
import { useUiScale } from "../../../ui/ui-scale.ts";
import { useWords } from "../../../ui/words/index.ts";
import { Chevron } from "../log/chevron.tsx";
import { CLOSE_CLEAR, PanelClose } from "../reading-panels.tsx";
import { usePanelFocus } from "../use-panel-focus.ts";
import { SlotBar, SlotPieces } from "./slot-picker.tsx";

/** The scenario on the table: its id, which its choices are kept under, and its printed name. */
export type TableScenario = { id: string; name: string };

export function ScenarioMusicPicker({ settings, scenario, onChange, onBack, onClose }: { settings: TableSettings; scenario: TableScenario; onChange: (change: Partial<TableSettings>) => void; onBack: () => void; onClose: () => void }) {
  const s = useUiScale();
  const w = useWords();
  const focus = usePanelFocus();
  const [slot, setSlot] = useState<MusicSlot>("calm");
  return (
    <View testID="table-music" style={{ flexShrink: 1 }}>
      <View className="flex-row items-center" style={{ paddingRight: CLOSE_CLEAR * s, gap: 4 * s, marginLeft: -10 * s }}>
        <GlassIconButton testID="table-music-back" label={w.a11yBackTo({ name: w.menuSettings })} tone="accent" sound="ui.pick" onPress={onBack} mark={(color) => <Chevron to="left" color={color} size={10} />} />
        <View className="min-w-0 flex-1">
          <Text ref={focus} accessibilityRole="header" className="font-display text-heading text-bone">
            {w.tableMusicTitle}
          </Text>
          <Text className="text-label text-muted">{scenario.name}</Text>
        </View>
      </View>
      <PanelClose testID="table-music-close" onPress={onClose} paper={false} />
      <SlotBar settings={settings} scenarioId={scenario.id} slot={slot} onSlot={setSlot} testPrefix="table-music" />
      <ScrollView style={{ flexGrow: 0, flexShrink: 1 }} showsVerticalScrollIndicator persistentScrollbar testID="table-music-scroll">
        <SlotPieces settings={settings} scenarioId={scenario.id} slot={slot} onChange={onChange} testPrefix="table-music" />
      </ScrollView>
    </View>
  );
}
