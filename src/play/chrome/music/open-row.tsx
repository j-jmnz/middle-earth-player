// A settings row that opens a list of its own (docs/design-system.md, The music pages): its name, what it is set to now and a chevron.
import type { ComponentRef, Ref } from "react";
import { Pressable, View } from "react-native";

import { useFocusRing } from "../../../ui/focus-ring.ts";
import { ITEM_RADIUS } from "../../../ui/radius.ts";
import { withSound } from "../../../ui/sound/sound.ts";
import { segmentRestSurface } from "../../../ui/surfaces.ts";
import { Text } from "../../../ui/text.tsx";
import { touch, useUiScale } from "../../../ui/ui-scale.ts";
import { useTableTokens } from "../../../ui/use-table-tokens.ts";
import { Chevron } from "../log/chevron.tsx";

export function OpenRow({ title, detail, dim = false, chevron = true, onPress, testID, pressRef }: { title: string; detail: string; dim?: boolean; chevron?: boolean; onPress: () => void; testID: string; pressRef?: Ref<ComponentRef<typeof Pressable>> }) {
  const t = useTableTokens();
  const s = useUiScale();
  const ring = useFocusRing();
  return (
    <Pressable ref={pressRef} {...ring.props} testID={testID} accessibilityRole="button" accessibilityLabel={`${title}, ${detail}`} onPress={withSound(onPress, "ui.confirm")}>
      {({ pressed }) => (
        <View style={{ borderRadius: ITEM_RADIUS * s, ...ring.style }}>
          <View className="flex-row items-center" style={{ minHeight: touch(s, 44), gap: 12 * s, paddingVertical: 10 * s, paddingRight: 2 * s, borderRadius: ITEM_RADIUS * s, opacity: dim ? 0.75 : 1, ...segmentRestSurface(pressed, t) }}>
            <View className="min-w-0 flex-1">
              <Text className="text-body font-semibold text-bone">{title}</Text>
              <Text className="text-label text-muted" style={{ marginTop: 2 * s }}>
                {detail}
              </Text>
            </View>
            {chevron ? <Chevron to="right" color={t.faint} size={8} weight={2.5} /> : null}
          </View>
        </View>
      )}
    </Pressable>
  );
}
