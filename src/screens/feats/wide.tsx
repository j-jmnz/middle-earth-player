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

/** The left pane's fixed width, as a `paneWidths` range. */
export const PANE_RANGE = { min: 380, max: 380 };
/** The widest the right pane's grid gets. */
export const PANE_CAP = 860;

/** `nav` and `controls` over the family rows and `note` under them (none while `rows` is false), beside `right`. `selected` is the family the right pane shows, null while it shows something else. */
export function FeatsPanes({ nav, controls, note, rows, tiles, selected, onSelect, right }: { nav: ReactNode; controls: ReactNode; note: ReactNode; rows: boolean; tiles: readonly FamilyTile[]; selected: Tier | null; onSelect: (tier: Tier) => void; right: ReactNode }) {
  const s = useUiScale();
  return (
    <TwoPane
      kind="list-detail"
      range={PANE_RANGE}
      testID="feats-panes"
      start={
        <View className="min-h-0 flex-1">
          {nav}
          <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 16 * s }}>
            {controls}
            {rows ? (
              <>
                <FamilyRows tiles={tiles} selected={selected} onSelect={onSelect} />
                {note}
              </>
            ) : null}
          </ScrollView>
        </View>
      }
      end={<View className="min-h-0 flex-1" testID="feats-pane-right">{right}</View>}
    />
  );
}
