// The deck editor's sheet when Back would lose unsaved changes (docs/design-system.md, Deck builder): Save, Discard or keep editing.
import { View } from "react-native";

import { PaperSheet, PrimaryButton, TextButton } from "../../kit/chrome";
import { SheetModal } from "../../kit/sheet-modal";
import { Text } from "../../../ui/text";
import { useWords } from "../../../ui/words";
import type { DeckDraft } from "../draft";
import { deckContentsPhrase, type DeckReadiness } from "../status";

export function LeaveSheet({ visible, draft, readiness, onSave, onDiscard, onKeep }: { visible: boolean; draft: DeckDraft; readiness: DeckReadiness; onSave: () => void; onDiscard: () => void; onKeep: () => void }) {
  const w = useWords();
  return (
    <SheetModal visible={visible} onRequestClose={onKeep} scrimLabel={w.dkKeepEditing}>
      <PaperSheet step={draft.saved ? w.dkUnsaved : w.dkNotSavedYet} title={draft.name.trim() || w.dkNewDeck}>
        <Text verbatim className="text-body text-ink">
          {[draft.saved ? w.dkLeaveSaved : w.dkLeaveNew({ contents: deckContentsPhrase(draft, w) }), readiness.ready ? null : w.dkLeaveNotReady({ reason: readiness.text.replace(/\.$/, "") })]
            .filter((line) => line)
            .join(" ")}
        </Text>
        <View className="mt-5">
          <PrimaryButton testID="leave-save" label={w.dkSave} surface="paper" onPress={onSave} />
          <View className="mt-2 flex-row justify-center">
            <TextButton testID="leave-discard" label={draft.saved ? w.dkDiscardChanges : w.dkDiscardDeck} tone="ink" onPress={onDiscard} />
            <TextButton testID="leave-keep" label={w.dkKeepEditing} tone="ink" onPress={onKeep} />
          </View>
        </View>
      </PaperSheet>
    </SheetModal>
  );
}
