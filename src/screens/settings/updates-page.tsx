// The Updates page of Settings (docs/design-system.md, Updates for installed apps; docs/plans/online-multiplayer.md, 5): Check for updates, where this build asks the project's server (a phone or the
// desktop; the web app updates itself and has no switch), then the version with the line under it and Check now. A downloaded update shows Install and restart, and a later release found on GitHub keeps its
// Download button. Check now asks the update source and the release check together; nothing installs without a tap (src/screens/update/run.ts).
import { useState } from "react";
import { Platform, View } from "react-native";
import { useStore } from "zustand";

import { BodyText, Label, Panel, SecondaryButton, TextButton } from "../kit/chrome";
import { SettingRow } from "../../play/chrome/setting-row";
import type { TableSettings } from "../../ui/table-settings";
import { useUiScale } from "../../ui/ui-scale";
import { installStore } from "../../ui/update/install";
import { checksFor, manualLine, offerLinkLabel, offerLinkHint, updateStore } from "../../ui/update/offer";
import { checkNow } from "../update/check";
import { useShownOffer } from "../update/shown-offer";
import { APP_VERSION } from "../update/offer";
import { checkInstallNow, installReady } from "../update/run";
import { openReleasePage } from "./links";
import { updatesLine } from "./updates-view";
import { useWords } from "../../ui/words";

type Change = Partial<TableSettings>;

const WEB = Platform.OS === "web";

export function UpdatesPage({ settings, onChange }: { settings: TableSettings; onChange: (change: Change) => void }) {
  const w = useWords();
  const s = useUiScale();
  // The page opens at one moment: "checked today" is read against it.
  const [now] = useState(() => Date.now());
  const phase = useStore(installStore, (state) => state.phase);
  const inApp = useStore(installStore, (state) => state.inApp);
  const answeredAt = useStore(installStore, (state) => state.answeredAt);
  const manual = useStore(updateStore, (state) => state.manual);
  const checkedAt = useStore(updateStore, (state) => state.stored.checkedAt);
  const offer = useShownOffer();
  const checks = checksFor(APP_VERSION);
  const line = updatesLine({ install: { phase, inApp, answeredAt }, manual, offer, checks, checkedAt, now }, w);
  const canAsk = inApp || checks;
  const asking = phase === "checking" || phase === "downloading" || manual === "checking";
  // A release found on GitHub that this build cannot reach by itself keeps a link to its page; a failure of the release check says so under the version.
  const failed = manual === "failed" ? manualLine(manual, offer, checks, w) : null;
  return (
    <View testID="app-settings-page-updates" style={{ gap: 4 * s }}>
      <SettingRow id="checkUpdates" settings={settings} onChange={onChange} always={[]} testPrefix="app-settings" />
      {phase === "ready" ? (
        <Panel testID="app-settings-update-ready" className="mt-2 flex-row items-center justify-between gap-3">
          <View className="min-w-0 flex-1">
            <BodyText>{w.updUpdatesReadyTitle}</BodyText>
            <Label>{WEB ? w.updUpdatesReadyLineWeb : w.updUpdatesReadyLine}</Label>
          </View>
          <SecondaryButton tight testID="app-settings-update-install" label={w.updUpdatesInstall} accessibilityHint={w.updUpdatesInstallHint} onPress={() => void installReady(null)} />
        </Panel>
      ) : null}
      {offer ? (
        <View testID="app-settings-update" className="mt-2">
          <BodyText>{w.updVersionAvailableNoStop({ version: offer })}</BodyText>
          <View className="-mx-3 items-start">
            <TextButton label={w.updDownload} tone="accent" testID="app-settings-update-get" accessibilityLabel={offerLinkLabel(offer, w)} accessibilityHint={offerLinkHint(w)} onPress={() => openReleasePage(offer)} />
          </View>
        </View>
      ) : null}
      <Panel testID="app-settings-version-card" className="mt-2 flex-row items-center justify-between gap-3">
        <View className="min-w-0 flex-1">
          <BodyText testID="app-settings-updates-version" className="font-display">
            {w.updUpdatesVersion({ version: APP_VERSION })}
          </BodyText>
          <Label testID="app-settings-check-line">{failed ?? line}</Label>
        </View>
        {canAsk ? (
          <SecondaryButton
            tight
            testID="app-settings-check-now"
            label={w.updUpdatesCheckNow}
            accessibilityHint={w.updUpdatesCheckNowHint}
            disabled={asking}
            onPress={() => {
              void checkInstallNow();
              if (checks) checkNow();
            }}
          />
        ) : null}
      </Panel>
    </View>
  );
}
