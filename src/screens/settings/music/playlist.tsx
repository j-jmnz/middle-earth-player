// My playlist (docs/design-system.md, The music pages; user request, 2026-12-26): the pieces that play one after another while Music source is My playlist.
import { View } from "react-native";

import { PieceList } from "../../../play/chrome/music/piece-list";
import { announce } from "../../../ui/announce";
import type { MusicLoop } from "../../../ui/sound/music-map";
import { inListOrder, togglePiece } from "../../../ui/sound/music-pieces";
import { playlistLine } from "../../../ui/sound/own-music";
import { BUNDLED_PIECES, isBundledPiece } from "../../../ui/sound/playlist";
import type { TableSettings } from "../../../ui/table-settings";
import { useUiScale } from "../../../ui/ui-scale";
import { useWords } from "../../../ui/words";
import { Label, TextButton } from "../../kit/chrome";

/** The playlist's pieces and minutes, All and Clear, then every piece by film. Each tap is saved, and heard at once while the playlist plays. */
export function PlaylistPage({ settings, onChange }: { settings: TableSettings; onChange: (change: Partial<TableSettings>) => void }) {
  const s = useUiScale();
  const w = useWords();
  const held = settings.playlist.filter(isBundledPiece).length;
  // All and Clear change many rows at once, so a screen reader hears what the playlist holds after them.
  const setAll = (playlist: MusicLoop[]) => {
    onChange({ playlist });
    announce(playlistLine(playlist, w));
  };
  return (
    <View testID="app-settings-page-playlist" style={{ gap: 4 * s }}>
      <View className="flex-row flex-wrap items-center justify-between" style={{ columnGap: 12 * s }}>
        <Label testID="app-settings-playlist-line" className="shrink">
          {playlistLine(settings.playlist, w)}
        </Label>
        <View className="-mx-3 flex-row">
          <TextButton tone="accent" testID="app-settings-playlist-all" label={w.playlistAll} accessibilityLabel={w.a11yPlaylistAll} disabled={held === BUNDLED_PIECES.length} onPress={() => setAll(inListOrder([...settings.playlist, ...BUNDLED_PIECES.map((piece) => piece.loop)]))} />
          <TextButton tone="accent" testID="app-settings-playlist-clear" label={w.playlistClear} accessibilityLabel={w.a11yPlaylistClear} disabled={held === 0} onPress={() => setAll([])} />
        </View>
      </View>
      <View role="group" accessibilityLabel={w.musicSourcePlaylist}>
        <PieceList picked={settings.playlist} role="checkbox" onPick={(loop) => onChange({ playlist: togglePiece(settings.playlist, loop) })} testPrefix="app-settings-playlist" />
      </View>
    </View>
  );
}
