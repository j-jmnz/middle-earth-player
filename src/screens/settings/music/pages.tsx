// The lists the Sound page opens (docs/design-system.md, Settings; user request, 2026-12-26): My playlist, where the player picks the pieces that
// play one after another, and Your scenario choices, the scenarios with a piece of their own, each with a Reset. A scenario's pieces are
// chosen at its table (src/play/chrome/music/scenario-picker.tsx).
import { View } from "react-native";

import { BodyText, Label, TextButton } from "../../kit/chrome";
import { scenarioName } from "../../data/campaign-data";
import { PieceList } from "../../../play/chrome/music/piece-list";
import type { MusicPage } from "../../../play/chrome/setting-row";
import { announce } from "../../../ui/announce";
import { ITEM_RADIUS } from "../../../ui/radius";
import type { MusicLoop } from "../../../ui/sound/music-map";
import { inListOrder, pieceName, playlistMinutes, togglePiece } from "../../../ui/sound/music-pieces";
import { BUNDLED_PIECES, isBundledPiece } from "../../../ui/sound/playlist";
import { resetMusic } from "../../../ui/sound/scenario-music";
import { sunkSurface } from "../../../ui/surfaces";
import type { TableSettings } from "../../../ui/table-settings";
import { useUiScale } from "../../../ui/ui-scale";
import { useTableTokens } from "../../../ui/use-table-tokens";
import { useWords, type Words } from "../../../ui/words";

type Props = { settings: TableSettings; onChange: (change: Partial<TableSettings>) => void };

export function musicPageTitle(page: MusicPage, w: Words): string {
  return page === "playlist" ? w.musicSourcePlaylist : w.setTitleScenarioMusic;
}

export function MusicListPage({ page, ...props }: Props & { page: MusicPage }) {
  return page === "playlist" ? <PlaylistPage {...props} /> : <ScenarioChoicesPage {...props} />;
}

/** The playlist's pieces and minutes, All and Clear, then every piece by film. Each tap is saved, and heard at once while the playlist plays. */
function PlaylistPage({ settings, onChange }: Props) {
  const s = useUiScale();
  const w = useWords();
  const pieces = settings.playlist.filter(isBundledPiece);
  const lineOf = (loops: readonly MusicLoop[]) => (loops.length === 0 ? w.playlistEmpty : w.playlistLine({ count: loops.length, all: BUNDLED_PIECES.length, minutes: playlistMinutes(loops) }));
  // All and Clear change many rows at once, so a screen reader hears what the playlist holds after them.
  const setAll = (playlist: MusicLoop[]) => {
    onChange({ playlist });
    announce(lineOf(playlist.filter(isBundledPiece)));
  };
  return (
    <View testID="app-settings-page-playlist" style={{ gap: 4 * s }}>
      <View className="flex-row flex-wrap items-center justify-between" style={{ columnGap: 12 * s }}>
        <Label testID="app-settings-playlist-line" className="shrink">
          {lineOf(pieces)}
        </Label>
        <View className="-mx-3 flex-row">
          <TextButton tone="accent" testID="app-settings-playlist-all" label={w.playlistAll} accessibilityLabel={w.a11yPlaylistAll} disabled={pieces.length === BUNDLED_PIECES.length} onPress={() => setAll(inListOrder([...settings.playlist, ...BUNDLED_PIECES.map((piece) => piece.loop)]))} />
          <TextButton tone="accent" testID="app-settings-playlist-clear" label={w.playlistClear} accessibilityLabel={w.a11yPlaylistClear} disabled={pieces.length === 0} onPress={() => setAll([])} />
        </View>
      </View>
      <View role="group" accessibilityLabel={w.musicSourcePlaylist}>
        <PieceList picked={settings.playlist} role="checkbox" onPick={(loop) => onChange({ playlist: togglePiece(settings.playlist, loop) })} testPrefix="app-settings-playlist" />
      </View>
    </View>
  );
}

function ScenarioChoicesPage({ settings, onChange }: Props) {
  const s = useUiScale();
  const t = useTableTokens();
  const w = useWords();
  const chosen = Object.entries(settings.scenarioMusic).map(([id, own]) => ({ id, own, name: scenarioName(id) })).sort((a, b) => a.name.localeCompare(b.name));
  return (
    <View testID="app-settings-page-scenario-music" style={{ gap: 8 * s }}>
      <Label className="pb-1">{w.scenarioMusicNote}</Label>
      {chosen.length === 0 ? (
        <BodyText testID="app-settings-scenario-music-none" className="font-semibold">
          {w.scenarioMusicNone}
        </BodyText>
      ) : null}
      {chosen.map(({ id, own, name }) => (
        <View key={id} testID={`app-settings-scenario-music-${id}`} className="flex-row items-center" style={{ gap: 12 * s, paddingLeft: 14 * s, paddingRight: 2 * s, paddingVertical: 8 * s, borderRadius: ITEM_RADIUS * s, ...sunkSurface(t) }}>
          <View className="min-w-0 flex-1">
            <BodyText className="font-semibold">{name}</BodyText>
            <Label>{w.musicCalmLine({ piece: own.calm ? pieceName(own.calm) : w.musicNoChoice })}</Label>
            <Label>{w.musicFightLine({ piece: own.fight ? pieceName(own.fight) : w.musicNoChoice })}</Label>
          </View>
          <TextButton
            tone="accent"
            testID={`app-settings-scenario-music-${id}-reset`}
            label={w.musicReset}
            accessibilityLabel={w.a11yResetScenarioMusic({ scenario: name })}
            onPress={() => {
              onChange({ scenarioMusic: resetMusic(settings.scenarioMusic, id) });
              announce(w.a11yScenarioMusicReset({ scenario: name }));
            }}
          />
        </View>
      ))}
    </View>
  );
}
