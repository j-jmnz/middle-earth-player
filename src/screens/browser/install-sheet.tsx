// The install steps for Safari on iOS in a tab (docs/architecture.md, Web app): a paper sheet on the stale sheet's frame (web-sheet.tsx), like the first-launch question about pictures
// (images/web/ask-sheet.tsx, docs/design-system.md, Install steps). iOS shows no install prompt, so the sheet says the steps (Share, Add to Home Screen) and the cost of staying in the tab: Safari deletes
// its games after a week away, and they do not move to the Home Screen app. Not now goes on in the tab; the steps are found again in Settings, Saves (install-group.tsx).
// The pictures question (images/web/ask-sheet.tsx) is not asked in this tab at all, so a new player never sees two sheets at once. Never on the table.
import { View } from "react-native";

import { Text } from "../../ui/text";
import { PrimaryButton } from "../kit/chrome";
import { useStepsOpen, useStepsSafari } from "./hooks";
import { answerWith, WebSheet } from "./web-sheet";
import { useWords } from "../../ui/words";
import { installSteps, installWarning } from "./words";

const notNow = answerWith({ installNotNow: true });

export function InstallSheet() {
  const w = useWords();
  const open = useStepsOpen();
  const safari = useStepsSafari();
  const footer = (
    <View className="mt-5">
      <PrimaryButton testID="install-not-now" label={w.installNotNow} surface="paper" onPress={notNow} />
    </View>
  );
  return (
    <WebSheet open={open} onClose={notNow} closeLabel={w.installNotNow} title={w.installTitle} footer={footer}>
      <Text testID="install-sentence" className="text-body text-ink">
        {w.installSentence}
      </Text>
      <View testID="install-steps" className="mt-3 gap-2">
        {installSteps(w).map((step, index) => (
          <Text key={step} className="text-body text-ink">
            {`${index + 1}. ${step}`}
          </Text>
        ))}
      </View>
      <Text testID="install-warning" className="mt-4 text-label text-inkMuted">
        {installWarning(safari, w)}
      </Text>
      <Text className="mt-1 text-label text-inkMuted">{w.installContinue}</Text>
    </WebSheet>
  );
}
