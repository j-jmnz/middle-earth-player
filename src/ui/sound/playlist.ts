// My playlist (docs/design-system-table.md, Sound; user request, 2026-12-26): the pieces the player picked play one after another, in the
// order of the lists or shuffled, in the menus and at the tables. This file says which piece is on and which comes next; music.ts plays them.
import type { TableSettings } from "../table-settings.ts";
import { bundledMusic } from "./bundled";
import type { MusicLoop } from "./music-map.ts";
import { MUSIC_PIECES, type MusicPiece } from "./music-pieces.ts";
import { shuffleLoop } from "./menu-shuffle.ts";

type ListSettings = Pick<TableSettings, "musicSource" | "playlist" | "playlistOrder">;

/** Whether this bundle carries a piece: a build packed from part of the score lacks some. */
export function isBundledPiece(loop: MusicLoop): boolean {
  return bundledMusic[loop] != null;
}

/** The pieces this bundle carries, for the lists. */
export const BUNDLED_PIECES: readonly MusicPiece[] = MUSIC_PIECES.filter((piece) => isBundledPiece(piece.loop));

/**
 * The piece after `current` in `list`: the next one in the lists' order, also when `current` is no longer in `list`, and the first after
 * the last; shuffled, one drawn from those not in `heard`, and from all but `current` once every piece was heard.
 */
export function pieceAfter(list: readonly MusicLoop[], current: MusicLoop | null, order: TableSettings["playlistOrder"], heard: readonly MusicLoop[], random: () => number = Math.random): MusicLoop | null {
  if (order === "shuffle") {
    const fresh = list.filter((loop) => !heard.includes(loop) && loop !== current);
    return shuffleLoop(fresh.length > 0 ? fresh : list, current, random);
  }
  const place = (loop: MusicLoop) => MUSIC_PIECES.findIndex((piece) => piece.loop === loop);
  const from = current == null ? -1 : place(current);
  return list.find((loop) => place(loop) > from) ?? list[0] ?? null;
}

let current: MusicLoop | null = null;
let next: MusicLoop | null = null;
// The pieces heard since every piece was last heard once, for the shuffle.
let heard: MusicLoop[] = [];

// The pieces to play: none while Music source is Scenario music, or while the playlist is empty.
function listOf(settings: ListSettings): MusicLoop[] {
  return settings.musicSource === "playlist" ? settings.playlist.filter(isBundledPiece) : [];
}

/** Whether the playlist plays: Music source is My playlist, and it holds a piece this bundle carries. */
export function playlistPlays(settings: Pick<TableSettings, "musicSource" | "playlist">): boolean {
  return settings.musicSource === "playlist" && settings.playlist.some(isBundledPiece);
}

/** The playlist's piece that is on, or null when the playlist does not play. The piece stays when a table or the menus take over from it. */
export function playlistPiece(settings: ListSettings): MusicLoop | null {
  const list = listOf(settings);
  if (list.length === 0) return null;
  if (current == null || !list.includes(current)) {
    current = pieceAfter(list, current, settings.playlistOrder, heard);
    next = null;
  }
  return current;
}

/** The piece that follows the one that is on. It is drawn once, so the piece loaded early is the piece that starts. */
export function nextPiece(settings: ListSettings): MusicLoop | null {
  const list = listOf(settings);
  if (next == null || !list.includes(next)) next = pieceAfter(list, playlistPiece(settings), settings.playlistOrder, heard);
  return next;
}

/** Moves the playlist on to its next piece. */
export function advancePlaylist(settings: ListSettings): void {
  const on = nextPiece(settings);
  if (current != null) heard = [...heard.filter((loop) => loop !== current), current];
  // Every piece was heard: the next round starts with the one that starts now.
  if (listOf(settings).every((loop) => heard.includes(loop))) heard = [];
  current = on;
  next = null;
}

/** Forgets the piece drawn to come next: the playlist or its order changed. */
export function redrawNextPiece(): void {
  next = null;
}

/** Forgets where the playlist was. */
export function resetPlaylist(): void {
  current = null;
  next = null;
  heard = [];
}
