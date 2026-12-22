// The horn of the rail's and the sidebar's News (docs/design-system.md, News), with a dot at its corner while there is news the player has not read.
import { View } from "react-native";

import { GameIcon } from "../../ui/game-icon";
import { NewDot } from "../../ui/popover-frame";
import type { TableToken } from "../../ui/tokens";
import { useUiScale } from "../../ui/ui-scale";
import { useNewsLine } from "./store";

export function NewsIcon({ size, tint }: { size: number; tint: TableToken }) {
  const s = useUiScale();
  const unread = useNewsLine() != null;
  return (
    <View>
      <GameIcon name="news" size={size} tint={tint} />
      {unread ? (
        <View pointerEvents="none" style={{ position: "absolute", top: -4 * s, right: -6 * s }}>
          <NewDot />
        </View>
      ) : null}
    </View>
  );
}
