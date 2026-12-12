// Settings' About page (docs/design-system.md, Settings): the app and card data versions, a later release while one is offered, Check for
// updates with Check now, Bug report tools, the credits and the notice and links about this app under section headings, and, under a Reset heading of its own, Reset all settings in the danger colour, which asks twice, in place, as Delete does
// (ask-in-place.tsx). The question is the last thing on the page, so the page's scroll moves fully above the dock while it asks.
import { useEffect, useState, type ComponentRef, type RefObject } from "react";
import { ScrollView, View } from "react-native";
import { useStore } from "zustand";

import { BodyText, Label, Section, TextButton } from "../kit/chrome";
import { AskInPlace } from "../kit/ask-in-place";
import { CATALOG_VERSION } from "../../catalog/version";
import { SettingRow } from "../../play/chrome/setting-row";
import { FAN_MADE_CREDITS, FAN_MADE_CREDITS_TITLE, FAN_MADE_SITE_HINT, FAN_MADE_SITE_LABEL, FAN_MADE_SUPPORT_HINT, FAN_MADE_SUPPORT_LABEL, FEATS_CREDITS, ITALIAN_CREDITS, OFFICIAL_CREDITS, OFFICIAL_CREDITS_TITLE, PRIVACY_HINT, SUPPORT_APP_HINT, SUPPORT_APP_LABEL, THIS_APP_TITLE, UNOFFICIAL_NOTICE } from "../../play/chrome/settings-words";
import { deviceUiScale } from "./device-scale";
import { restoreDefaults, tableSettings, type TableSettings } from "../../ui/table-settings";
import { useUiScale } from "../../ui/ui-scale";
import { CHECK_NOW_HINT, CHECK_NOW_LABEL, checksFor, manualLine, offerLinkLabel, offerOf, OFFER_LINK_HINT, offerTitle, releasedLine, updateStore } from "../../ui/update/offer";
import { checkNow } from "../update/check";
import { APP_VERSION, useUpdateOffer } from "../update/offer";
import { openPrivacyPolicy, openPublisherSite, openPublisherSupport, openReleasePage, openSupport } from "./links";

type Change = Partial<TableSettings>;

// What the offer says under its title, after the release date when GitHub gave one.
const INSTALL_LINE = "Install it over this version. Your saves are kept.";

/** The later release Check now or the daily check found, or null: the line under About in the category list says it too. */
export function useShownOffer() {
  // The offer stays here after the ribbon is closed (src/ui/update/offer.ts). Check now's answer shows its offer even with the switch off: the player asked.
  const asked = useStore(updateStore, (state) => (state.manual === "answered" ? offerOf(state.stored, APP_VERSION, true) : null));
  return useUpdateOffer() ?? asked;
}

