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
import type { WindowLook } from "./window-plan.ts";

const PICKED = 18;
const DIMMED = 0.55;

export type WindowCardProps = {
  id: string;
  name: string;
  enemy: boolean;
  // Colours a character's frame, as its token's ring on the table.
  sphere: string | null;
  stats: AvatarStats | null;
  picture: PictureSource | null;
  look: WindowLook;
  // The open choice can use it: it glows and a tap picks it. `picked`: how much of it is picked, 0 for none; a share says its amount.
  hot: boolean;
  picked: number;
  onPress: (id: string) => void;
  onHold: (id: string) => void;
};

export function WindowCard({ id, name, enemy, sphere, stats, picture, look, hot, picked, onPress, onHold }: WindowCardProps) {
  const t = useTableTokens();
  const s = useUiScale();
  const w = useWords();
  const ring = useFocusRing();
  const chip = stats?.stats.find((one) => one.stat === (enemy ? "attack" : "defense")) ?? null;
  const exhausted = stats?.exhausted === true;
  const statWords = chip ? w.cpStat({ stat: enemy ? w.plStatAttack : w.plStatDefense, value: String(chip.current) }) : "";
  const label = [name, statWords, exhausted ? w.cpExhausted : ""].filter(Boolean).join(", ");
  const size = look.portrait * s;
  const frame = enemy ? t.threat : (sphereRing(sphere, t) ?? t.muted);
  return (
    <Pressable
      {...ring.props}
      testID={`other-card-${id}`}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: picked > 0 }}
      onPress={() => onPress(id)}
      onLongPress={() => onHold(id)}
      delayLongPress={350}
      {...longPressA11y(w.a11yShowCard, () => onHold(id), w)}
      {...holdContextMenu(() => onHold(id))}
      style={{ width: (enemy ? look.enemyCell : look.cell) * s, alignItems: "center" }}
    >
      {({ pressed }) => (
        <View style={{ alignItems: "center", width: "100%", borderRadius: 12 * s, backgroundColor: pressed ? withAlphaHex(t.bone, 0.12) : "transparent", ...ring.style }}>
          <View style={{ width: size, height: size + look.gap * s }}>
            <View style={{ opacity: exhausted ? DIMMED : 1, width: size, height: size, borderRadius: size / 2, borderWidth: (hot ? 3 : 2) * s, borderColor: hot ? t.turn : frame, backgroundColor: enemy ? withAlphaHex(t.threat, 0.25) : t.raised, boxShadow: hot ? `0 0 ${10 * s}px ${withAlphaHex(t.turn, 0.6)}` : undefined }}>
              <Face id={id} portrait={stats?.portrait ?? null} picture={picture} size={size - (hot ? 6 : 4) * s} />
            </View>
            {chip ? (
              <View style={{ position: "absolute", bottom: 0, alignSelf: "center", flexDirection: "row", alignItems: "center", gap: 3 * s, paddingHorizontal: 6 * s, borderRadius: 999, backgroundColor: enemy ? t.threat : t.accent }}>
                <GameIcon name={enemy ? "attack" : "defense"} size={10 * s} tint={enemy ? "onThreat" : "onAccent"} />
                <Text className="font-semibold" style={{ fontSize: textSize(s, 12), lineHeight: 15 * s, color: enemy ? t.onThreat : t.onAccent }}>
                  {String(chip.current)}
                </Text>
              </View>
            ) : null}
            {picked > 0 ? (
              <View testID={`other-picked-${id}`} style={{ position: "absolute", top: -2 * s, right: -2 * s, minWidth: PICKED * s, height: PICKED * s, borderRadius: (PICKED / 2) * s, alignItems: "center", justifyContent: "center", backgroundColor: t.turn }}>
                <Text className="font-semibold" style={{ fontSize: textSize(s, 12), lineHeight: 15 * s, color: t.onTurn }}>
                  {picked > 1 ? String(picked) : "✓"}
                </Text>
              </View>
            ) : null}
          </View>
          <Text numberOfLines={1} style={{ width: "100%", textAlign: "center", fontSize: textSize(s, look.name), lineHeight: look.nameLine * s, color: exhausted ? t.muted : t.bone }}>
            {name}
          </Text>
        </View>
      )}
    </Pressable>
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
