// The pool's filters as a column beside the grid (docs/design-system.md, Card pool), in a large window with room for it: what the filter
// sheet holds (filter-choices.tsx), on the same paper, with no Apply: a pick changes the pool at once. Its spheres are the toggles over
// the grid, so it lists none.
import { useState } from "react";
import { View } from "react-native";

import { measuredWidth } from "../../ui/size-class";
import { parchmentSurface } from "../../ui/surfaces";
import { Text } from "../../ui/text";
import { useUiScale } from "../../ui/ui-scale";
import { useTableTokens } from "../../ui/use-table-tokens";
import { useWords } from "../../ui/words";
import { FILTER_COLUMN } from "./cards-layout";
import { chooserTitle, FilterChoices, type Chooser, type FilterContent } from "./filter-choices";

export function FilterColumn(content: FilterContent) {
  const t = useTableTokens();
  const s = useUiScale();
  const w = useWords();
  const [chooser, setChooser] = useState<Chooser>(null);
  // The room under the title: the pack and trait lists need a height.
  const [height, setHeight] = useState(0);
  return (
    <View testID="pool-filter-column" className="rounded-container px-4 pt-4" style={{ width: FILTER_COLUMN * s, marginTop: 12 * s, marginBottom: 16 * s, ...parchmentSurface(t) }}>
      <Text accessibilityRole="header" className="text-center font-display text-title text-ink">
        {chooserTitle(chooser, w)}
      </Text>
      <View className="mt-3 min-h-0 flex-1" onLayout={(event) => {
        const next = Math.floor(event.nativeEvent.layout.height);
        setHeight((current) => measuredWidth(current, next));
      }}>
        <FilterChoices {...content} sphereRow={false} chooser={chooser} onChooser={setChooser} listHeight={height} scrollStyle={{ flex: 1 }} />
      </View>
    </View>
  );
}
