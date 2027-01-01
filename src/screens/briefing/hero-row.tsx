// A hero to choose, as a briefing row (docs/design-system.md, Briefing): the painting in the Ring-bearer rows' frame, the name, a muted line and a chevron,
// the whole row a button; a long press, or Show card, opens the card large. The Ring-bearer rows and the hero list (hero-choice.tsx) share it. A hero
// that cannot be chosen keeps its long press: its painting is dimmed, its name faint, and its reason in danger at full strength.
import { printedName, useShownName } from "../../play/cards/spanish/card-names";
import { Pressable, View } from "react-native";

import { longPressA11y } from "../../ui/long-press-action";
import { rowSurface } from "../../ui/surfaces";
import { Text } from "../../ui/text";
import { useTableTokens } from "../../ui/use-table-tokens";
import { useWords } from "../../ui/words";
import type { HeroFace } from "../art/hero-tile";
import { Chevron } from "../kit/chrome";
import { usePalette } from "../kit/palette-hook";
import { HeroPainting } from "./card-thumb";

export function HeroRow({
  face,
  testID,
  detail,
  reason,
  waits = null,
  onWait,
  spoken,
  onPress,
  onShow,
}: {
  face: HeroFace;
  testID: string;
  // The pack, or the sphere and the pack; null for none.
  detail: string | null;
  // Why the hero cannot be chosen; null when it can.
  reason: string | null;
  // What every row of the list waits on (a trade's hero), said once over the list: the row is faint, and a tap goes back to that line (`onWait`), and only a screen reader hears it here.
  waits?: string | null;
  onWait?: () => void;
  // What a screen reader hears ("Choose Frodo Baggins, The Black Riders").
  spoken: string;
  onPress: () => void;
  onShow: () => void;
}) {
  const t = useTableTokens();
  const w = useWords();
  const palette = usePalette();
  const why = reason ?? waits;
  const name = useShownName()(face.code, face.name);
  const blocked = why != null;
  return (
    <Pressable
      testID={testID}
      collapsable={false}
      accessibilityRole="button"
      accessibilityLabel={blocked ? `${spoken}. ${why}` : spoken}
      accessibilityState={{ disabled: blocked }}
      {...longPressA11y(w.a11yShowCard, onShow, w)}
      onPress={blocked ? (reason == null ? onWait : undefined) : onPress}
      onLongPress={onShow}
      delayLongPress={350}
    >
      {({ pressed }) => (
        <View className="min-h-14 flex-row items-center gap-3 rounded-item px-3 py-2" style={rowSurface(pressed && !blocked, t)}>
          <View style={blocked ? { opacity: 0.45 } : undefined}>
            <HeroPainting face={face} />
          </View>
          <View className="min-w-0 flex-1">
            <Text {...printedName(name, face.name)} className={`font-display text-heading ${blocked ? "text-faint" : "text-bone"}`}>{name}</Text>
            {detail ? <Text className="text-label text-muted">{detail}</Text> : null}
            {reason ? <Text className="text-label text-danger">{reason}</Text> : null}
          </View>
          {blocked ? null : <Chevron direction="right" color={palette.faint} size={8} />}
        </View>
      )}
    </Pressable>
  );
}
