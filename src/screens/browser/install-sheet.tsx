// The install steps for Safari on iOS in a tab (docs/architecture.md, Web app): a paper sheet on the stale sheet's frame, like the first-launch question about pictures
// (images/web/ask-sheet.tsx, docs/design-system.md, Install steps). iOS shows no install prompt, so the sheet says the steps (Share, Add to Home Screen) and the cost of staying in the tab: Safari deletes
// its games after a week away, and they do not move to the Home Screen app. Not now goes on in the tab; the steps are found again in Settings, Saves (install-group.tsx).
// The pictures question (images/web/ask-sheet.tsx) is not asked in this tab at all, so a new player never sees two sheets at once. Never on the table.
import { usePathname } from "expo-router";
import { View } from "react-native";

import { Text } from "../../ui/text";
import { PaperSheet, PrimaryButton } from "../kit/chrome";
import { SheetModal } from "../kit/sheet-modal";
import { isTableRoute } from "../update/ribbon-place";
import { useStepsOpen, useStepsSafari } from "./hooks";
import { webPrefsStore } from "./prefs";
import { INSTALL_MOVE, INSTALL_SENTENCE, INSTALL_STEPS, INSTALL_TITLE, installWarning, NOT_NOW } from "./words";

const notNow = () => webPrefsStore.getState().update({ installNotNow: true });

export function InstallSheet() {
  const path = usePathname();
  const open = useStepsOpen();
  const safari = useStepsSafari();
  if (!open || isTableRoute(path)) return null;
  const footer = (
    <View className="mt-5">
      <PrimaryButton testID="install-not-now" label={NOT_NOW} surface="paper" onPress={notNow} />
    </View>
  );
  return (
    <SheetModal visible onRequestClose={notNow} scrimLabel={NOT_NOW}>
      <PaperSheet title={INSTALL_TITLE} footer={footer}>
        <Text testID="install-sentence" className="text-body text-ink">
          {INSTALL_SENTENCE}
        </Text>
        <View testID="install-steps" className="mt-3 gap-2">
          {INSTALL_STEPS.map((step, index) => (
            <Text key={step} className="text-body text-ink">
              {`${index + 1}. ${step}`}
            </Text>
          ))}
        </View>
        <Text testID="install-warning" className="mt-4 text-label text-inkMuted">
          {installWarning(safari)}
        </Text>
        <Text className="mt-1 text-label text-inkMuted">{INSTALL_MOVE}</Text>
      </PaperSheet>
    </SheetModal>
  );
}