export function AboutPage({ settings, onChange, scrollRef }: { settings: TableSettings; onChange: (change: Change) => void; scrollRef: RefObject<ComponentRef<typeof ScrollView> | null> }) {
  const s = useUiScale();
  const [confirming, setConfirming] = useState(false);
  // Asking is the last thing on the page: scroll it fully above the dock, where Reset and Keep can be reached.
  useEffect(() => {
    if (!confirming) return;
    const id = setTimeout(() => scrollRef.current?.scrollToEnd({ animated: false }), 50);
    return () => clearTimeout(id);
  }, [confirming, scrollRef]);
  const manual = useStore(updateStore, (state) => state.manual);
  const offer = useShownOffer();
  const checkLine = manualLine(manual, offer, checksFor(APP_VERSION));
  const released = useStore(updateStore, (state) => releasedLine(state.stored.latest?.publishedAt ?? null));
  return (
    <View testID="app-settings-about" style={{ gap: 4 * s }}>
      <View style={{ paddingVertical: 6 * s }}>
        <BodyText testID="app-settings-version">{`App version ${APP_VERSION}`}</BodyText>
        <Label testID="app-settings-catalog">{`Card data version ${CATALOG_VERSION}`}</Label>
      </View>
      {offer ? (
        <View testID="app-settings-update" style={{ paddingVertical: 6 * s }}>
          <BodyText>{offerTitle(offer)}</BodyText>
          <Label>{released ? `${released}. ${INSTALL_LINE}` : INSTALL_LINE}</Label>
          <View className="-mx-3 items-start">
            <TextButton label="Download" tone="accent" testID="app-settings-update-get" accessibilityLabel={offerLinkLabel(offer)} accessibilityHint={OFFER_LINK_HINT} onPress={() => openReleasePage(offer)} />
          </View>
        </View>
      ) : null}
      <SettingRow id="checkUpdates" settings={settings} onChange={onChange} always={[]} testPrefix="app-settings" />
      {checksFor(APP_VERSION) ? (
        <View className="-mx-3 items-start">
          <TextButton label={CHECK_NOW_LABEL} tone="accent" testID="app-settings-check-now" accessibilityHint={CHECK_NOW_HINT} disabled={manual === "checking"} onPress={checkNow} />
        </View>
      ) : null}
      {checkLine ? (
        <Label className="pb-2" testID="app-settings-check-line">
          {checkLine}
        </Label>
      ) : null}
      <SettingRow id="debugTools" settings={settings} onChange={onChange} always={[]} testPrefix="app-settings" />
      <Section title={OFFICIAL_CREDITS_TITLE} testID="app-settings-credits-official-title" className="pt-3" />
      <Label testID="app-settings-credits">{OFFICIAL_CREDITS}</Label>
      <Label testID="app-settings-credits-italian">{ITALIAN_CREDITS}</Label>
      <Label className="pb-2" testID="app-settings-credits-feats">
        {FEATS_CREDITS}
      </Label>
      <Section title={FAN_MADE_CREDITS_TITLE} testID="app-settings-credits-fan-made-title" className="pt-3" />
      <Label testID="app-settings-credits-fan-made">{FAN_MADE_CREDITS}</Label>
      <View className="-mx-3 items-start pb-2">
        <TextButton label={FAN_MADE_SITE_LABEL} tone="accent" testID="app-settings-alep-site" accessibilityHint={FAN_MADE_SITE_HINT} onPress={() => openPublisherSite("alep")} />
        <TextButton label={FAN_MADE_SUPPORT_LABEL} tone="accent" testID="app-settings-alep-support" accessibilityHint={FAN_MADE_SUPPORT_HINT} onPress={() => openPublisherSupport("alep")} />
      </View>
      <Section title={THIS_APP_TITLE} testID="app-settings-this-app-title" className="pt-3" />
      <Label testID="app-settings-unofficial">{UNOFFICIAL_NOTICE}</Label>
      <View className="-mx-3 items-start pb-2">
        <TextButton label="Privacy policy" tone="accent" testID="app-settings-privacy" accessibilityHint={PRIVACY_HINT} onPress={openPrivacyPolicy} />
        <TextButton label={SUPPORT_APP_LABEL} tone="accent" testID="app-settings-support" accessibilityHint={SUPPORT_APP_HINT} onPress={openSupport} />
      </View>
      <Section title="Reset" testID="app-settings-reset-title" className="pt-3" />
      {confirming ? (
        <AskInPlace
          testID="app-settings-restore-ask"
          sentence="Reset every setting? Your games, decks and collection are kept."
          confirm={{
            label: "Reset",
            testID: "app-settings-restore-confirm",
            accessibilityLabel: "Reset every setting to its default",
            onPress: () => {
              // The interface size goes back to the one this screen starts at (device-scale.ts): Small on a phone.
              tableSettings.getState().hydrate({ ...restoreDefaults(tableSettings.getState().settings), uiScale: deviceUiScale() });
              setConfirming(false);
            },
          }}
          keep={{ testID: "app-settings-restore-keep", accessibilityLabel: "Keep my settings", onPress: () => setConfirming(false) }}
        />
      ) : (
        <View className="-mx-3 items-start">
          <TextButton label="Reset all settings" tone="danger" testID="app-settings-restore" onPress={() => setConfirming(true)} />
        </View>
      )}
    </View>
  );
}
