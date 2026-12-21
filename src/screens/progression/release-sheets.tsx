// The sheet of the Release order menu's Rename (docs/design-system.md, Progression): a paper sheet with the name field. Delete asks in place on the screen (AskInPlace).
import { useWindowDimensions } from "react-native";

import { useReduceMotion } from "../../ui/motion-run";
import { useWords } from "../../ui/words";
import { PaperSheet } from "../kit/chrome";
import { NameField } from "../kit/name-field";
import { SheetModal } from "../kit/sheet-modal";
import { filterSheetAnimation } from "../pool/filter";

export function RenameSheet({ open, name, onName, onClose }: { open: boolean; name: string; onName: (name: string) => void; onClose: () => void }) {
  const w = useWords();
  const reduceMotion = useReduceMotion();
  const { height } = useWindowDimensions();
  return (
    <SheetModal visible={open} animationType={filterSheetAnimation(reduceMotion)} onRequestClose={onClose} scrimLabel={w.progClose}>
      <PaperSheet title={w.progRenameTitle} maxHeight={height * 0.7}>
        <NameField
          label={w.progNameLabel}
          start={name}
          button={w.progMenuRename}
          testID="progression-rename"
          onName={(next) => {
            onName(next);
            onClose();
          }}
        />
      </PaperSheet>
    </SheetModal>
  );
}
