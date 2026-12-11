// The Feats screen in an expanded window (docs/design-system-feats.md, Wide screens): two panes. The left one, 380 pt, holds the NavBar, the part control, the search field and, on the Feats part, the
// families as rows (family-rows.tsx); the right one holds the selected family (family-body.tsx), or the search results or the achievements while those hold it. Picking a family changes the right pane in
// place, with no push. The state is the screen's (view.tsx); this only lays it out.
import type { ReactNode } from "react";
import { ScrollView, View } from "react-native";

import type { Tier } from "../../campaign/feats/catalogue";
import { useUiScale } from "../../ui/ui-scale";
import { TwoPane } from "../kit/chrome";
import type { FamilyTile } from "./cabinet";
import { FamilyRows } from "./family-rows";

/** The left pane's fixed width. */
const SIDE = 380;
/** The widest the right pane's grid gets. */
export const PANE_CAP = 860;

/** `nav` and `controls` over the family rows (none while `rows` is false), beside `right`. */
export function FeatsPanes({ nav, controls, rows, tiles, selected, onSelect, right }: { nav: ReactNode; controls: ReactNode; rows: boolean; tiles: readonly FamilyTile[]; selected: Tier; onSelect: (tier: Tier) => void; right: ReactNode }) {
  const s = useUiScale();
  return (
    <TwoPane
      kind="list-detail"
      range={{ min: SIDE, max: SIDE }}
      testID="feats-panes"
      start={
        <View className="min-h-0 flex-1">
          {nav}
          <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 16 * s }}>
            {controls}
            {rows ? <FamilyRows tiles={tiles} selected={selected} onSelect={onSelect} /> : null}
          </ScrollView>
        </View>
      }
      end={<View className="min-h-0 flex-1" testID="feats-pane-right">{right}</View>}
    />
  );
}
