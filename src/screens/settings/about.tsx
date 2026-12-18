// Settings' About page (docs/design-system.md, Settings): the app and card data versions, Bug report tools, the credits and the notice and links about this app under section headings, and, under a Reset
// heading of its own, Reset all settings in the danger colour, which asks twice, in place, as Delete does (ask-in-place.tsx). The question is the last thing on the page, so the page's scroll moves
// fully above the dock while it asks. The update controls are the Updates page's (updates-page.tsx).
import { useEffect, useState, type ComponentRef, type RefObject } from "react";
import { ScrollView, View } from "react-native";

import { BodyText, Label, Section, TextButton } from "../kit/chrome";
import { AskInPlace } from "../kit/ask-in-place";
import { CATALOG_VERSION } from "../../catalog/version";
import { SettingRow } from "../../play/chrome/setting-row";
import { fanMadeCredits, fanMadeSiteLabel, fanMadeSupportLabel, fanMadeSiteHint, fanMadeSupportHint } from "../../play/chrome/settings-words";
import { deviceUiScale } from "./device-scale";
import { restoreDefaults, tableSettings, type TableSettings } from "../../ui/table-settings";
import { useUiScale } from "../../ui/ui-scale";
import { useWords } from "../../ui/words";
import { APP_VERSION } from "../update/offer";
import { openPrivacyPolicy, openPublisherSite, openPublisherSupport, openSupport } from "./links";

type Change = Partial<TableSettings>;

export function AboutPage({ settings, onChange, scrollRef }: { settings: TableSettings; onChange: (change: Change) => void; scrollRef: RefObject<ComponentRef<typeof ScrollView> | null> }) {
  const s = useUiScale();
  const w = useWords();
  const [confirming, setConfirming] = useState(false);
  // Asking is the last thing on the page: scroll it fully above the dock, where Reset and Keep can be reached.
  useEffect(() => {
    if (!confirming) return;
    const id = setTimeout(() => scrollRef.current?.scrollToEnd({ animated: false }), 50);
    return () => clearTimeout(id);
  }, [confirming, scrollRef]);
  return (
    <View testID="app-settings-about" style={{ gap: 4 * s }}>
      <View style={{ paddingVertical: 6 * s }}>
        <BodyText testID="app-settings-version">{w.aboutAppVersion({ version: APP_VERSION })}</BodyText>
        <Label testID="app-settings-catalog">{w.aboutCatalogVersion({ version: String(CATALOG_VERSION) })}</Label>
      </View>
      <SettingRow id="debugTools" settings={settings} onChange={onChange} always={[]} testPrefix="app-settings" />
      <Section title={w.officialCreditsTitle} testID="app-settings-credits-official-title" className="pt-3" />
      <Label testID="app-settings-credits">{w.officialCredits}</Label>
      <Label testID="app-settings-credits-english">{w.englishPictureCredits}</Label>
      <Label testID="app-settings-credits-italian">{w.italianCredits}</Label>
      <Label testID="app-settings-credits-spanish">{w.spanishCredits}</Label>
      <Label testID="app-settings-credits-german">{w.germanCredits}</Label>
      <Label className="pb-2" testID="app-settings-credits-feats">
        {w.featsCredits}
      </Label>
      <Section title={w.fanMadeCreditsTitle} testID="app-settings-credits-fan-made-title" className="pt-3" />
      <Label testID="app-settings-credits-fan-made">{fanMadeCredits(w)}</Label>
      <View className="-mx-3 items-start pb-2">
        <TextButton label={fanMadeSiteLabel(w)} tone="accent" testID="app-settings-alep-site" accessibilityHint={fanMadeSiteHint(w)} onPress={() => openPublisherSite("alep")} />
        <TextButton label={fanMadeSupportLabel(w)} tone="accent" testID="app-settings-alep-support" accessibilityHint={fanMadeSupportHint(w)} onPress={() => openPublisherSupport("alep")} />
      </View>
      <Section title={w.thisAppTitle} testID="app-settings-this-app-title" className="pt-3" />
      <Label testID="app-settings-unofficial">{w.unofficialNotice}</Label>
      <View className="-mx-3 items-start pb-2">
        <TextButton label={w.aboutPrivacy} tone="accent" testID="app-settings-privacy" accessibilityHint={w.setPrivacyHint} onPress={openPrivacyPolicy} />
        <TextButton label={w.supportAppLabel} tone="accent" testID="app-settings-support" accessibilityHint={w.setSupportAppHint} onPress={openSupport} />
      </View>
      <Section title={w.aboutResetTitle} testID="app-settings-reset-title" className="pt-3" />
      {confirming ? (
        <AskInPlace
          testID="app-settings-restore-ask"
          sentence={w.aboutResetAsk}
          confirm={{
            label: w.aboutResetConfirm,
            testID: "app-settings-restore-confirm",
            accessibilityLabel: w.a11yResetSettings,
            onPress: () => {
              // The interface size goes back to the one this screen starts at (device-scale.ts): Small on a phone.
              tableSettings.getState().hydrate({ ...restoreDefaults(tableSettings.getState().settings), uiScale: deviceUiScale() });
              setConfirming(false);
            },
          }}
          keep={{ testID: "app-settings-restore-keep", accessibilityLabel: w.a11yKeepSettings, onPress: () => setConfirming(false) }}
        />
      ) : (
        <View className="-mx-3 items-start">
          <TextButton label={w.aboutResetButton} tone="danger" testID="app-settings-restore" onPress={() => setConfirming(true)} />
        </View>
      )}
    </View>
  );
}
