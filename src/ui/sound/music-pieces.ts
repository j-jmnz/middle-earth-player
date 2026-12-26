// The pieces of music as a player reads them (docs/design-system.md, Settings): each loop's track title, its film and its length, in the
// order the lists show them and My playlist plays them in. A title is the album's own and stays English in every menu language. The lengths
// are the loops' as they are cut (scripts/build/music-picks.ts; pack-music.test.ts compares them).
import type { MusicLoop } from "./music-map.ts";

export const FILMS = ["fellowship", "towers", "king"] as const;
export type Film = (typeof FILMS)[number];

export type MusicPiece = { loop: MusicLoop; name: string; film: Film; seconds: number };

// By film, each in about the order the film plays them.
const BY_FILM: Readonly<Record<Film, readonly (readonly [loop: MusicLoop, name: string, seconds: number])[]>> = {
  fellowship: [
    ["menu", "The Prophecy", 97],
    ["shire", "The Shire", 136],
    ["shadow", "The Shadow of the Past", 132],
    ["isengard", "The Treason of Isengard", 212],
    ["nazgul", "The Black Rider", 154],
    ["bree", "At the Sign of the Prancing Pony", 118],
    ["weathertop", "Weathertop", 123],
    ["chase", "Flight to the Ford", 134],
    ["rivendell", "Rivendell", 203],
    ["moria", "Moria", 135],
    ["khazad", "Balin's Tomb", 165],
    ["river", "The Great River", 158],
    ["amonhen", "Amon Hen", 172],
  ],
  towers: [
    ["crossroads", "The Taming of Sméagol", 152],
    ["uruk", "The Uruk-hai", 150],
    ["marshes", "The Dead Marshes", 230],
    ["fangorn", "Treebeard", 155],
    ["rohan", "Edoras", 141],
    ["helmsdeep", "Helm's Deep", 141],
    ["ents", "The Last March of the Ents", 116],
  ],
  king: [
    ["gondor", "The White Tree", 139],
    ["morgul", "Minas Morgul", 111],
    ["cirith", "Cirith Ungol", 88],
    ["greycompany", "The Passing of the Grey Company", 243],
    ["deadpaths", "The Paths of the Dead", 169],
    ["siege", "The Siege of Gondor", 216],
    ["shelob", "Shelob's Lair", 118],
    ["pelennor", "The Fields of the Pelennor", 199],
    ["doom", "Hope Fails", 120],
    ["blackgate", "The Black Gate Opens", 138],
    ["crackofdoom", "The Crack of Doom", 205],
    ["havens", "The Grey Havens", 151],
  ],
};

/** Every piece, film by film. */
export const MUSIC_PIECES: readonly MusicPiece[] = FILMS.flatMap((film) => BY_FILM[film].map(([loop, name, seconds]) => ({ loop, name, film, seconds })));

const BY_LOOP: Readonly<Partial<Record<MusicLoop, MusicPiece>>> = Object.fromEntries(MUSIC_PIECES.map((piece) => [piece.loop, piece]));

/** A piece's title; the loop's own id for one the lists do not hold. */
export function pieceName(loop: MusicLoop): string {
  return BY_LOOP[loop]?.name ?? loop;
}

/** Pieces in the order the lists show them, each once. */
export function inListOrder(loops: readonly MusicLoop[]): MusicLoop[] {
  return MUSIC_PIECES.filter((piece) => loops.includes(piece.loop)).map((piece) => piece.loop);
}

/** A playlist with a piece put in, or taken out when it was there. */
export function togglePiece(playlist: readonly MusicLoop[], loop: MusicLoop): MusicLoop[] {
  return inListOrder(playlist.includes(loop) ? playlist.filter((each) => each !== loop) : [...playlist, loop]);
}

/** How long the pieces last, in whole minutes; at least 1 for a playlist that has a piece. */
export function playlistMinutes(loops: readonly MusicLoop[]): number {
  if (loops.length === 0) return 0;
  return Math.max(1, Math.round(loops.reduce((sum, loop) => sum + (BY_LOOP[loop]?.seconds ?? 0), 0) / 60));
}

/** A length as a player reads it: 3:03. */
export function lengthWords(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}
