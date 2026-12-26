// Every piece of music the bundle carries, under its film's name (docs/design-system.md, Settings): the list behind My playlist and behind
// Music for this scenario. Leaving the list, or a screen opened over it, stops the piece that plays from it.
import { useEffect } from "react";
import { View } from "react-native";

import { SectionHeading } from "../../../ui/section-heading.tsx";
import type { MusicLoop } from "../../../ui/sound/music-map.ts";
import { FILMS, type Film } from "../../../ui/sound/music-pieces.ts";
import { previewMusic } from "../../../ui/sound/music-preview.ts";
import { BUNDLED_PIECES } from "../../../ui/sound/playlist.ts";
import { useWords, type Words } from "../../../ui/words/index.ts";
import { PieceRow, type PickRole } from "./piece-row.tsx";

const filmWords = (w: Words): Readonly<Record<Film, string>> => ({ fellowship: w.filmFellowship, towers: w.filmTowers, king: w.filmKing });

export function PieceList({ picked, role, onPick, testPrefix }: { picked: readonly MusicLoop[]; role: PickRole; onPick: (loop: MusicLoop) => void; testPrefix: string }) {
  const w = useWords();
  useEffect(() => () => previewMusic(null), []);
  return (
    <View accessibilityRole={role === "radio" ? "radiogroup" : undefined}>
      {FILMS.map((film) => {
        const pieces = BUNDLED_PIECES.filter((piece) => piece.film === film);
        if (pieces.length === 0) return null;
        return (
          <View key={film} testID={`${testPrefix}-film-${film}`}>
            <SectionHeading title={filmWords(w)[film]} />
            {pieces.map((piece) => (
              <PieceRow key={piece.loop} piece={piece} picked={picked.includes(piece.loop)} role={role} onPick={() => onPick(piece.loop)} testPrefix={testPrefix} />
            ))}
          </View>
        );
      })}
    </View>
  );
}
