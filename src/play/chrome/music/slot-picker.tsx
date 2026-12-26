// The two parts that choose a scenario's own music (docs/design-system.md, The music pages): the bar that says which slot a tap sets, calm or fight, and the pieces to pick from. Settings and the
// table's picker (scenario-picker.tsx) both draw them, the bar over the scroll, so the slot and the piece it has stay in view down the whole list.
import { View } from "react-native";

import { Segmented } from "../../../ui/choices/segmented.tsx";
import { pieceName } from "../../../ui/sound/music-pieces.ts";
import { ownPiece } from "../../../ui/sound/own-music.ts";
import { playlistPlays } from "../../../ui/sound/playlist.ts";
import { chooseMusic, MUSIC_SLOTS, standardMusic, type MusicSlot } from "../../../ui/sound/scenario-music.ts";
import type { TableSettings } from "../../../ui/table-settings.ts";
import { Text } from "../../../ui/text.tsx";
import { useUiScale } from "../../../ui/ui-scale.ts";
import { useWords, type Words } from "../../../ui/words/index.ts";
import { PieceList } from "./piece-list.tsx";
import { PickRow } from "./piece-row.tsx";

type Props = { settings: TableSettings; scenarioId: string; slot: MusicSlot; testPrefix: string };

const slotHeading = (slot: MusicSlot, w: Words) => (slot === "calm" ? w.musicCalmHeading : w.musicFightHeading);

export function SlotBar({ settings, scenarioId, slot, onSlot, testPrefix }: Props & { onSlot: (slot: MusicSlot) => void }) {
  const s = useUiScale();
  const w = useWords();
  const own = ownPiece(settings, scenarioId, slot);
  const heading = slotHeading(slot, w);
  return (
    <View style={{ marginTop: 8 * s }}>
      <Segmented options={MUSIC_SLOTS} value={slot} onChange={onSlot} testIDPrefix={`${testPrefix}-slot`} accessibilityLabel={w.tableMusicTitle} stretch words={{ calm: w.musicCalm, fight: w.musicFight }} />
      <Text testID={`${testPrefix}-heading`} className="text-label text-muted" style={{ marginVertical: 4 * s }}>
        {own ? `${heading} · ${pieceName(own)}` : heading}
      </Text>
    </View>
  );
}

/** No own choice, which clears the slot and says what plays then, over every piece. A tap is saved at once. */
export function SlotPieces({ settings, scenarioId, slot, onChange, testPrefix }: Props & { onChange: (change: Partial<TableSettings>) => void }) {
  const w = useWords();
  const own = ownPiece(settings, scenarioId, slot);
  const choose = (loop: Parameters<typeof chooseMusic>[3]) => onChange({ scenarioMusic: chooseMusic(settings.scenarioMusic, scenarioId, slot, loop) });
  const without = playlistPlays(settings) ? w.musicNoOwnPlaylist : w.musicNoOwnStandard({ piece: pieceName(standardMusic(scenarioId, slot)) });
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={slotHeading(slot, w)}>
      <View className="flex-row">
        <PickRow testID={`${testPrefix}-none`} title={w.musicNoOwn} detail={without} stacked picked={own == null} role="radio" onPress={() => choose(null)} />
      </View>
      <PieceList picked={own ? [own] : []} role="radio" onPick={choose} testPrefix={testPrefix} />
    </View>
  );
}
