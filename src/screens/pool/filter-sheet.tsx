import { useState } from "react";
import { useWindowDimensions, View } from "react-native";

import { useReduceMotion } from "../../ui/motion-run";
import { PaperSheet, PrimaryButton, TextButton } from "../kit/chrome";
import { useWords } from "../../ui/words";
import { SheetModal } from "../kit/sheet-modal";
import { filterSheetAnimation } from "./filter";
import { chooserTitle, FilterChoices, type Chooser, type FilterContent, type PoolOrder } from "./filter-choices";
import { useSizeClass } from "../../ui/use-size-class";

// The pool's filter as a paper sheet over the list (filter-choices.tsx holds what it chooses). With `types` (the deck editor on a short
// window and a small phone, where the pool has no type chips) it opens with the card types, one picked at a time; with `order` (a small phone)
// the order and the view stand over them. It edits `filter` (the draft); Apply
// hands it back, Close and the scrim drop it.
export function PoolFilterSheet({
  open,
  types = null,
  order = null,
  onOrder,
  onDismiss,
  onApply,
  ...content
}: FilterContent & {
  open: boolean;
  // The card types to choose from in the sheet, or null where the pool's type chips choose them.
  types?: readonly { code: string; name: string }[] | null;
  order?: PoolOrder | null;
  onOrder?: (next: PoolOrder) => void;
  onDismiss: () => void;
  onApply: () => void;
}) {
  const { height } = useWindowDimensions();
  const { size, s, short, small } = useSizeClass();
  const oneRow = short || small;
  // A sheet floating centred outside compact leaves 280 pt for its title, buttons and margins, so it never passes the window. On a short
  // window (a phone on its side, of any width) 62% of the height is too little to choose from, or too much to fit: it leaves the 160 pt
  // the title and the one row of Close and Apply need, and no more. A small phone has that one row too, and leaves 200.
  const listHeight = short ? height - 160 * s : small ? height - 200 * s : size === "compact" ? height * 0.62 : Math.min(height * 0.62, height - 280 * s);
  const [chooser, setChooser] = useState<Chooser>(null);
  const reduceMotion = useReduceMotion();
  const w = useWords();

  function dismiss(): void {
    setChooser(null);
    onDismiss();
  }

  function apply(): void {
    setChooser(null);
    onApply();
  }

  return (
    <SheetModal visible={open} animationType={filterSheetAnimation(reduceMotion)} onRequestClose={dismiss} scrimLabel={w.dlCloseFilter}>
      <PaperSheet title={chooserTitle(chooser, w)}>
        <FilterChoices {...content} types={types} order={order} onOrder={onOrder} chooser={chooser} onChooser={setChooser} listHeight={listHeight} scrollStyle={{ maxHeight: listHeight }} />
        {chooser === null ? (
          // On a short window and a small phone Close and Apply share one row, so the list keeps the height.
          oneRow ? (
            <View className="mt-3 flex-row items-center gap-3">
              <TextButton testID="pool-filter-close" label={w.plClose} tone="ink" onPress={dismiss} />
              <View className="flex-1">
                <PrimaryButton testID="pool-apply" label={w.plApply} surface="paper" onPress={apply} />
              </View>
            </View>
          ) : (
            <View className="mt-4">
              <TextButton testID="pool-filter-close" label={w.plClose} tone="ink" onPress={dismiss} />
              <View className="mt-2">
                <PrimaryButton testID="pool-apply" label={w.plApply} surface="paper" onPress={apply} />
              </View>
            </View>
          )
        ) : null}
      </PaperSheet>
    </SheetModal>
  );
}
