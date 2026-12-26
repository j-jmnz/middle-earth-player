// Music for this scenario (docs/design-system-table.md, Reading panels): the view the table's settings panel opens over its rows, where the player
// picks one piece for this scenario's calm table and one for its fights. No own choice clears the slot, and says what plays then.
import { useState } from "react";
import { ScrollView, View } from "react-native";

import { GlassIconButton } from "../../../ui/buttons.tsx";
import { Segmented } from "../../../ui/choices/segmented.tsx";
import { pieceName } from "../../../ui/sound/music-pieces.ts";
import { isBundledPiece } from "../../../ui/sound/playlist.ts";
import { chooseMusic, MUSIC_SLOTS, standardMusic, type MusicSlot } from "../../../ui/sound/scenario-music.ts";
import type { TableSettings } from "../../../ui/table-settings.ts";
import { Text } from "../../../ui/text.tsx";
import { useUiScale } from "../../../ui/ui-scale.ts";
import { useWords, type Words } from "../../../ui/words/index.ts";
import { Chevron } from "../log/chevron.tsx";
import { CLOSE_CLEAR, PanelClose } from "../reading-panels.tsx";
import { usePanelFocus } from "../use-panel-focus.ts";
import { PieceList } from "./piece-list.tsx";
import { PickRow } from "./piece-row.tsx";

/** The scenario on the table: its id, which its choices are kept under, and its printed name. */
export type TableScenario = { id: string; name: string };

type MusicSettings = Pick<TableSettings, "scenarioMusic" | "musicSource" | "playlist">;

/** The player's own piece for a slot, or null for none, and for one this bundle does not carry. */
function ownPiece(settings: MusicSettings, scenarioId: string, slot: MusicSlot) {
  const loop = settings.scenarioMusic[scenarioId]?.[slot];
  return loop && isBundledPiece(loop) ? loop : null;
}

/** Whether the playlist plays: it is what plays, and holds a piece this bundle carries. */
export const playlistPlays = (settings: Pick<TableSettings, "musicSource" | "playlist">): boolean => settings.musicSource === "playlist" && settings.playlist.some(isBundledPiece);

/** What a scenario plays in each slot, as the panel's row says it: Calm: Rivendell · Fight: my playlist. */
export function scenarioMusicLine(settings: MusicSettings, scenarioId: string, w: Words): string {
  const piece = (slot: MusicSlot) => {
    const own = ownPiece(settings, scenarioId, slot);
    if (own) return pieceName(own);
    return playlistPlays(settings) ? w.musicMyPlaylist : pieceName(standardMusic(scenarioId, slot));
  };
  return `${w.musicCalmLine({ piece: piece("calm") })} · ${w.musicFightLine({ piece: piece("fight") })}`;
}

export function ScenarioMusicPicker({ settings, scenario, onChange, onBack, onClose }: { settings: TableSettings; scenario: TableScenario; onChange: (change: Partial<TableSettings>) => void; onBack: () => void; onClose: () => void }) {
  const s = useUiScale();
  const w = useWords();
  const focus = usePanelFocus();
  const [slot, setSlot] = useState<MusicSlot>("calm");
  const own = ownPiece(settings, scenario.id, slot);
  const choose = (loop: Parameters<typeof chooseMusic>[3]) => onChange({ scenarioMusic: chooseMusic(settings.scenarioMusic, scenario.id, slot, loop) });
  const heading = slot === "calm" ? w.musicCalmHeading : w.musicFightHeading;
  const without = playlistPlays(settings) ? w.musicNoOwnPlaylist : w.musicNoOwnStandard({ piece: pieceName(standardMusic(scenario.id, slot)) });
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
      {/* Over the scroll: which slot a tap sets, and the piece it has, stay in view down the whole list. */}
      <View style={{ marginTop: 8 * s }}>
        <Segmented options={MUSIC_SLOTS} value={slot} onChange={setSlot} testIDPrefix="table-music-slot" accessibilityLabel={w.tableMusicTitle} stretch words={{ calm: w.musicCalm, fight: w.musicFight }} />
      </View>
      <Text testID="table-music-heading" className="text-label text-muted" style={{ marginVertical: 4 * s }}>
        {own ? `${heading} · ${pieceName(own)}` : heading}
      </Text>
      <ScrollView style={{ flexGrow: 0, flexShrink: 1 }} showsVerticalScrollIndicator persistentScrollbar testID="table-music-scroll">
        <View accessibilityRole="radiogroup" accessibilityLabel={heading}>
          <View className="flex-row">
            <PickRow testID="table-music-none" title={w.musicNoOwn} detail={without} stacked picked={own == null} role="radio" onPress={() => choose(null)} />
          </View>
          <PieceList picked={own ? [own] : []} role="radio" onPick={choose} testPrefix="table-music" />
        </View>
      </ScrollView>
    </View>
  );
}
