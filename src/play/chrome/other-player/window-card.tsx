// One card of the other player's window (window.tsx; docs/design-system-table.md, The other player's window): its portrait in a round frame, its Attack or Defense in a chip on the frame's foot, and its
// name. A tap picks it while the open choice can use it, else it shows the card large; a long press always shows it. The portrait is the Avatars look's (ui/art/portrait.ts).
import { Image } from "expo-image";
import { Pressable, View } from "react-native";

import { portraitSource, type Portrait } from "../../../ui/art/portrait.ts";
import { PLAYER_CARD_ASPECT } from "../../../ui/art/crop.ts";
import { DECORATIVE_ALT } from "../../../ui/decorative.ts";
import { useFocusRing } from "../../../ui/focus-ring.ts";
import { GameIcon } from "../../../ui/game-icon.tsx";
import { cachePolicyFor } from "../../../ui/image-cache.ts";
import { holdContextMenu, longPressA11y } from "../../../ui/long-press-action.ts";
import { Text } from "../../../ui/text.tsx";
import { withAlphaHex } from "../../../ui/tokens.ts";
import { textSize, useUiScale } from "../../../ui/ui-scale.ts";
import { useTableTokens } from "../../../ui/use-table-tokens.ts";
import { useWords } from "../../../ui/words/index.ts";
import type { AvatarStats } from "../../cards/avatar/avatar-stats.ts";
import { sphereRing } from "../../canvas/table-canvas-views.ts";
import type { PictureSource } from "../../canvas/table-canvas-types.ts";
import type { OptionMark } from "../../choice/sheet-types.ts";
import { TEXT_GROWS, type WindowLook } from "./window-plan.ts";

const PICKED = 18;
const DIMMED = 0.55;

export type WindowCardProps = {
  id: string;
  name: string;
  enemy: boolean;
  // Colours a character's frame, as its token's ring on the table.
  sphere: string | null;
  stats: AvatarStats | null;
  // The number on the chip: the Attack or the Defense now, a facedown enemy's too.
  stat: number | null;
  // The number the open pick marks the card with (the damage a defender would take), and the words of its row, which say it to a screen reader.
  mark: OptionMark | null;
  says: string | null;
  picture: PictureSource | null;
  look: WindowLook;
  // The width of its cell, in screen points.
  width: number;
  // The open choice can use it: it glows, a tap picks it, and a screen reader hears a box to check. `picked`: how much of it is picked, 0 for none; a share says its amount.
  hot: boolean;
  picked: number;
  onPress: (id: string) => void;
  onHold: (id: string) => void;
};

