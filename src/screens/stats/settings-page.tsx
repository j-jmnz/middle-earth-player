// The Community page of Settings (docs/design-system.md, Settings; docs/plans/anonymous-statistics.md, The app's half): the count switch with the full list of what the signal sends, the games switch with the list
// of what a game sends, and, while the player is signed in, the line that says what the online save adds, with the games switch hidden (the save carries the games). The switches change the device's record
// (record.ts) and the module (mount.ts) acts on it. It draws only where the stats server is live (settings/platform.ts).
import { useEffect } from "react";
import { View } from "react-native";
import { useStore } from "zustand";

import { SettingSwitch } from "../../ui/setting-switch";
import { useUiScale } from "../../ui/ui-scale";
import { BodyText, Label, Section, TextButton } from "../kit/chrome";
import { openPrivacyPolicy } from "../settings/links";
import { changeRecord, statsStore } from "./record";
import { refreshSignIn, signInStore } from "./signed-in";
import { GAMES_DETAIL, GAMES_FINAL, GAMES_LIST, GAMES_SENT, GAMES_SWITCH, GAMES_TITLE, ONLINE_LINE, ONLINE_TITLE, POLICY_HINT, POLICY_LABEL, SIGNAL_DETAIL, SIGNAL_LIST, SIGNAL_SENT, SIGNAL_SWITCH, SIGNAL_TITLE } from "./words";

function Bullets({ lines, testID }: { lines: readonly string[]; testID: string }) {
  const s = useUiScale();
  return (
    <View testID={testID} style={{ gap: 4 * s, paddingBottom: 4 * s }}>
      {lines.map((line) => (
        <View key={line} className="flex-row" style={{ gap: 8 * s }}>
          <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <Label>{"•"}</Label>
          </View>
          <View className="min-w-0 flex-1">
            <Label>{line}</Label>
          </View>
        </View>
      ))}
    </View>
  );
}

export function StatisticsPage() {
  const s = useUiScale();
  const loaded = useStore(statsStore, (state) => state.loaded);
  const record = useStore(statsStore, (state) => state.record);
  const signedIn = useStore(signInStore, (state) => state.signedIn);
  // The account record is read again each time the page opens, so a sign-in made on the Saves page shows here.
  useEffect(() => {
    void refreshSignIn();
  }, []);
  if (!loaded) return null;
  return (
    <View testID="app-settings-page-community" style={{ gap: 4 * s }}>
      <Section title={SIGNAL_TITLE} />
      <SettingSwitch roomy label={SIGNAL_SWITCH} detail={SIGNAL_DETAIL} value={record.signal} onChange={(signal) => changeRecord({ signal })} testID="app-settings-stats-signal" />
      <BodyText className="pt-1 font-semibold">{SIGNAL_SENT}</BodyText>
      <Bullets lines={SIGNAL_LIST} testID="app-settings-stats-signal-list" />
      {signedIn ? null : (
        <>
          <Section title={GAMES_TITLE} className="pt-3" />
          <SettingSwitch roomy label={GAMES_SWITCH} detail={GAMES_DETAIL} value={record.reports} onChange={(reports) => changeRecord({ reports, gamesAnswered: true })} testID="app-settings-stats-games" />
          <BodyText className="pt-1 font-semibold">{GAMES_SENT}</BodyText>
          <Bullets lines={GAMES_LIST} testID="app-settings-stats-games-list" />
          <Label testID="app-settings-stats-final">{GAMES_FINAL}</Label>
        </>
      )}
      {signedIn ? (
        <>
          <Section title={ONLINE_TITLE} className="pt-3" />
          <Label testID="app-settings-stats-online">{ONLINE_LINE}</Label>
          <BodyText className="pt-1 font-semibold">{GAMES_SENT}</BodyText>
          <Bullets lines={GAMES_LIST} testID="app-settings-stats-games-list" />
        </>
      ) : null}
      <View className="-mx-3 items-start pt-2">
        <TextButton label={POLICY_LABEL} tone="accent" testID="app-settings-stats-policy" accessibilityHint={POLICY_HINT} onPress={openPrivacyPolicy} />
      </View>
    </View>
  );
}
