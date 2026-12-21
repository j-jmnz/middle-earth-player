// The two sheets of the Release order menu (docs/design-system.md, Progression): Rename, on a paper sheet with the name field, and Delete, a notice that says what stays.
import { useWindowDimensions } from "react-native";

import { useReduceMotion } from "../../ui/motion-run";
import { useWords } from "../../ui/words";
import { NoticeSheet, PaperSheet } from "../kit/chrome";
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

export function DeleteSheet({ open, name, onDelete, onClose }: { open: boolean; name: string; onDelete: () => void; onClose: () => void }) {
  const w = useWords();
  return (
    <NoticeSheet
      open={open}
      onClose={onClose}
      closeLabel={w.progClose}
      testID="progression-delete"
      parts={[{ title: w.progDeleteTitle({ name }), sentences: [w.progDeleteNote] }]}
      answers={[
        { testID: "progression-delete-keep", label: w.progDeleteKeep, onPress: onClose },
        { testID: "progression-delete-confirm", label: w.progDeleteConfirm, onPress: onDelete },
      ]}
    />
  );
}