export function WindowCard({ id, name, enemy, sphere, stats, stat, mark, says, picture, look, width, hot, picked, onPress, onHold }: WindowCardProps) {
  const t = useTableTokens();
  const s = useUiScale();
  const w = useWords();
  const ring = useFocusRing();
  const exhausted = stats?.exhausted === true;
  const statWords = stat != null ? w.cpStat({ stat: enemy ? w.plStatAttack : w.plStatDefense, value: String(stat) }) : "";
  const label = [mark && says ? says : name, statWords, exhausted ? w.cpExhausted : ""].filter(Boolean).join(", ");
  const size = look.portrait * s;
  const frame = enemy ? t.threat : (sphereRing(sphere, t) ?? t.muted);
  return (
    <Pressable
      {...ring.props}
      testID={`other-card-${id}`}
      accessibilityRole={hot ? "checkbox" : "button"}
      accessibilityLabel={label}
      {...(hot ? { accessibilityState: { checked: picked > 0 }, "aria-checked": picked > 0 } : {})}
      onPress={() => onPress(id)}
      onLongPress={() => onHold(id)}
      delayLongPress={350}
      {...longPressA11y(w.a11yShowCard, () => onHold(id), w)}
      {...holdContextMenu(() => onHold(id))}
      style={{ width, alignItems: "center", paddingHorizontal: 2 * s }}
    >
      {({ pressed }) => (
        <View style={{ alignItems: "center", width: "100%", borderRadius: 12 * s, backgroundColor: pressed ? withAlphaHex(t.bone, 0.12) : "transparent", ...ring.style }}>
          <View style={{ width: size, height: size + look.gap * s }}>
            <View style={{ width: size, height: size, borderRadius: size / 2, borderWidth: (hot ? 3 : 2) * s, borderColor: hot ? t.turn : exhausted ? withAlphaHex(frame, DIMMED) : frame, backgroundColor: enemy ? withAlphaHex(t.threat, 0.25) : t.raised, boxShadow: hot ? `0 0 ${10 * s}px ${withAlphaHex(t.turn, 0.6)}` : undefined }}>
              <View style={{ opacity: exhausted ? DIMMED : 1 }}>
                <Face id={id} portrait={stats?.portrait ?? null} picture={picture} size={size - (hot ? 6 : 4) * s} />
              </View>
            </View>
            {stat != null ? (
              <View style={{ position: "absolute", bottom: 0, alignSelf: "center", flexDirection: "row", alignItems: "center", gap: 3 * s, paddingHorizontal: 6 * s, borderRadius: 999, backgroundColor: enemy ? t.threat : t.accent }}>
                <GameIcon name={enemy ? "attack" : "defense"} size={10 * s} tint={enemy ? "onThreat" : "onAccent"} />
                <Text className="font-semibold" maxFontSizeMultiplier={1} style={{ fontSize: textSize(s, 12), lineHeight: 15 * s, color: enemy ? t.onThreat : t.onAccent }}>
                  {String(stat)}
                </Text>
              </View>
            ) : null}
            {exhausted && !mark ? <TurnedMark id={id} /> : null}
            {mark ? <MarkPill mark={mark} testID={`other-mark-${id}`} /> : null}
            {picked > 0 ? (
              <View testID={`other-picked-${id}`} style={{ position: "absolute", top: -2 * s, right: -2 * s, minWidth: PICKED * s, height: PICKED * s, borderRadius: (PICKED / 2) * s, alignItems: "center", justifyContent: "center", backgroundColor: t.turn }}>
                <Text className="font-semibold" maxFontSizeMultiplier={1} style={{ fontSize: textSize(s, 12), lineHeight: 15 * s, color: t.onTurn }}>
                  {picked > 1 ? String(picked) : "✓"}
                </Text>
              </View>
            ) : null}
          </View>
          <Text numberOfLines={1} maxFontSizeMultiplier={TEXT_GROWS} style={{ width: "100%", textAlign: "center", fontSize: textSize(s, look.name), lineHeight: look.nameLine * s, color: exhausted ? t.muted : t.bone }}>
            {name}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

// An exhausted card's mark, a card turned on its side: the dimming and the grey name alone say nothing when every character is exhausted.
function TurnedMark({ id }: { id: string }) {
  const t = useTableTokens();
  const s = useUiScale();
  return (
    <View testID={`other-exhausted-${id}`} style={{ position: "absolute", top: -2 * s, left: -2 * s, width: PICKED * s, height: PICKED * s, borderRadius: (PICKED / 2) * s, borderWidth: s, borderColor: t.hairline, backgroundColor: t.night, alignItems: "center", justifyContent: "center" }}>
      <View style={{ width: 10 * s, height: 7 * s, borderRadius: 1.5 * s, borderWidth: 1.5 * s, borderColor: t.bone }} />
    </View>
  );
}

// The number the open pick marks the card with, as the table's own cards wear it (canvas/mark-pieces.native.tsx, OptionMarkView): at the frame's upper left, clear of the pick's check and the stat.
function MarkPill({ mark, testID }: { mark: OptionMark; testID: string }) {
  const t = useTableTokens();
  const s = useUiScale();
  return (
    <View testID={testID} style={{ position: "absolute", top: -2 * s, left: -2 * s, height: PICKED * s, borderRadius: (PICKED / 2) * s, borderWidth: s, borderColor: mark.danger ? t.danger : t.hairline, backgroundColor: mark.danger ? t.threat : t.night, flexDirection: "row", alignItems: "center", gap: 2 * s, paddingHorizontal: 5 * s }}>
      <GameIcon name={mark.icon} size={10 * s} tint={mark.danger ? "onThreat" : "bone"} />
      <Text className="font-semibold" maxFontSizeMultiplier={1} style={{ fontSize: textSize(s, 12), lineHeight: 15 * s, color: mark.danger ? t.onThreatPill : t.bone }}>
        {String(mark.value)}
      </Text>
    </View>
  );
}

// The part of the card's picture the portrait shows, cut by a round opening; the plain ground stands while the picture is not on the device or the card has no portrait (it lies facedown).
function Face({ id, portrait, picture, size }: { id: string; portrait: Portrait | null; picture: PictureSource | null; size: number }) {
  if (!portrait || !picture) return null;
  // A picture one unit high: the crop comes back in the same units, and `zoom` draws it as large as the opening.
  const cut = portraitSource({ width: PLAYER_CARD_ASPECT, height: 1 }, portrait.region, portrait.focus, 1);
  const zoom = size / cut.width;
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, overflow: "hidden" }}>
      <Image source={picture} recyclingKey={id} cachePolicy={cachePolicyFor(picture)} contentFit="fill" accessible={false} accessibilityLabel={DECORATIVE_ALT} style={{ position: "absolute", left: -cut.x * zoom, top: -cut.y * zoom, width: PLAYER_CARD_ASPECT * zoom, height: zoom }} />
    </View>
  );
}
