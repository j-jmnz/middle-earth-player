// What the player's choices of music come to (docs/design-system-table.md, Sound): the piece of their own a scenario plays, and the lines the settings say about it and
// about the playlist. The table's music, the settings rows and the lists all read these, so they never say another piece than the one that plays.
import type { TableSettings } from "../table-settings.ts";
import type { Words } from "../words/index.ts";
import type { MusicLoop } from "./music-map.ts";
import { pieceName, playlistMinutes } from "./music-pieces.ts";
import { BUNDLED_PIECES, isBundledPiece, playlistPlays } from "./playlist.ts";
import { standardMusic, type MusicSlot } from "./scenario-music.ts";

type MusicSettings = Pick<TableSettings, "scenarioMusic" | "musicSource" | "playlist">;

/** The player's own piece for a scenario's slot, or null for none, and for one this bundle does not carry. */
export function ownPiece(settings: Pick<TableSettings, "scenarioMusic">, scenarioId: string, slot: MusicSlot): MusicLoop | null {
  const loop = settings.scenarioMusic[scenarioId]?.[slot];
  return loop && isBundledPiece(loop) ? loop : null;
}

/** What a scenario plays in each slot: "Calm: Rivendell · Fight: my playlist". */
export function scenarioMusicLine(settings: MusicSettings, scenarioId: string, w: Words): string {
  const piece = (slot: MusicSlot) => {
    const own = ownPiece(settings, scenarioId, slot);
    if (own) return pieceName(own);
    return playlistPlays(settings) ? w.musicMyPlaylist : pieceName(standardMusic(scenarioId, slot));
  };
  return `${w.musicCalmLine({ piece: piece("calm") })} · ${w.musicFightLine({ piece: piece("fight") })}`;
}

/** What a playlist holds: "12 of 32 pieces · 31 min", or that it is empty. */
export function playlistLine(playlist: readonly MusicLoop[], w: Words): string {
  const pieces = playlist.filter(isBundledPiece);
  return pieces.length === 0 ? w.playlistEmpty : w.playlistLine({ count: pieces.length, all: BUNDLED_PIECES.length, minutes: playlistMinutes(pieces) });
}
