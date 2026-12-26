// One piece of music in a list (docs/design-system.md, Settings): a button that plays it and stops it, its title and length, and a round mark
// for a piece that is picked. The button and the rest of the row are two 44 pt targets: hearing a piece never picks it.
import { Pressable, View } from "react-native";

import { GlassIconButton } from "../../../ui/buttons.tsx";
import { useFocusRing } from "../../../ui/focus-ring.ts";
import { CONTROL_RADIUS, ITEM_RADIUS } from "../../../ui/radius.ts";
import { previewMusic, usePreviewing } from "../../../ui/sound/music-preview.ts";
import { lengthWords, type MusicPiece } from "../../../ui/sound/music-pieces.ts";
import { playSound } from "../../../ui/sound/sound.ts";
import { accentSurface, segmentRestSurface } from "../../../ui/surfaces.ts";
import { Text } from "../../../ui/text.tsx";
import { touch, useUiScale } from "../../../ui/ui-scale.ts";
import { useTableTokens } from "../../../ui/use-table-tokens.ts";
import { useWords } from "../../../ui/words/index.ts";

const ROW = 44;
const MARK = 24;

/** Whether one piece is picked (a radio) or any number of them (a checkbox). */
export type PickRole = "radio" | "checkbox";

/** The play triangle, or the square that stops it, drawn as views: no printed icon fits. */
function HearMark({ playing, color }: { playing: boolean; color: string }) {
  const s = useUiScale();
  if (playing) return <View style={{ width: 13 * s, height: 13 * s, borderRadius: 2 * s, backgroundColor: color }} />;
  return <View style={{ width: 0, height: 0, marginLeft: 3 * s, borderTopWidth: 7 * s, borderBottomWidth: 7 * s, borderLeftWidth: 11 * s, borderTopColor: "transparent", borderBottomColor: "transparent", borderLeftColor: color }} />;
}

/** The round mark at a row's end: filled with a check while picked, a ring otherwise. */
function PickMark({ picked }: { picked: boolean }) {
  const t = useTableTokens();
  const s = useUiScale();
  const look = picked ? accentSurface(false, t) : { borderWidth: 1.5 * s, borderColor: t.faint };
  return (
    <View importantForAccessibility="no-hide-descendants" style={{ width: MARK * s, height: MARK * s, borderRadius: CONTROL_RADIUS, alignItems: "center", justifyContent: "center", ...look }}>
      {picked ? (
        <Text className="font-semibold" style={{ color: t.onAccent, fontSize: 14 * s, lineHeight: 18 * s }}>
          ✓
        </Text>
      ) : null}
    </View>
  );
}

/** The part of a row that picks: a title over or beside its detail, and the mark. The picker's No own choice draws it alone. */
export function PickRow({ title, detail, stacked = false, picked, role, onPress, testID }: { title: string; detail: string; stacked?: boolean; picked: boolean; role: PickRole; onPress: () => void; testID: string }) {
  const t = useTableTokens();
  const s = useUiScale();
  const ring = useFocusRing();
  return (
    <Pressable
      {...ring.props}
      testID={testID}
      accessibilityRole={role}
      accessibilityLabel={`${title}, ${detail}`}
      accessibilityState={role === "radio" ? { selected: picked, checked: picked } : { checked: picked }}
      aria-checked={picked}
      onPress={() => {
        playSound("ui.select");
        onPress();
      }}
      style={{ flex: 1 }}
    >
      {({ pressed }) => (
        <View style={{ borderRadius: ITEM_RADIUS * s, ...ring.style }}>
          <View className="flex-row items-center" style={{ minHeight: touch(s, ROW), gap: 12 * s, paddingLeft: 8 * s, paddingRight: 10 * s, paddingVertical: 4 * s, borderRadius: ITEM_RADIUS * s, ...segmentRestSurface(pressed, t) }}>
            <View className={stacked ? "min-w-0 flex-1" : "min-w-0 flex-1 flex-row flex-wrap items-center justify-between"} style={stacked ? undefined : { columnGap: 12 * s }}>
              <Text className={picked ? "text-body font-semibold text-bone" : "text-body text-bone"}>{title}</Text>
              <Text className="text-label text-muted">{detail}</Text>
            </View>
            <PickMark picked={picked} />
          </View>
        </View>
      )}
    </Pressable>
  );
}

export function PieceRow({ piece, picked, role, onPick, testPrefix }: { piece: MusicPiece; picked: boolean; role: PickRole; onPick: () => void; testPrefix: string }) {
  const w = useWords();
  const playing = usePreviewing(piece.loop);
  return (
    <View className="flex-row items-center">
      <GlassIconButton
        testID={`${testPrefix}-hear-${piece.loop}`}
        label={playing ? w.a11yStopPiece({ piece: piece.name }) : w.a11yHearPiece({ piece: piece.name })}
        active={playing}
        onPress={() => previewMusic(playing ? null : piece.loop)}
        mark={(color) => <HearMark playing={playing} color={color} />}
      />
      <PickRow testID={`${testPrefix}-piece-${piece.loop}`} title={piece.name} detail={lengthWords(piece.seconds)} picked={picked} role={role} onPress={onPick} />
    </View>
  );
}
